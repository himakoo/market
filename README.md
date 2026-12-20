# Indian Market Breadth — NSE End-of-Day Dashboard

A single-page, mobile-first dashboard that answers one question every evening:
**how broad is the Indian stock market's move?** It is built for personal use and
runs entirely for free on GitHub (Actions for the daily data update + build,
Pages for hosting). New to GitHub? Follow the click-by-click
**[SETUP_GUIDE.md](SETUP_GUIDE.md)** — no coding required.

**Live URL once published:** `https://<your-github-username>.github.io/market/`

---

## What it shows

| Area | Details |
| --- | --- |
| Sticky header | Brand, live **regime pill** (Bullish Breadth / Mixed Breadth / Bearish Breadth / Narrow Rally / Fragile Rebound), universe tabs (**NIFTY 50 · NIFTY 500 (default) · All NSE Equities**), "Data as of" date, light/dark theme toggle (remembered on the device) |
| 4 KPI cards | **Advances vs Declines** (dual counts, A/D ratio, net advances, split bar) · **52-Week Highs vs Lows** (net H−L + 10-session sparkline) · **% Above 50-DMA** (delta badge + 20/80 gauge) · **% Above 200-DMA** (delta badge, 3-zone gauge and regime label: >60% Broad Uptrend · 40–60% Mixed/Selective · <40% Weak/Defensive) |
| Timeframes | 1M · 3M · 6M (default) · 1Y (≈22 / 66 / 126 / 252 trading sessions) |
| Left chart | Share of stocks above their 50-DMA and 200-DMA, shaded 80% / 20% zones, touch tooltip with date, both values and NIFTY 50 close |
| Right chart | Toggle between **Net 52W Highs − Lows** (diverging bars) and the **Cumulative Advance–Decline Line** (running total of advances − declines) |
| Sector matrix | 11 NSE sectoral indices: NIFTY Bank, IT, Auto, Pharma, FMCG, Metal, Energy, Realty, Infra, PSU Bank, Media — **ranked by 3M Return by default**, with sector count, 1D index change, 3-month index return, advance/decline split bar + counts, % above 50-DMA, % above 200-DMA, 52W highs/lows; tap/click any sector to expand **every stock in it ranked by 3-month price return** |
| How to Read Market Breadth | Accordion covering every metric, regime pill rules, chart reading, methodology and limitations |
| Footer | Data sources, freshness timestamp and disclaimer |

### Designed for Android first

- **Sector cards instead of a wide table on phones/tablets:** each sector is a
  tappable card with the same numbers, a **Sort by** selector and a direction
  toggle. Desktop/wide screens get the classic sortable table.
- **Touch-friendly charts:** tap or drag across a chart to reveal the tooltip.
- **No horizontal page scrolling** from 320 px phones to desktop.
- **Add to Home screen** works (web app manifest included) and opens like an app.
- Light theme by default with one-tap dark mode; Inter + JetBrains Mono with
  tabular numerals so figures line up.

---

## Data — real NSE end-of-day files only

No mock, simulated, broker-fed or manually uploaded data is used. Every number
comes from official files published by the National Stock Exchange of India:

| File | Used for |
| --- | --- |
| **Bhavcopy (UDiFF)** — `BhavCopy_NSE_CM_0_0_0_YYYYMMDD_F_0000.csv.zip` | Daily per-stock series, close, previous close, intraday high/low, turnover |
| **Index closes** — `ind_close_all_DDMMYYYY.csv` | NIFTY 50 / NIFTY 500 benchmark closes + daily change, and each sector index's official 1-day change |
| **Index constituent lists** — `ind_<index>list.csv` | Current membership of NIFTY 50, NIFTY 500 and the 11 sector indices |

Derived metrics (advances/declines, 52-week highs/lows, moving-average breadth,
regime labels, cumulative A/D line, sector aggregates and per-stock 3-month
returns) are calculated from those files — they are real figures, not estimates.

### Scheduling

`.github/workflows/update-and-deploy.yml` runs automatically:

- **Weekdays at 19:15 IST and 21:15 IST** (13:45 and 15:45 UTC) — two attempts
  cover evenings when NSE publishes late or a download hiccups.
- **On every push to `main`** (ignoring data-only commits and Markdown, so the
  workflow never loops on its own data commits).
- **Manually** via the Actions tab → *Update data and deploy dashboard* → *Run workflow*.

Each run downloads only what is missing, updates the database, rebuilds the
React app and deploys it to GitHub Pages. `data/market.db` and
`web/public/data/data.json` are committed back to the repository **only when
the data actually changed** — on holidays or before NSE publishes, the run is a
clean no-op and the dashboard keeps showing the last session. NSE's UDiFF
Bhavcopy format starts on **8 July 2024**, so that is the earliest possible
history; the updater backfills the available sessions (~1–2 minutes on the
first run, ~30–60 seconds on normal days).

