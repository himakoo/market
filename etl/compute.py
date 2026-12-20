"""Compute Indian market-breadth metrics from the local SQLite history.

Inputs (tables in data/market.db):
  prices(date, symbol, close, prevclose, high, low)
  index_closes(date, name, close, change_pct)
  constituents(universe, symbol, company, industry)

Output: a single JSON document consumed by the React dashboard
(web/public/data/data.json). Every number in it is derived from NSE's own
end-of-day files - there is no mock or random data anywhere.

Definitions used
----------------
Advances / Declines / Unchanged : close vs. previous close reported by NSE.
% above 50-DMA / 200-DMA        : share of stocks (with enough history) whose
                                  close is above the simple average of the
                                  last 50 / 200 closes.
52-week high / low              : today's high is >= the highest high (or
                                  today's low <= the lowest low) of the
                                  previous 252 trading sessions of that stock.
3-month return                  : latest close vs. the close on the last session
                                  on or before the same calendar date three
                                  months earlier, adjusted for corporate actions.
                                  Sector-level 3-month return uses the official
                                  sector index close (or the equal-weight member
                                  average when an index close is unavailable).
Corporate actions               : NSE reports an adjusted previous close on
                                  ex-dates (splits, bonuses). When that
                                  differs from the prior stored close, older
                                  prices are scaled by the same ratio so that
                                  moving averages and 52-week extremes stay
                                  comparable. Advances/declines always use the
                                  raw reported prices.
"""

from __future__ import annotations

import calendar
import gzip
import json
from bisect import bisect_right
from collections import defaultdict, deque
from datetime import date, datetime, timedelta, timezone

from definitions import ALL, NIFTY50, NIFTY500, SECTORS

HISTORY_DAYS = 300  # trading days kept in the JSON (covers the 1Y selector + buffer)
IST = timezone(timedelta(hours=5, minutes=30))

UNIVERSE_LABELS = {
    NIFTY50: "NIFTY 50",
    NIFTY500: "NIFTY 500",
    ALL: "All NSE Equities",
}


# ---------------------------------------------------------------------------
# Interpretation helpers (kept identical to the rules described in the UI)
# ---------------------------------------------------------------------------

def regime_from_pct200(pct200: float | None) -> dict:
    if pct200 is None:
        return {"label": "Insufficient history", "short": "No data", "tone": "neutral"}
    if pct200 > 60:
        return {"label": "Broad Uptrend (Risk-On)", "short": "Risk-On", "tone": "bullish"}
    if pct200 >= 40:
        return {"label": "Mixed / Selective", "short": "Mixed", "tone": "neutral"}
    return {"label": "Weak / Defensive (Risk-Off)", "short": "Risk-Off", "tone": "bearish"}


def breadth_signal(pct50: float | None, pct200: float | None) -> dict:
    """Headline regime pill shown in the navigation bar."""
    if pct50 is None or pct200 is None:
        return {"label": "Awaiting History", "tone": "neutral"}
    if pct50 >= 60 and pct200 >= 60:
        return {"label": "Bullish Breadth", "tone": "bullish"}
    if pct50 < 40 and pct200 < 40:
        return {"label": "Bearish Breadth", "tone": "bearish"}
    if pct200 >= 60 and pct50 < 50:
        return {"label": "Narrow Rally", "tone": "amber"}
    if pct50 >= 60 and pct200 < 40:
        return {"label": "Fragile Rebound", "tone": "amber"}
    return {"label": "Mixed Breadth", "tone": "neutral"}


def _pct(numerator: int, denominator: int) -> float | None:
    if denominator <= 0:
        return None
    return round(100.0 * numerator / denominator, 1)


def _round_or_none(value: float | None, digits: int = 1) -> float | None:
    if value is None:
        return None
    return round(value, digits)


def _delta(current: float | None, previous: float | None, digits: int = 1) -> float | None:
    if current is None or previous is None:
        return None
    return round(current - previous, digits)


