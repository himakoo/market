import { useState } from 'react'
import {
  Activity,
  ArrowUpDown,
  BookOpen,
  ChevronDown,
  Compass,
  Database,
  Layers,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react'
import { fmtDate, fmtInt } from '../lib/format.js'

const ITEMS = [
  {
    id: 'advances-declines',
    icon: ArrowUpDown,
    title: 'Advances vs Declines',
    summary: 'How many stocks went up versus down; it measures the day’s participation.',
    body: (
      <>
        <p>
          An <strong>advance</strong> is a stock whose close is higher than its previous close; a{' '}
          <strong>decline</strong> is a stock that closed lower. Stocks that close unchanged are
          counted separately.
        </p>
        <ul>
          <li>
            <strong>A/D Ratio</strong> = advances ÷ declines. Above 1.0 means more stocks rose than
            fell; below 1.0 means more fell.
          </li>
          <li>
            <strong>Net Advances</strong> = advances − declines. A positive reading shows the rally
            is broad; a negative reading shows broad selling.
          </li>
          <li>
            Watch for <strong>divergence</strong>: if the NIFTY 50 rises but advances are fewer
            than declines, a handful of heavyweights is carrying the index while most stocks lag.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'highs-lows',
    icon: TrendingUp,
    title: '52-Week Highs vs Lows',
    summary: 'Counts of stocks at fresh yearly extremes; it measures the strength of the trend.',
    body: (
      <>
        <p>
          A stock makes a <strong>new 52-week high</strong> when its latest high is at or above the
          highest high of the prior 252 trading sessions. A <strong>new 52-week low</strong> works
          the same way with the lowest low. A stock can be counted in both if it trades in a very
          wide range that day.
        </p>
        <ul>
          <li>
            <strong>Net Highs − Lows</strong> = 52-week highs minus 52-week lows. A rising positive
            number means leadership is broadening; a falling negative number means more stocks are
            breaking down.
          </li>
          <li>
            The <strong>10-session sparkline</strong> on the KPI card shows the recent direction of
            net highs minus lows.
          </li>
          <li>
            Many new lows while the index is near its high is a classic warning that the rally is
            narrow.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'moving-averages',
    icon: Activity,
    title: '% Above 50-DMA and 200-DMA',
    summary: 'Share of stocks in medium- and long-term uptrends.',
    body: (
      <>
        <p>
          A stock’s <strong>50-day moving average (50-DMA)</strong> is the average of its last 50
          closing prices; the <strong>200-DMA</strong> averages the last 200. Price above its 50-DMA
          suggests a healthy medium-term trend; above its 200-DMA suggests the long-term trend is
          still up.
        </p>
        <ul>
          <li>
            <strong>% Above 50-DMA</strong> shows how many stocks are in medium-term uptrends. It is
            quicker to react. The <span className="text-bull">green</span> advisory at 80% marks an
            overbought zone; the <span className="text-bear">red</span> advisory at 20% marks an
            oversold zone.
          </li>
          <li>
            <strong>% Above 200-DMA</strong> tracks the long-term health of the market. The regime
            label uses these thresholds: above 60% is a broad uptrend (risk-on); 40–60% is
            mixed/selective; below 40% is weak/defensive (risk-off).
          </li>
          <li>
            The <strong>delta badge</strong> shows the change in percentage points versus the
            previous trading session.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'regime',
    icon: Compass,
    title: 'Reading the regime pill',
    summary: 'A quick headline summary that combines the 50-DMA and 200-DMA readings.',
    body: (
      <>
        <p>The pill beside the title summarises where the selected universe stands today:</p>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>Pill</th>
                <th>What it typically means</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="whitespace-nowrap font-semibold text-bull">Bullish Breadth</td>
                <td>Both 50-DMA and 200-DMA participation are strong (each at least 60%). The advance is broad.</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap font-semibold text-amber">Mixed Breadth</td>
                <td>Participation is neither broad nor weak; stock selection matters more than direction.</td>
              </tr>
              <tr>
                <td className="whitespace-nowrap font-semibold text-amber">Narrow Rally</td>
                <td>
                  The long-term trend is intact (200-DMA at least 60%) but short-term participation
                  has cracked (under 50% above 50-DMA). Gains are concentrated in fewer stocks.
                </td>
              </tr>
              <tr>
                <td className="whitespace-nowrap font-semibold text-amber">Fragile Rebound</td>
                <td>
                  Short-term participation has improved sharply (50-DMA at least 60%) while the
                  long-term trend is still broken (200-DMA under 40%). An early recovery, not yet
                  confirmed.
                </td>
              </tr>
              <tr>
                <td className="whitespace-nowrap font-semibold text-bear">Bearish Breadth</td>
                <td>Both medium- and long-term participation are weak (each under 40%). Defensive market.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </>
    ),
  },
  {
    id: 'charts',
    icon: Layers,
    title: 'History charts and sector matrix',
    summary: 'How to use the timeframes, the chart toggle and the sortable sector table.',
    body: (
      <>
        <ul>
          <li>
            <strong>Left chart:</strong> the share of stocks above their 50-DMA and 200-DMA over the
            selected window. Green shading above 80% is the overbought zone; red shading below 20%
            is oversold. Tap, drag or hover any point to see both readings plus the NIFTY 50 close.
          </li>
          <li>
            <strong>Right chart:</strong> toggle between <strong>Net 52W Highs − Lows</strong>{' '}
            (green/red bars: today’s new highs minus new lows) and the{' '}
            <strong>Cumulative Advance–Decline Line</strong> (a running total of advances minus
            declines, starting from zero at the beginning of the selected window). A rising A/D line
            means participation is broadening; a falling line means it is narrowing.
          </li>
          <li>
            <strong>Timeframe:</strong> 1M, 3M, 6M and 1Y correspond to about 22, 66, 126 and 252
            trading sessions.
          </li>
          <li>
            <strong>Sector matrix:</strong> compare the 11 core NSE sectoral indices. The matrix
            is ranked by each sector’s <strong>3M Return</strong> (highest first) by default; sort
            by any other column to change the ranking. On a phone or tablet each sector is a card
            — use the <strong>Sort by</strong> control to reorder and tap a card to see every
            stock in the sector ranked by <strong>3-month return</strong>. On a computer the same
            data is a table: click a column heading to sort (click again to reverse) and click a
            row to see all its stocks. The <strong>1D Change</strong> and <strong>3M Return</strong>{' '}
            are official sector index changes; if an index close is unavailable, an equal-weight
            average of its stocks is shown with a <strong>≈</strong> marker.
          </li>
          <li>
            <strong>Universes:</strong> NIFTY 50 covers the 50 large-cap index stocks; NIFTY 500
            covers the 500-stock broad market index; All NSE Equities covers every stock trading in
            the NSE EQ series.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'methodology',
    icon: Database,
    title: 'Methodology and data sources',
    summary: 'Where the numbers come from and the assumptions behind them.',
    body: (meta) => (
      <>
        <ul>
          <li>
            <strong>Sources (all official NSE):</strong> daily end-of-day Bhavcopy in UDiFF format
            (trade dates and prices), the daily <code>ind_close_all</code> index close file, and
            NSE’s published index constituent lists.
          </li>
          <li>
            <strong>History window:</strong> NSE’s UDiFF Bhavcopy format begins on 8 July 2024, so
            that is the earliest session in the dataset. The updater backfills up to three years of
            available sessions and keeps the latest 300 sessions per universe for the charts.
          </li>
          <li>
            <strong>Index membership:</strong> each universe (NIFTY 50, NIFTY 500) and each sector
            uses NSE’s <em>current</em> constituent list applied across the whole history. This
            avoids survivorship gaps in the archives but is not a point-in-time membership record.
          </li>
          <li>
            <strong>What counts:</strong> end-of-day closes are from the EQ series, plus non-EQ
            symbols that are members of a tracked index (NIFTY 500 includes a few REITs/InvITs in
            the RR series and one trade-for-trade BE name). A symbol trading in two series is counted
            once using its most liquid line. Price changes are corporate-action adjusted for
            splits/bonuses using NSE’s previous-close field.
          </li>
          <li>
            <strong>3-month return (sectors and stocks):</strong> the latest close compared with the
            close on the last trading session on or before the same calendar date three months
            earlier. At sector level it uses the official sector index close; inside an expanded
            sector each stock uses its own adjusted close (splits and bonuses neutralised using
            NSE’s previous-close adjustments). Stocks with less than three months of history show a
            dash. Every sector list shows all current constituents, ranked from highest to lowest
            3-month return, and the sector matrix itself is ranked by sector 3-month return by
            default.
          </li>
          <li>
            <strong>Warm-up periods:</strong> a stock needs at least 50, 200 or 252 stored sessions
            before it enters the corresponding moving-average or 52-week metric (computed using
            unadjusted local highs/lows and closes, consistent across the series). Counts on each
            day include only stocks with enough history, which is why the denominator shown on the
            50-DMA/200-DMA cards can be slightly smaller than the universe count.
          </li>
          <li>
            <strong>Coverage:</strong> the dataset currently holds{' '}
            <strong>{fmtInt(meta?.tradingDaysStored ?? 0)}</strong> trading sessions from{' '}
            <strong>{fmtDate(meta?.priceHistoryStart)}</strong> to{' '}
            <strong>{fmtDate(meta?.asOf)}</strong>.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'disclaimer',
    icon: ShieldCheck,
    title: 'Disclaimer and limitations',
    summary: 'This dashboard is for personal study, not investment advice.',
    body: (
      <>
        <ul>
          <li>
            This is a <strong>personal, educational dashboard</strong>. It is not investment
            research, a recommendation, or a solicitation to buy or sell any security.
          </li>
          <li>
            Data is supplied by NSE and may be delayed, revised, incomplete or temporarily
            unavailable. Breadth indicators describe the past; they do not predict future returns.
          </li>
          <li>
            End-of-day files are refreshed automatically on weekday evenings after NSE publishes
            them (around 7:15 pm and 9:15 pm IST). On exchange holidays or when NSE publishes late,
            the dashboard simply keeps showing the latest completed session.
          </li>
          <li>
            The data is fetched from public NSE archive endpoints by an automated script; this site
            is not affiliated with or endorsed by the National Stock Exchange of India.
          </li>
        </ul>
      </>
    ),
  },
]

export default function Education({ meta }) {
  const [open, setOpen] = useState('advances-declines')
  const liveMeta = {
    tradingDaysStored: meta?.tradingDaysStored ?? 0,
    priceHistoryStart: meta?.priceHistoryStart ?? null,
    asOf: meta?.asOf ?? null,
  }

  return (
    <section className="mt-7 sm:mt-9" aria-labelledby="learn-title">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            Investor Education
          </p>
          <h2 id="learn-title" className="mt-1 flex items-center gap-2 text-lg font-semibold tracking-tight sm:text-xl">
            <BookOpen size={19} className="text-muted" aria-hidden="true" />
            How to Read Market Breadth
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
            Short explanations of every metric on this page, how the numbers are computed, and
            their limitations. Tap a topic to expand it.
          </p>
        </div>
      </div>

      <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--card-shadow)]">
        {ITEMS.map((item) => {
          const isOpen = open === item.id
          const Icon = item.icon
          return (
            <div key={item.id}>
              <h3>
                <button
                  type="button"
                  id={`learn-btn-${item.id}`}
                  aria-expanded={isOpen}
                  aria-controls={`learn-panel-${item.id}`}
                  onClick={() => setOpen(isOpen ? null : item.id)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-chip/40 sm:px-5"
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isOpen ? 'bg-fg text-canvas' : 'bg-chip text-muted'
                    }`}
                    aria-hidden="true"
                  >
                    <Icon size={15} strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-semibold text-fg">{item.title}</span>
                    <span className="mt-0.5 hidden text-xs text-muted sm:block">{item.summary}</span>
                  </span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`shrink-0 text-muted transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-fg' : ''
                    }`}
                  />
                </button>
              </h3>
              {isOpen && (
                <div
                  id={`learn-panel-${item.id}`}
                  role="region"
                  aria-labelledby={`learn-btn-${item.id}`}
                  className="px-4 pb-5 sm:px-5 sm:pl-16"
                >
                  <div className="learn-prose max-w-3xl text-[13px] leading-relaxed text-muted">
                    {typeof item.body === 'function' ? item.body(liveMeta) : item.body}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
