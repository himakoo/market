import { BarChart3, CalendarDays, Moon, Sun } from 'lucide-react'
import { fmtDate, fmtDateShort, fmtInt } from '../lib/format.js'
import { tone } from '../lib/tone.js'

const TABS = [
  { key: 'nifty50', label: 'NIFTY 50' },
  { key: 'nifty500', label: 'NIFTY 500' },
  { key: 'all', label: 'All NSE Equities' },
]

export default function TopNav({ data, universeKey, onUniverseChange, theme, onToggleTheme }) {
  const active = data.universes[universeKey]
  const signalTone = tone(active.current.signal.tone)
  const asOf = data.meta.asOf

  const tabCount = (key) => {
    const universe = data.universes[key]
    return key === 'all' ? universe.count : (universe.configuredCount ?? universe.count)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md supports-[backdrop-filter]:bg-canvas/80">
      <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 px-4 py-2 sm:gap-y-2.5 sm:px-6 sm:py-2.5 lg:px-8 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:gap-x-6">
        {/* Brand + live regime pill */}
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fg text-canvas"
            aria-hidden="true"
          >
            <BarChart3 size={17} strokeWidth={2.5} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-base font-bold leading-none tracking-tight text-fg sm:text-[17px]">
                Market
              </span>
              <span
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10.5px] font-semibold leading-none ${signalTone.bg} ${signalTone.border} ${signalTone.text}`}
                title="Headline breadth regime for the selected universe, derived from the share of stocks above their 50-DMA and 200-DMA."
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${signalTone.dot}`}
                  aria-hidden="true"
                />
                {active.current.signal.label}
              </span>
            </div>
            <p className="mt-1 hidden truncate text-[11px] leading-none text-muted lg:block">
              Daily NSE Participation, 52W Extremes &amp; Moving Average Health
            </p>
          </div>
        </div>

        {/* Universe tabs */}
        <div className="col-span-2 row-start-2 flex min-w-0 items-center xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:justify-center">
          <div
            role="tablist"
            aria-label="Stock universe"
            className="scroll-slim inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-line bg-chip/70 p-1"
          >
            {TABS.map((tab) => {
              const selected = tab.key === universeKey
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onUniverseChange(tab.key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-[12.5px] font-semibold transition-colors xl:py-1.5 ${
                    selected
                      ? 'bg-fg text-canvas shadow-sm'
                      : 'text-muted hover:bg-card hover:text-fg'
                  }`}
                >
                  {tab.key === 'all' ? (
                    <>
                      <span className="sm:hidden">All Equities</span>
                      <span className="hidden sm:inline">{tab.label}</span>
                    </>
                  ) : (
                    tab.label
                  )}
                  <span
                    className={`hidden rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none sm:inline-block ${
                      selected ? 'bg-canvas/20 text-canvas' : 'bg-card text-muted'
                    }`}
                  >
                    {fmtInt(tabCount(tab.key))}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* As-of date + theme toggle */}
        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 xl:col-start-3">
          <div
            className="hidden items-center gap-1.5 text-[11.5px] text-muted md:flex"
            title="Latest NSE end-of-day trading session in the dataset"
          >
            <CalendarDays size={13} strokeWidth={2.2} className="text-subtle" aria-hidden="true" />
            <span>Data as of</span>
            <span className="font-semibold text-fg">{fmtDate(asOf)}</span>
          </div>
          <div
            className="flex items-center gap-1.5 text-[11.5px] text-muted md:hidden"
            title={`Data as of ${fmtDate(asOf)}`}
          >
            <CalendarDays size={13} strokeWidth={2.2} className="text-subtle" aria-hidden="true" />
            <span className="font-semibold text-fg">{fmtDateShort(asOf)}</span>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-card text-muted shadow-[var(--card-shadow)] transition-colors hover:border-line-strong hover:text-fg xl:h-8 xl:w-8"
          >
            {theme === 'dark' ? (
              <Sun size={15} strokeWidth={2.2} />
            ) : (
              <Moon size={15} strokeWidth={2.2} />
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