### Methodology notes (also shown in the UI)

- **Membership:** each universe and sector uses NSE's *current* constituent list
  applied across the whole stored history. This gives consistent membership but
  is not a point-in-time index reconstruction.
- **What counts:** NSE **EQ** series stocks plus non-EQ symbols that are members
  of a tracked index (NIFTY 500 contains a few REITs/InvITs in the `RR` series
  and one trade-for-trade `BE` name). A symbol listed in two series is counted
  once using its highest-turnover line.
- **Corporate actions:** price histories are adjusted for splits/bonuses when
  NSE's previous-close field implies a ratio of ≤ 0.8 or ≥ 1.25.
- **Warm-up:** a stock enters a 50-DMA / 200-DMA / 52-week metric only after
  at least 50 / 200 / 252 stored sessions. This is why the "% above" cards show
  a denominator slightly smaller than the universe count early on.
- **52-week high/low:** today's intraday high/low at or beyond the extreme of
  the prior 252 sessions.
- **Sector 1D change:** official index close change; if an index close is ever
  unavailable, an equal-weight average of member price changes is displayed with
  a `≈` marker.
- **3-month return:** latest adjusted close vs. the adjusted close on the last
  trading session on or before the same calendar date three months earlier
  (e.g. 18 Dec 2026 → 18 Sep 2026; previous session if that was a holiday).
  Corporate actions are neutralised with the same split/bonus adjustment used
  for moving averages. Sector panels list every current constituent ranked from
  highest to lowest 3-month return; stocks with under three months of history
  show `—`.
- **Sector 3M return & default ranking:** each sector's 3-month return is the
  official sector index close-to-close change over the same window; if the
  index close is missing at either end, an equal-weight average of member-stock
  3-month returns is displayed with a `≈` marker. The sector matrix is sorted by
  this column (highest first) by default and can be re-sorted by any column.
- **History kept for charts:** latest 300 sessions per universe inside
  `data.json`; the full ~3-year set stays in `data/market.db`.

---

## Repository layout

```
indian-market-breadth/
├─ .github/workflows/update-and-deploy.yml   # daily data update + build + Pages deploy
├─ data/market.db                            # compact SQLite DB (gzip blob per session)
├─ etl/
│  ├─ definitions.py                         # universes, 11 sectors, index name maps
│  ├─ nse.py                                 # NSE downloads, parsing, retry/User-Agent handling
│  ├─ compute.py                             # breadth engine → data.json payload
│  └─ update.py                              # incremental updater CLI (stdlib only)
├─ web/
│  ├─ index.html · vite.config.js · package.json · package-lock.json
│  ├─ public/ favicon.svg · icon-192.png · icon-512.png · icon-maskable-512.png
│  │          manifest.webmanifest (Add to Home screen / standalone app icon)
│  ├─ public/data/data.json                  # generated dashboard payload
│  └─ src/
│     ├─ App.jsx · main.jsx · index.css
│     ├─ lib/format.js · lib/tone.js
│     └─ components/ TopNav · KpiGrid · BreadthHistory · SectorMatrix ·
│                    Education · Footer · States
├─ README.md · SETUP_GUIDE.md
└─ .gitignore
```

The ETL uses **only the Python standard library** (no `pip install` needed).

---

## Run it locally (optional, for development)

Requirements: Python 3.10+, Node.js 22 LTS (20.19+ also works).

```powershell
# 1. Refresh data from NSE and regenerate data.json
python etl/update.py
#    --skip-download   recompute data.json from the existing database only
#    --force-backfill  re-check every session in the three-year window

# 2. Run the dashboard in development
cd web
npm install
npm run dev        # http://localhost:5173/
npm run build      # production build -> web/dist
```

## How it is built

- **ETL:** Python 3.12, `sqlite3`, `urllib` + `zipfile` + `csv`; five parallel
  download threads with retries; each trading day stored as one gzip blob
  (`symbol,series,close,prevclose,high,low`) inside `data/market.db`.
- **Frontend:** React 18, Vite 6, Tailwind CSS v4 (CSS-variable theme tokens +
  `@custom-variant dark`), Recharts 2, lucide-react icons. Output is fully static
  (no backend, no API keys, no cookies, no analytics).
- **Hosting:** GitHub Actions + GitHub Pages (free for public repositories).
- **Cost:** ₹0. NSE archive files are free and the repository is public.

## Disclaimer

This is a personal, educational dashboard, not investment research or advice.
Data is provided "as is", may be delayed or revised by NSE, and breadth readings
describe the past without predicting future returns. Not affiliated with or
endorsed by the National Stock Exchange of India Ltd.
