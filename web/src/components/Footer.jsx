import { Database, ExternalLink, ShieldAlert } from 'lucide-react'
import { fmtDate, fmtDateTime, fmtInt } from '../lib/format.js'

const SOURCES = [
  {
    label: 'NSE Bhavcopy (UDiFF)',
    href: 'https://www.nseindia.com/all-reports',
    note: 'daily end-of-day prices',
  },
  {
    label: 'NSE Index Closes',
    href: 'https://www.nseindia.com/all-reports',
    note: 'ind_close_all daily file',
  },
  {
    label: 'NSE Index Constituents',
    href: 'https://www.nseindia.com/market-data/live-equity-market',
    note: 'current membership lists',
  },
]

export default function Footer({ meta }) {
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-line bg-card/60">
      <div className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)]">
          {/* About */}
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-fg text-canvas" aria-hidden="true">
                <Database size={12} strokeWidth={2.5} />
              </span>
              <h2 className="text-sm font-semibold text-fg">Indian Market Breadth</h2>
            </div>
            <p className="mt-2.5 max-w-md text-xs leading-relaxed text-muted">
              A personal, single-page dashboard that measures how broadly Indian stocks are
              participating in the trend — using only official end-of-day data published by the
              National Stock Exchange of India (NSE). It updates itself automatically on weekday
              evenings after the market closes, with no manual entry required.
            </p>
            <p className="mt-2 text-[11px] text-subtle">
              {meta?.generatedAt ? `Last computed ${fmtDateTime(meta.generatedAt)}` : null}
              {meta?.tradingDaysStored ? (
                <>
                  {' · '}
                  {fmtInt(meta.tradingDaysStored)} sessions stored since {fmtDate(meta.priceHistoryStart)}
                </>
              ) : null}
            </p>
          </div>

          {/* Data sources */}
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              Data sources
            </h2>
            <ul className="mt-3 space-y-2">
              {SOURCES.map((source) => (
                <li key={source.label} className="text-xs leading-snug">
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-fg underline decoration-line underline-offset-2 transition-colors hover:decoration-fg"
                  >
                    {source.label}
                    <ExternalLink size={11} aria-hidden="true" />
                  </a>
                  <span className="block text-[11px] text-muted">{source.note}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Derived metrics — advances/declines, 52-week highs/lows, moving-average breadth,
              regime labels, cumulative A/D line and sector aggregates — are computed from these
              official files. No broker feeds, simulated values or manual uploads are used.
            </p>
          </div>

          {/* Disclaimer */}
          <div>
            <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              <ShieldAlert size={12} aria-hidden="true" />
              Disclaimer
            </h2>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              This site is for personal information and educational purposes only. It is not
              investment advice, research, or a recommendation to buy or sell any security.
              Market data is believed to be accurate but is provided “as is”, may be revised or
              delayed by NSE, and past breadth readings do not guarantee future returns. Verify
              independently before acting. Not affiliated with or endorsed by NSE.
            </p>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Methodology notes: current index membership is applied across history; indicators
              require sufficient trading history before a stock is counted. See “How to Read
              Market Breadth” above for details.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-1.5 border-t border-line pt-4 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>© {year} Indian Market Breadth · Personal use only</span>
          <span>
            Source data © National Stock Exchange of India Ltd. · End-of-day only
          </span>
        </div>
      </div>
    </footer>
  )
}
