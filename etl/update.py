#!/usr/bin/env python3
"""Update the local NSE database and regenerate the dashboard JSON.

Typical use (what the GitHub Action runs every weekday evening):

    python etl/update.py

On the first run it backfills daily Bhavcopy files from NSE's archives (up to
three years, limited by the UDiFF format's 8 July 2024 start), stores them as
gzip-compressed per-day blobs in data/market.db, then computes the breadth
payload. Later runs only fetch missing sessions, so a normal daily update
downloads one Bhavcopy file plus one index-close file.

Options:
    --skip-download     recompute data.json from the existing database only
    --force-backfill    re-attempt every session in the backfill window
    --workers N         parallel downloads (default 5)
"""

from __future__ import annotations

import argparse
import gzip
import json
import sqlite3
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import compute
import nse
from definitions import SECTORS, UDIFF_START_DATE, UNIVERSES

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
DB_PATH = DATA_DIR / "market.db"
OUT_JSON = ROOT / "web" / "public" / "data" / "data.json"

IST = timezone(timedelta(hours=5, minutes=30))

BACKFILL_CALENDAR_DAYS = 1095       # ~3 years; enough for 1Y charts of 200-DMA / 52W metrics
INDEX_CLOSE_LOOKBACK_DAYS = 560     # index closes only needed for recent chart tooltips
INDEX_CLOSE_RETRY_DAYS = 21         # re-check missing index closes for the last 3 weeks
MIN_DATES_FOR_INCREMENTAL = 400     # fewer stored sessions than this -> run a full backfill
RECENT_MISSING_WARN_DAYS = 10       # mention missing files for very recent weekdays

# Each trading day is stored as one gzip blob. Keeping the database as a single
# compact file makes it cheap to commit back to GitHub after every update.
SCHEMA = """
CREATE TABLE IF NOT EXISTS prices (
    date TEXT PRIMARY KEY,
    data BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS index_closes (
    date TEXT PRIMARY KEY,
    data BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS constituents (
    universe TEXT NOT NULL,
    symbol   TEXT NOT NULL,
    company  TEXT,
    industry TEXT,
    PRIMARY KEY (universe, symbol)
);
CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT
);
"""


def connect(path: Path) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path, isolation_level=None)
    conn.execute("PRAGMA journal_mode = DELETE")
    conn.execute("PRAGMA synchronous = NORMAL")
    conn.executescript(SCHEMA)
    # Only write the header when needed: an unconditional PRAGMA user_version
    # bumps SQLite's change counter every run and would dirty the git file.
    if conn.execute("PRAGMA user_version").fetchone()[0] != 2:
        conn.execute("PRAGMA user_version = 2")
    return conn


# ---------------------------------------------------------------------------
# Blob encoding (shared format with compute.py)
# ---------------------------------------------------------------------------

def encode_prices(rows: list[tuple]) -> bytes:
    """rows: (symbol, series, close, prevclose, high, low) -> gzipped text."""
    text = "\n".join(
        f"{symbol},{series},{close:.4f},{prevclose:.4f},{high:.4f},{low:.4f}"
        for symbol, series, close, prevclose, high, low in rows
    )
    return gzip.compress(text.encode("utf-8"), compresslevel=6)


def encode_index_closes(closes: dict[str, tuple[float, float | None]]) -> bytes:
    payload = {name: [close, change] for name, (close, change) in closes.items()}
    return gzip.compress(json.dumps(payload, separators=(",", ":")).encode("utf-8"), compresslevel=6)


# ---------------------------------------------------------------------------
# Constituents (index membership)
# ---------------------------------------------------------------------------

def refresh_constituents(conn: sqlite3.Connection, force: bool = False) -> None:
    """Refresh stored membership for every tracked universe/sector.

    Rows are only rewritten when NSE's published list actually differs from
    what is already stored, so a no-change day leaves the database file
    byte-for-byte untouched and the workflow can skip committing it.
    (``force`` is kept for CLI compatibility; membership is always checked.)
    """
    del force
    existing = conn.execute("SELECT COUNT(*) FROM constituents").fetchone()[0]

    lists = [(u["key"], u["file"]) for u in UNIVERSES] + [
        (s["key"], s["file"]) for s in SECTORS
    ]
    ok = 0
    changed = 0
    failed: list[str] = []
    for key, file_key in lists:
        try:
            members = nse.fetch_constituents(file_key)
        except Exception as exc:  # noqa: BLE001 - keep the previous list on failure
            failed.append(f"{key} ({exc})")
            continue
        stored = [
            (row[0], row[1] or "", row[2] or "")
            for row in conn.execute(
                "SELECT symbol, company, industry FROM constituents WHERE universe = ?",
                (key,),
            )
        ]
        wanted = [(sym, company or "", industry or "") for sym, company, industry in members]
        if sorted(stored) != sorted(wanted):
            conn.execute("BEGIN")
            try:
                conn.execute("DELETE FROM constituents WHERE universe = ?", (key,))
                conn.executemany(
                    "INSERT INTO constituents (universe, symbol, company, industry) VALUES (?, ?, ?, ?)",
                    [(key, sym, company, industry) for sym, company, industry in members],
                )
                conn.execute("COMMIT")
            except Exception:
                conn.execute("ROLLBACK")
                raise
            changed += 1
        ok += 1
        time.sleep(0.05)

    if failed:
        print(f"[constituents] checked {ok}/{len(lists)} lists; kept previous data for: "
              + ", ".join(failed))
        if existing == 0:
            raise RuntimeError("Could not download any NSE index constituent list.")
    else:
        print(f"[constituents] checked {ok} index lists ({changed} updated)")