def shift_calendar_months(day: date, months: int) -> date:
    """Move a date back by whole calendar months, clamping end-of-month dates."""
    month_index = day.year * 12 + (day.month - 1) - months
    year, month0 = divmod(month_index, 12)
    month = month0 + 1
    return date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


# ---------------------------------------------------------------------------
# Core engine
# ---------------------------------------------------------------------------

def build_payload(conn) -> dict:
    dates = [row[0] for row in conn.execute("SELECT DISTINCT date FROM prices ORDER BY date")]
    if not dates:
        raise RuntimeError("prices table is empty - run the data update first")
    date_index = {day: i for i, day in enumerate(dates)}
    n_dates = len(dates)
    latest_i = n_dates - 1
    as_of = dates[latest_i]

    # Base session for the 3-month price return: last trading day on or before
    # the same calendar date three months earlier. For 18 Dec 2026 this is
    # 18 Sep 2026 (or the previous session if that day was a holiday).
    return3m_target = shift_calendar_months(date.fromisoformat(as_of), 3).isoformat()
    return3m_gidx = bisect_right(dates, return3m_target) - 1
    if return3m_gidx < 0:
        return3m_gidx = None
    return3m_base_date = dates[return3m_gidx] if return3m_gidx is not None else None

    # ---- prices grouped by symbol ------------------------------------------------
    # Each day is stored as a gzip blob of lines:
    #   symbol,series,close,prevclose,high,low
    by_symbol: dict[str, list[tuple]] = defaultdict(list)
    for day, blob in conn.execute("SELECT date, data FROM prices ORDER BY date"):
        gidx = date_index[day]
        text = gzip.decompress(blob).decode("utf-8")
        if not text:
            continue
        for line in text.split("\n"):
            symbol, series, close, prevclose, high, low = line.split(",")
            by_symbol[symbol].append(
                (gidx, series == "EQ", float(close), float(prevclose), float(high), float(low))
            )

    # ---- constituents ------------------------------------------------------------
    universe_members: dict[str, list[tuple[str, str, str]]] = {}
    for universe, symbol, company, industry in conn.execute(
        "SELECT universe, symbol, company, industry FROM constituents ORDER BY universe, symbol"
    ):
        universe_members.setdefault(universe, []).append((symbol, company, industry))

    symbol_info: dict[str, tuple[str, str]] = {}
    symbol_groups: dict[str, set[str]] = defaultdict(set)
    sector_keys = {s["key"] for s in SECTORS}
    for universe, members in universe_members.items():
        for symbol, company, industry in members:
            symbol_info.setdefault(symbol, (company, industry))
            if universe in sector_keys or universe in (NIFTY50, NIFTY500):
                symbol_groups[symbol].add(universe)

    # ---- index closes ------------------------------------------------------------
    index_by_date: dict[str, dict[str, tuple[float, float | None]]] = defaultdict(dict)
    for day, blob in conn.execute("SELECT date, data FROM index_closes ORDER BY date"):
        closes = json.loads(gzip.decompress(blob).decode("utf-8"))
        for name, values in closes.items():
            index_by_date[day][name] = (values[0], values[1])

    # ---- accumulators ------------------------------------------------------------
    group_keys = [NIFTY50, NIFTY500, ALL] + [s["key"] for s in SECTORS]
    metrics = ("adv", "dec", "unch", "total", "highs", "lows", "n50", "above50", "n200", "above200")
    acc: dict[str, dict[str, list[int]]] = {
        key: {metric: [0] * n_dates for metric in metrics} for key in group_keys
    }

    latest_detail: dict[str, dict] = {}
    template_rows: list[dict] = []

    # Which tracked sector index (if any) each symbol belongs to.
    symbol_sector: dict[str, str] = {}
    for sector in SECTORS:
        for sym, _, _ in universe_members.get(sector["key"], []):
            symbol_sector.setdefault(sym, sector["name"])

    # ---- per-symbol pass: rolling averages and 52-week extremes ------------------
    for symbol, rows in by_symbol.items():
        member_groups = list(symbol_groups.get(symbol, ()))
        groups_eq = member_groups + ([ALL] if ALL not in member_groups else [])
        groups_non_eq = member_groups

        # Build bars on a corporate-action-adjusted basis.
        # NSE reports an adjusted previous close on ex-dates (splits, bonuses,
        # consolidations). Only large ratios are treated as corporate actions:
        # small differences can be dividend adjustments or data revisions and
        # are not worth rescaling history for.
        bars: list[dict] = []
        last_raw_close: float | None = None
        for gidx, is_eq, close, prevclose, high, low in rows:
            if last_raw_close and last_raw_close > 0 and prevclose and prevclose > 0:
                ratio = prevclose / last_raw_close
                if ratio <= 0.8 or ratio >= 1.25:
                    for old in bars:
                        old["close"] *= ratio
                        old["high"] *= ratio
                        old["low"] *= ratio
            if close > prevclose:
                direction = 1
            elif close < prevclose:
                direction = -1
            else:
                direction = 0
            bars.append(
                {
                    "idx": gidx,
                    "close": close,
                    "high": high,
                    "low": low,
                    "direction": direction,
                    "raw_close": close,
                    "raw_prev": prevclose,
                    "is_eq": is_eq,
                }
            )
            last_raw_close = close

        bar_indices = [bar["idx"] for bar in bars]
        sum50 = 0.0
        sum200 = 0.0
        max_queue: deque[int] = deque()
        min_queue: deque[int] = deque()

        for i, bar in enumerate(bars):
            close = bar["close"]
            high = bar["high"]
            low = bar["low"]

            sum50 += close
            if i >= 50:
                sum50 -= bars[i - 50]["close"]
            sum200 += close
            if i >= 200:
                sum200 -= bars[i - 200]["close"]

            # Queues hold candidate extreme bars among the previous 252 bars.
            while max_queue and max_queue[0] < i - 252:
                max_queue.popleft()
            while min_queue and min_queue[0] < i - 252:
                min_queue.popleft()

            has50 = i >= 49
            has200 = i >= 199
            has52 = i >= 252
            above50 = has50 and close > sum50 / 50.0
            above200 = has200 and close > sum200 / 200.0
            high52 = has52 and high >= bars[max_queue[0]]["high"]
            low52 = has52 and low <= bars[min_queue[0]]["low"]

            while max_queue and bars[max_queue[-1]]["high"] <= high:
                max_queue.pop()
            max_queue.append(i)
            while min_queue and bars[min_queue[-1]]["low"] >= low:
                min_queue.pop()
            min_queue.append(i)

            gidx = bar["idx"]
            direction = bar["direction"]
            # "All NSE Equities" is EQ-series only; index/sector universes also
            # include their non-EQ members (e.g. REIT units, trade-to-trade).
            for key in (groups_eq if bar["is_eq"] else groups_non_eq):
                bucket = acc[key]
                if direction > 0:
                    bucket["adv"][gidx] += 1
                elif direction < 0:
                    bucket["dec"][gidx] += 1
                else:
                    bucket["unch"][gidx] += 1
                bucket["total"][gidx] += 1
                if has50:
                    bucket["n50"][gidx] += 1
                    if above50:
                        bucket["above50"][gidx] += 1
                if has200:
                    bucket["n200"][gidx] += 1
                    if above200:
                        bucket["above200"][gidx] += 1
                if high52:
                    bucket["highs"][gidx] += 1
                if low52:
                    bucket["lows"][gidx] += 1

            if gidx == latest_i and i == len(bars) - 1:
                raw_close = bar["raw_close"]
                raw_prev = bar["raw_prev"]
                change_pct = (raw_close / raw_prev - 1.0) * 100.0 if raw_prev else 0.0
                return_3m = None
                if return3m_gidx is not None:
                    base_pos = bisect_right(bar_indices, return3m_gidx) - 1
                    if base_pos >= 0 and bars[base_pos]["close"] > 0:
                        return_3m = round(
                            (bar["close"] / bars[base_pos]["close"] - 1.0) * 100.0, 2
                        )
                latest_detail[symbol] = {
                    "symbol": symbol,
                    "close": round(raw_close, 2),
                    "changePct": round(change_pct, 2),
                    "return3m": return_3m,
                    "above50": bool(above50),
                    "above200": bool(above200),
                    "high52": bool(high52),
                    "low52": bool(low52),
                }

    # ---- helpers to turn accumulators into rows ----------------------------------
    def series_for(key: str) -> list[dict]:
        bucket = acc[key]
        rows: list[dict] = []
        for i, day in enumerate(dates):
            total = bucket["total"][i]
            if total == 0:
                continue
            nifty_close = index_by_date.get(day, {}).get("NIFTY 50", (None, None))[0]
            rows.append(
                {
                    "date": day,
                    "adv": bucket["adv"][i],
                    "dec": bucket["dec"][i],
                    "unch": bucket["unch"][i],
                    "total": total,
                    "highs": bucket["highs"][i],
                    "lows": bucket["lows"][i],
                    "pct50": _pct(bucket["above50"][i], bucket["n50"][i]),
                    "pct200": _pct(bucket["above200"][i], bucket["n200"][i]),
                    "nifty": nifty_close,
                }
            )
        return rows

    def universe_block(key: str) -> dict:
        history_all = series_for(key)
        if not history_all:
            raise RuntimeError(f"no data for universe {key}")
        last = history_all[-1]
        prev = history_all[-2] if len(history_all) > 1 else None

        adv, dec, unch, total = last["adv"], last["dec"], last["unch"], last["total"]
        ratio = round(adv / dec, 2) if dec > 0 else None
        net_adv = adv - dec
        net_hl = last["highs"] - last["lows"]

        current = {
            "adv": adv,
            "dec": dec,
            "unch": unch,
            "total": total,
            "advPct": _pct(adv, total),
            "decPct": _pct(dec, total),
            "advDecRatio": ratio,
            "netAdvances": net_adv,
            "highs": last["highs"],
            "lows": last["lows"],
            "netHighLow": net_hl,
            "pct50": last["pct50"],
            "pct200": last["pct200"],
            "deltaPct50": _delta(last["pct50"], prev["pct50"]) if prev else None,
            "deltaPct200": _delta(last["pct200"], prev["pct200"]) if prev else None,
            "above50Count": acc[key]["above50"][latest_i],
            "dma50Count": acc[key]["n50"][latest_i],
            "above200Count": acc[key]["above200"][latest_i],
            "dma200Count": acc[key]["n200"][latest_i],
            "regime200": regime_from_pct200(last["pct200"]),
            "signal": breadth_signal(last["pct50"], last["pct200"]),
        }

        return {
            "label": UNIVERSE_LABELS[key],
            "count": total,
            "configuredCount": len(universe_members.get(key, [])) if key != ALL else total,
            "current": current,
            "history": history_all[-HISTORY_DAYS:],
            "lastDate": last["date"],
            "prevDate": prev["date"] if prev else None,
        }

    universes = {key: universe_block(key) for key in (NIFTY50, NIFTY500, ALL)}

    # ---- sector matrix (latest day) ---------------------------------------------
    def latest_index_close(name: str) -> tuple[str | None, float | None, float | None]:
        best_day: str | None = None
        for day in dates[: latest_i + 1][::-1]:
            if name in index_by_date.get(day, {}):
                close, change = index_by_date[day][name]
                return day, close, change
        return best_day, None, None

    sectors_out: list[dict] = []
    for sector in SECTORS:
        key = sector["key"]
        members = universe_members.get(key, [])
        member_details = [latest_detail[sym] for sym, _, _ in members if sym in latest_detail]

        advances = acc[key]["adv"][latest_i]
        declines = acc[key]["dec"][latest_i]
        unchanged = acc[key]["unch"][latest_i]
        count = acc[key]["total"][latest_i]

        idx_day, idx_close, idx_change = latest_index_close(sector["index_name"])
        change_source = "index"
        change_1d = idx_change if (idx_day == as_of and idx_change is not None) else None
        if change_1d is None:
            change_source = "constituents"
            if member_details:
                change_1d = round(
                    sum(d["changePct"] for d in member_details) / len(member_details), 2
                )

        def enrich(detail: dict) -> dict:
            company, industry = symbol_info.get(detail["symbol"], (detail["symbol"], ""))
            return {
                **detail,
                "name": company,
                "industry": industry,
            }

        enriched = [enrich(d) for d in member_details]
        # Every stock in the sector, ranked by 3-month return (best first).
        # Stocks without three months of history (or missing the base session)
        # sink to the bottom in symbol order.
        stocks = sorted(
            enriched,
            key=lambda d: (
                d["return3m"] is None,
                -(d["return3m"] if d["return3m"] is not None else 0.0),
                d["symbol"],
            ),
        )

        # Sector 3-month return: official sector index close vs. its close on
        # the base session. If the index close is missing at either end (for
        # example a newly launched index), fall back to the equal-weight mean
        # 3-month return of the sector's member stocks, flagged in the payload.
        base_idx = (
            index_by_date.get(return3m_base_date, {}).get(sector["index_name"])
            if return3m_base_date
            else None
        )
        base_idx_close = base_idx[0] if base_idx else None
        if idx_day == as_of and idx_close and base_idx_close:
            change_3m = round((idx_close / base_idx_close - 1.0) * 100.0, 2)
            change_3m_source = "index"
        else:
            member_returns = [d["return3m"] for d in member_details if d["return3m"] is not None]
            change_3m = (
                round(sum(member_returns) / len(member_returns), 2) if member_returns else None
            )
            change_3m_source = "constituents"

        sectors_out.append(
            {
                "key": key,
                "name": sector["name"],
                "indexName": sector["index_name"],
                "indexClose": idx_close,
                "count": count,
                "configuredCount": len(members),
                "change1d": _round_or_none(change_1d, 2),
                "changeSource": change_source,
                "change3m": change_3m,
                "change3mSource": change_3m_source,
                "advances": advances,
                "declines": declines,
                "unchanged": unchanged,
                "pct50": _pct(acc[key]["above50"][latest_i], acc[key]["n50"][latest_i]),
                "pct200": _pct(acc[key]["above200"][latest_i], acc[key]["n200"][latest_i]),
                "highs": acc[key]["highs"][latest_i],
                "lows": acc[key]["lows"][latest_i],
                "netHighLow": acc[key]["highs"][latest_i] - acc[key]["lows"][latest_i],
                "stocks": stocks,
            }
        )

    # ---- benchmark ----------------------------------------------------------------
    def benchmark_block(name: str) -> dict:
        day, close, change = latest_index_close(name)
        return {"date": day, "close": _round_or_none(close, 2), "changePct": _round_or_none(change, 2)}

    generated_at = datetime.now(IST).isoformat(timespec="seconds")

    return {
        "schemaVersion": 1,
        "meta": {
            "asOf": as_of,
            "generatedAt": generated_at,
            "source": "NSE end-of-day Bhavcopy (UDiFF), NSE index closes, NSE index constituents",
            "priceHistoryStart": dates[0],
            "tradingDaysStored": n_dates,
            "historyDays": HISTORY_DAYS,
            "return3mBaseDate": return3m_base_date,
            "latestIndexDate": benchmark_block("NIFTY 50")["date"],
            "notes": [
                "End-of-day data only; refreshed automatically after NSE publishes the daily Bhavcopy.",
                "Index membership is NSE's current constituent list applied across history.",
                "Indicators use at least 50 / 200 / 252 trading sessions of history per stock; counts exclude stocks with shorter history.",
            ],
        },
        "benchmark": {
            "nifty50": benchmark_block("NIFTY 50"),
            "nifty500": benchmark_block("NIFTY 500"),
        },
        "universes": universes,
        "sectors": sectors_out,
    }
