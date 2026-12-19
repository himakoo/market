"""Downloaders and parsers for official NSE end-of-day files.

Everything here uses only the Python standard library so the GitHub Action
needs no third-party packages.

Endpoints used (all public, no API key):
  * Daily Bhavcopy (UDiFF, zip):  nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_YYYYMMDD_F_0000.csv.zip
  * Daily all-index close:        nsearchives.nseindia.com/content/indices/ind_close_all_DDMMYYYY.csv
  * Index constituents:           nsearchives.nseindia.com/content/indices/ind_<index>list.csv

These files are published by NSE after market close (around 18:00-19:00 IST)
and are end-of-day only. A missing file (HTTP 404) simply means a weekend,
trading holiday, or "not published yet".
"""

from __future__ import annotations

import csv
import io
import random
import ssl
import time
import urllib.error
import urllib.request
import zipfile
from datetime import date

from definitions import INDEX_NAME_MAP

BASE_URL = "https://nsearchives.nseindia.com"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    ),
    "Accept": "*/*",
    "Accept-Language": "en-US,en;q=0.9",
    "Referer": "https://www.nseindia.com/",
}

_SSL_CONTEXT = ssl.create_default_context()


class NotFound(Exception):
    """The remote file does not exist (weekend, holiday or not yet published)."""


class DownloadError(Exception):
    """The remote file exists but could not be downloaded."""


def http_get(url: str, timeout: int = 30, retries: int = 3) -> bytes:
    """GET a URL with polite retries. Raises NotFound on HTTP 404."""
    last_error: Exception | None = None
    for attempt in range(retries):
        try:
            request = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(request, timeout=timeout, context=_SSL_CONTEXT) as response:
                return response.read()
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                raise NotFound(url) from exc
            last_error = exc
        except Exception as exc:  # noqa: BLE001 - network errors vary
            last_error = exc
        time.sleep(1.2 * (attempt + 1) + random.random() * 0.5)
    raise DownloadError(f"{url}: {last_error}")


def _to_float(value) -> float | None:
    if value is None:
        return None
    text = str(value).strip().replace(",", "")
    if text in ("", "-", "NA", "N.A.", "null", "None"):
        return None
    try:
        number = float(text)
    except ValueError:
        return None
    return number


# ---------------------------------------------------------------------------
# Daily Bhavcopy
# ---------------------------------------------------------------------------

def bhavcopy_url(day: date) -> str:
    return (
        f"{BASE_URL}/content/cm/BhavCopy_NSE_CM_0_0_0_"
        f"{day.strftime('%Y%m%d')}_F_0000.csv.zip"
    )


def fetch_bhavcopy(day: date, extra_symbols: frozenset[str] = frozenset()) -> list[tuple] | None:
    """Download and parse one day's Bhavcopy.

    Returns a list of (symbol, series, close, prevclose, high, low) tuples, or
    None when NSE has no file for that date.

    Every EQ-series equity is included. Non-EQ rows (BE, RR, ...) are kept
    only when the symbol belongs to one of the tracked indices, so that index
    universes reflect NSE's full constituent list while "All NSE Equities"
    stays EQ-only as specified.
    """
    try:
        raw = http_get(bhavcopy_url(day))
    except NotFound:
        return None

    try:
        archive = zipfile.ZipFile(io.BytesIO(raw))
        names = [n for n in archive.namelist() if n.lower().endswith(".csv")]
        if not names:
            raise DownloadError(f"Bhavcopy zip for {day} has no CSV")
        text = archive.read(names[0]).decode("utf-8-sig", errors="replace")
    except zipfile.BadZipFile as exc:
        raise DownloadError(f"Bhavcopy zip for {day} is corrupt") from exc

    reader = csv.DictReader(io.StringIO(text))
    best: dict[str, tuple] = {}
    for row in reader:
        series = (row.get("SctySrs") or "").strip().upper()
        symbol = (row.get("TckrSymb") or "").strip().upper()
        if not symbol:
            continue
        if series != "EQ" and symbol not in extra_symbols:
            continue
        close = _to_float(row.get("ClsPric"))
        prev = _to_float(row.get("PrvsClsgPric"))
        high = _to_float(row.get("HghPric"))
        low = _to_float(row.get("LwPric"))
        if close is None or close <= 0 or high is None or low is None:
            continue
        if prev is None or prev <= 0:
            prev = close
        turnover = _to_float(row.get("TtlTrfVal")) or 0.0
        previous = best.get(symbol)
        # A symbol can rarely appear in more than one series; keep the most
        # liquid line so every stock is counted exactly once per day.
        if previous is None or turnover > previous[6]:
            best[symbol] = (symbol, series, close, prev, high, low, turnover)

    return [row[:6] for row in best.values()]


# ---------------------------------------------------------------------------
# Daily all-index closes (used for sector 1D change and the NIFTY benchmark)
# ---------------------------------------------------------------------------

def index_close_url(day: date) -> str:
    return f"{BASE_URL}/content/indices/ind_close_all_{day.strftime('%d%m%Y')}.csv"


def fetch_index_closes(day: date) -> dict[str, tuple[float, float | None]] | None:
    """Return {canonical_index_name: (close, change_pct)} for a date.

    Returns None when the file is not available.
    """
    try:
        raw = http_get(index_close_url(day))
    except NotFound:
        return None

    text = raw.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    result: dict[str, tuple[float, float | None]] = {}
    for row in reader:
        source = (row.get("Index Name") or "").strip().lower()
        canonical = INDEX_NAME_MAP.get(source)
        if not canonical:
            continue
        close = _to_float(row.get("Closing Index Value"))
        change = _to_float(row.get("Change(%)"))
        if close is None or close <= 0:
            continue
        result[canonical] = (close, change)
    return result


# ---------------------------------------------------------------------------
# Index constituents
# ---------------------------------------------------------------------------

def constituents_url(file_key: str) -> str:
    return f"{BASE_URL}/content/indices/ind_{file_key}list.csv"


def fetch_constituents(file_key: str) -> list[tuple[str, str, str]]:
    """Return [(symbol, company_name, industry)] for an NSE index."""
    raw = http_get(constituents_url(file_key), retries=4)
    text = raw.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    rows: list[tuple[str, str, str]] = []
    seen: set[str] = set()
    for row in reader:
        symbol = (row.get("Symbol") or "").strip().upper()
        if not symbol or symbol in seen:
            continue
        # Index constituent files can include non-EQ lines (trade-to-trade,
        # REIT units, ...). They are still index members, so no series filter.
        seen.add(symbol)
        company = (row.get("Company Name") or symbol).strip()
        industry = (row.get("Industry") or "").strip()
        rows.append((symbol, company, industry))
    if len(rows) < 2:
        raise DownloadError(f"Constituent list '{file_key}' looks empty")
    return rows