def tracked_index_symbols(conn: sqlite3.Connection) -> frozenset[str]:
    """Symbols that belong to any tracked index, across all series."""
    return frozenset(row[0] for row in conn.execute("SELECT DISTINCT symbol FROM constituents"))


# ---------------------------------------------------------------------------
# Daily files
# ---------------------------------------------------------------------------

def _fetch_day(
    day: date,
    extra_symbols: frozenset[str],
    need_prices: bool,
    need_index: bool,
) -> dict:
    """Worker run in a thread: download and parse one session's files."""
    result: dict = {"day": day.isoformat(), "need_index": need_index}

    if need_prices:
        try:
            prices = nse.fetch_bhavcopy(day, extra_symbols)
        except Exception as exc:  # noqa: BLE001
            result["error"] = str(exc)
            return result
        if prices is None:
            result["missing"] = True
            return result
        result["prices"] = prices

    if need_index:
        try:
            result["index"] = nse.fetch_index_closes(day)
        except Exception as exc:  # noqa: BLE001
            result["index_error"] = str(exc)

    return result


def update_prices(conn: sqlite3.Connection, today: date, args) -> dict:
    have_prices = {row[0] for row in conn.execute("SELECT date FROM prices")}
    have_index = {row[0] for row in conn.execute("SELECT date FROM index_closes")}
    force_backfill = args.force_backfill or len(have_prices) < MIN_DATES_FOR_INCREMENTAL
    floor = date.fromisoformat(UDIFF_START_DATE)

    if force_backfill:
        start = max(floor, today - timedelta(days=BACKFILL_CALENDAR_DAYS))
        mode = "backfill"
    elif have_prices:
        # Re-check the last few sessions so a holiday or a transient failure is
        # healed on the next run without a manual backfill.
        start = max(floor, date.fromisoformat(max(have_prices)) - timedelta(days=3))
        mode = "incremental"
    else:
        start = max(floor, today - timedelta(days=BACKFILL_CALENDAR_DAYS))
        mode = "backfill"

    index_from = today - timedelta(days=INDEX_CLOSE_LOOKBACK_DAYS)
    index_retry_from = today - timedelta(days=INDEX_CLOSE_RETRY_DAYS)
    extra_symbols = tracked_index_symbols(conn)

    plan: list[tuple[date, bool, bool]] = []
    for offset in range((today - start).days + 1):
        day = start + timedelta(days=offset)
        # NSE also holds occasional weekend sessions (Muhurat trading, special
        # live sessions), so every calendar day is checked. Ordinary weekends
        # simply return 404 and are ignored.
        iso = day.isoformat()
        need_prices = iso not in have_prices
        need_index = (
            day >= index_from
            and iso not in have_index
            and (need_prices or day >= index_retry_from)
        )
        if need_prices or need_index:
            plan.append((day, need_prices, need_index))

    print(f"[prices] {mode}: {len(plan)} daily files to check "
          f"({start} -> {today}); {len(have_prices)} sessions already stored")

    stored_sessions = 0
    missing_recent: list[str] = []
    errors: list[str] = []
    index_missing = 0
    recent_cutoff = today - timedelta(days=RECENT_MISSING_WARN_DAYS)

    if plan:
        conn.execute("BEGIN")
        try:
            with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
                futures = {
                    pool.submit(_fetch_day, day, extra_symbols, need_prices, need_index): day
                    for day, need_prices, need_index in plan
                }
                done = 0
                for future in as_completed(futures):
                    done += 1
                    day = futures[future]
                    try:
                        result = future.result()
                    except Exception as exc:  # noqa: BLE001
                        errors.append(f"{day}: {exc}")
                        continue

                    if result.get("error"):
                        errors.append(f"{day}: {result['error']}")
                        continue
                    if result.get("missing"):
                        if day >= recent_cutoff and day.weekday() < 5:
                            missing_recent.append(day.isoformat())
                        continue

                    iso = result["day"]
                    if "prices" in result:
                        conn.execute(
                            "INSERT OR REPLACE INTO prices (date, data) VALUES (?, ?)",
                            (iso, encode_prices(result["prices"])),
                        )
                        stored_sessions += 1
                    if result.get("index_error"):
                        errors.append(f"{day} index closes: {result['index_error']}")
                    if result.get("index"):
                        conn.execute(
                            "INSERT OR REPLACE INTO index_closes (date, data) VALUES (?, ?)",
                            (iso, encode_index_closes(result["index"])),
                        )
                        if "NIFTY 50" not in result["index"]:
                            index_missing += 1
                    elif (
                        result.get("need_index")
                        and result.get("index") is None
                        and "prices" in result
                        and "index_error" not in result
                    ):
                        index_missing += 1
                    if done % 50 == 0 or done == len(plan):
                        print(f"[prices] checked {done}/{len(plan)} - stored {stored_sessions} new sessions")
        finally:
            conn.execute("COMMIT")

    stored = conn.execute("SELECT COUNT(*) FROM prices").fetchone()[0]
    latest_row = conn.execute("SELECT MAX(date) FROM prices").fetchone()
    latest = latest_row[0] if latest_row else None
    print(f"[prices] stored {stored_sessions} new sessions; database now holds {stored} sessions "
          f"(latest {latest})")
    if missing_recent:
        print("[prices] no file (holiday or not yet published): " + ", ".join(sorted(missing_recent)))
    if index_missing:
        print(f"[prices] index-close file unavailable for {index_missing} session(s)")
    if errors:
        print(f"[prices] {len(errors)} download error(s); first few:")
        for line in errors[:8]:
            print("   - " + line)
    if stored == 0:
        raise RuntimeError("No price data available - NSE files could not be downloaded.")
    return {"newSessions": stored_sessions, "stored": stored, "latest": latest, "errors": len(errors)}


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def write_payload(conn: sqlite3.Connection) -> dict:
    """Build data.json, keeping the previous generatedAt when nothing changed.

    Without this every run (even on a holiday or before NSE publishes) would
    change only the "last computed" timestamp, forcing a pointless data commit
    and page redeploy.
    """
    payload = compute.build_payload(conn)
    previous = None
    if OUT_JSON.exists():
        try:
            previous = json.loads(OUT_JSON.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            previous = None
    if isinstance(previous, dict):
        old_cmp = json.loads(json.dumps(previous))
        new_cmp = json.loads(json.dumps(payload))
        old_meta = old_cmp.get("meta") if isinstance(old_cmp.get("meta"), dict) else {}
        new_meta = new_cmp.get("meta") if isinstance(new_cmp.get("meta"), dict) else {}
        old_generated = old_meta.pop("generatedAt", None)
        new_meta.pop("generatedAt", None)
        if old_generated and old_cmp == new_cmp:
            payload["meta"]["generatedAt"] = old_generated

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
    try:
        unchanged = OUT_JSON.read_text(encoding="utf-8") == text
    except OSError:
        unchanged = False
    if not unchanged:
        tmp = OUT_JSON.with_suffix(".json.tmp")
        tmp.write_text(text, encoding="utf-8")
        tmp.replace(OUT_JSON)
    return payload


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Update NSE market breadth data")
    parser.add_argument("--skip-download", action="store_true", help="recompute data.json only")
    parser.add_argument("--force-backfill", action="store_true", help="re-check every session in window")
    parser.add_argument("--workers", type=int, default=5, help="parallel downloads (default 5)")
    args = parser.parse_args(argv)

    today = datetime.now(IST).date()
    conn = connect(DB_PATH)
    try:
        if not args.skip_download:
            refresh_constituents(conn, force=args.force_backfill)
            update_prices(conn, today, args)

        payload = write_payload(conn)
        meta = payload["meta"]
        print(f"[done] wrote {OUT_JSON.relative_to(ROOT)} - data as of {meta['asOf']} "
              f"({meta['tradingDaysStored']} sessions stored, source history from {meta['priceHistoryStart']})")
        for key, block in payload["universes"].items():
            cur = block["current"]
            print(
                f"   {block['label']:<20} adv {cur['adv']} / dec {cur['dec']} | "
                f"52W H {cur['highs']} / L {cur['lows']} | "
                f">50DMA {cur['pct50']}% | >200DMA {cur['pct200']}% | {cur['signal']['label']}"
            )
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:  # noqa: BLE001 - print a clear failure for Actions logs
        print(f"[fatal] {exc}", file=sys.stderr)
        sys.exit(1)
