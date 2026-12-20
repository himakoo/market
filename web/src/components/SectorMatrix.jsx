import { Fragment, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronUp } from 'lucide-react'
import {
  clampPct,
  fmtDate,
  fmtDateShort,
  fmtInt,
  fmtNum,
  fmtPct,
  fmtSigned,
} from '../lib/format.js'
import { changeTone, levelBarClass, tone } from '../lib/tone.js'

const COLUMNS = [
  {
    key: 'name',
    label: 'Sector',
    mobileLabel: 'Sector name',
    sortLabel: 'Sector',
    align: 'left',
    srLabel: 'Sector name',
    sortValue: (s) => s.name,
  },
  {
    key: 'change1d',
    label: '1D Change',
    mobileLabel: '1-day change',
    sortLabel: '1D Change',
    align: 'right',
    srLabel: '1-day change',
    sortValue: (s) => s.change1d,
  },
  {
    key: 'change3m',
    label: '3M Return',
    mobileLabel: '3-month return',
    sortLabel: '3M Return',
    align: 'right',
    srLabel: '3-month return',
    sortValue: (s) => s.change3m,
  },
  {
    key: 'advances',
    label: 'Advance / Decline',
    mobileLabel: 'Net advances (adv − dec)',
    sortLabel: 'Net Adv − Dec',
    align: 'left',
    srLabel: 'Net advances (advances minus declines)',
    sortValue: (s) => s.advances - s.declines,
  },
  {
    key: 'pct50',
    label: '% Above 50-DMA',
    mobileLabel: '% above 50-DMA',
    sortLabel: '% >50-DMA',
    align: 'right',
    srLabel: 'percent of stocks above 50-DMA',
    sortValue: (s) => s.pct50,
  },
  {
    key: 'pct200',
    label: '% Above 200-DMA',
    mobileLabel: '% above 200-DMA',
    sortLabel: '% >200-DMA',
    align: 'right',
    srLabel: 'percent of stocks above 200-DMA',
    sortValue: (s) => s.pct200,
  },
  {
    key: 'highlow',
    label: '52W Highs / Lows',
    mobileLabel: 'Net 52-week highs − lows',
    sortLabel: 'Net 52W H − L',
    align: 'right',
    srLabel: 'Net 52-week highs minus lows',
    sortValue: (s) => s.netHighLow,
  },
]

const DEFAULT_SORT_KEY = 'change3m'

function sortSectors(sectors, sortKey, sortDir) {
  const column =
    COLUMNS.find((c) => c.key === sortKey) ??
    COLUMNS.find((c) => c.key === DEFAULT_SORT_KEY)
  const list = [...sectors]
  list.sort((a, b) => {
    const va = column.sortValue(a)
    const vb = column.sortValue(b)
    // Missing values always sink to the bottom, whichever direction is active.
    if (va === null || va === undefined) return vb === null || vb === undefined ? 0 : 1
    if (vb === null || vb === undefined) return -1
    let cmp
    if (typeof va === 'string') cmp = va.localeCompare(vb)
    else cmp = va - vb
    return sortDir === 'asc' ? cmp : -cmp
  })
  return list
}

function directionLabel(column, sortDir) {
  if (column.key === 'name') return sortDir === 'asc' ? 'A → Z' : 'Z → A'
  return sortDir === 'desc' ? 'High → Low' : 'Low → High'
}

/* ------------------------------- Table cells ------------------------------ */

function ChangePill({ sector }) {
  const value = sector.change1d
  if (value === null || value === undefined) {
    return <span className="text-xs text-muted">—</span>
  }
  const approx = sector.changeSource === 'constituents'
  const pillTone = tone(changeTone(value))
  return (
    <span
      className={`inline-flex min-w-[72px] items-center justify-center rounded-md px-2 py-1 text-xs font-semibold leading-none ${pillTone.bg} ${pillTone.text}`}
      title={
        approx
          ? 'Official sector index close was unavailable — showing the equal-weight average price change of the sector’s stocks.'
          : 'Official NSE sector index change for the session.'
      }
    >
      {approx ? '≈ ' : ''}
      {fmtSigned(value, 2, '%')}
    </span>
  )
}

function ThreeMonthPill({ sector }) {
  const value = sector.change3m
  if (value === null || value === undefined) {
    return <span className="text-xs text-muted">—</span>
  }
  const approx = sector.change3mSource === 'constituents'
  const pillTone = tone(changeTone(value))
  return (
    <span
      className={`inline-flex min-w-[76px] items-center justify-center rounded-md px-2 py-1 text-xs font-semibold leading-none ${pillTone.bg} ${pillTone.text}`}
      title={
        approx
          ? 'Official sector index close was unavailable for the 3-month window — showing the equal-weight average 3-month return of the sector’s stocks.'
          : 'Official NSE sector index close-to-close change over the last three months.'
      }
    >
      {approx ? '≈ ' : ''}
      {fmtSigned(value, 2, '%')}
    </span>
  )
}

function AdvanceDeclineCell({ sector }) {
  const total = Math.max(1, sector.advances + sector.declines + sector.unchanged)
  const advWidth = (100 * sector.advances) / total
  const unchWidth = (100 * sector.unchanged) / total
  const decWidth = Math.max(0, 100 - advWidth - unchWidth)
  return (
    <div
      className="flex items-center gap-2.5"
      title={`${sector.advances} advancing, ${sector.declines} declining, ${sector.unchanged} unchanged`}
    >
      <div className="flex h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-chip sm:w-24">
        <div className="h-full bg-bull" style={{ width: `${advWidth}%` }} />
        <div className="h-full bg-line-strong" style={{ width: `${unchWidth}%` }} />
        <div className="h-full bg-bear/70" style={{ width: `${decWidth}%` }} />
      </div>
      <span className="whitespace-nowrap text-xs">
        <span className="font-semibold text-bull">{fmtInt(sector.advances)}</span>
        <span className="mx-1 text-subtle">/</span>
        <span className="font-semibold text-bear">{fmtInt(sector.declines)}</span>
        {sector.unchanged > 0 && (
          <span className="ml-1 text-[10px] text-subtle">+{sector.unchanged}</span>
        )}
      </span>
    </div>
  )
}

function PctCell({ value }) {
  if (value === null || value === undefined) {
    return <span className="text-xs text-muted">—</span>
  }
  return (
    <div className="ml-auto flex w-[88px] flex-col items-end gap-1.5">
      <span className="text-[13px] font-semibold leading-none text-fg">{fmtPct(value, 1)}</span>
      <div className="h-1 w-full overflow-hidden rounded-full bg-chip">
        <div
          className={`h-full rounded-full ${levelBarClass(value)}`}
          style={{ width: `${clampPct(value)}%` }}
        />
      </div>
    </div>
  )
}

/** Full-width percentage tile used by the mobile sector cards. */
function PctStat({ label, value }) {
  const missing = value === null || value === undefined
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className={`mt-1 text-[15px] font-semibold leading-none ${missing ? 'text-muted' : 'text-fg'}`}>
        {missing ? '—' : fmtPct(value, 1)}
      </p>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-chip">
        {!missing && (
          <div
            className={`h-full rounded-full ${levelBarClass(value)}`}
            style={{ width: `${clampPct(value)}%` }}
          />
        )}
      </div>
    </div>
  )
}

function HighLowCell({ sector }) {
  return (
    <span className="whitespace-nowrap text-xs">
      <span className={sector.highs > 0 ? 'font-semibold text-bull' : 'font-medium text-muted'}>
        {fmtInt(sector.highs)}
      </span>
      <span className="ml-1 text-subtle">H</span>
      <span className="mx-1.5 text-subtle">/</span>
      <span className={sector.lows > 0 ? 'font-semibold text-bear' : 'font-medium text-muted'}>
        {fmtInt(sector.lows)}
      </span>
      <span className="ml-1 text-subtle">L</span>
    </span>
  )
}

function StockList({ sector, meta, multiColumn = false }) {
  const stocks = sector.stocks ?? []
  const baseDate = meta?.return3mBaseDate
  const asOf = meta?.asOf
  const rangeLabel =
    baseDate && asOf ? `${fmtDateShort(baseDate)} → ${fmtDate(asOf)}` : 'last 3 months'
  const returnTitle = `3-month price return: close on ${fmtDate(baseDate)} to close on ${fmtDate(asOf)} (split/bonus adjusted)`
  const up = stocks.filter((stock) => (stock.return3m ?? 0) > 0).length
  const down = stocks.filter((stock) => (stock.return3m ?? 0) < 0).length

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-card">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-line px-3 py-2.5 sm:px-3.5">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold text-fg">All {fmtInt(stocks.length)} stocks</h4>
          <p className="mt-0.5 text-[10.5px] leading-snug text-muted">
            Ranked by 3-month return · {rangeLabel}
          </p>
        </div>
        <span className="whitespace-nowrap text-[10.5px] font-medium text-muted">
          <span className="font-semibold text-bull">{fmtInt(up)}</span> up
          <span className="mx-1 text-subtle">·</span>
          <span className="font-semibold text-bear">{fmtInt(down)}</span> down
        </span>
      </div>

      {stocks.length === 0 ? (
        <p className="px-3.5 py-4 text-xs text-muted">No stocks found for this sector.</p>
      ) : (
        <ul className={`grid grid-cols-1 ${multiColumn ? 'lg:grid-cols-2' : ''}`}>
          {stocks.map((stock) => {
            const missing = stock.return3m === null || stock.return3m === undefined
            const returnStyle = tone(changeTone(stock.return3m))
            const dayClass =
              stock.changePct > 0 ? 'text-bull' : stock.changePct < 0 ? 'text-bear' : 'text-muted'
            return (
              <li
                key={stock.symbol}
                className="flex items-center justify-between gap-3 border-b border-line/60 px-3 py-2.5 last:border-b-0 sm:px-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-semibold leading-tight text-fg">
                    {stock.symbol}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] leading-tight text-muted">{stock.name}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={`inline-flex min-w-[74px] items-center justify-center rounded-md px-1.5 py-1 text-[11px] font-semibold leading-none tabular-nums ${returnStyle.bg} ${returnStyle.text}`}
                    title={
                      missing
                        ? 'Not enough history for a 3-month return'
                        : returnTitle
                    }
                  >
                    {missing ? '—' : fmtSigned(stock.return3m, 2, '%')}
                  </span>
                  <span
                    className="whitespace-nowrap text-[10px] leading-none text-muted"
                    title="Latest close and one-day change"
                  >
                    ₹{fmtNum(stock.close, 2)}{' '}
                    <span className={dayClass}>{fmtSigned(stock.changePct, 2, '%')}</span>
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/* --------------------------------- Section -------------------------------- */

export default function SectorMatrix({ sectors, meta }) {
  const [sortKey, setSortKey] = useState(DEFAULT_SORT_KEY)
  const [sortDir, setSortDir] = useState('desc')
  const [expanded, setExpanded] = useState(null)

  const sorted = useMemo(
    () => sortSectors(sectors, sortKey, sortDir),
    [sectors, sortKey, sortDir],
  )

  const activeColumn =
    COLUMNS.find((c) => c.key === sortKey) ?? COLUMNS.find((c) => c.key === DEFAULT_SORT_KEY)

  const handleSort = (column) => {
    if (column.key === sortKey) {
      setSortDir((dir) => (dir === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortKey(column.key)
      setSortDir(column.key === 'name' ? 'asc' : 'desc')
    }
  }

  const handleSortSelect = (key) => {
    setSortKey(key)
    setSortDir(key === 'name' ? 'asc' : 'desc')
  }

  const toggleDir = () => setSortDir((dir) => (dir === 'desc' ? 'asc' : 'desc'))
  const toggleRow = (key) => setExpanded((current) => (current === key ? null : key))

  if (!sectors || sectors.length === 0) {
    return null
  }

  const dirText = directionLabel(activeColumn, sortDir)

  return (
    <section className="mt-8 sm:mt-9" aria-labelledby="sector-title">
      <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--card-shadow)]">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-4 pb-4 pt-4 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
              Sector Participation
            </p>
            <h2 id="sector-title" className="mt-1 text-lg font-semibold tracking-tight">
              NSE Sector Strength Matrix
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
              Relative participation across the 11 core NSE sectoral indices. Ranked by 3-month
              return by default; select a sector to see all of its stocks, or use the column
              headings / Sort control to reorder.
            </p>
          </div>
          <div className="hidden items-center gap-2 text-[11px] font-medium text-muted lg:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-chip/60 px-2.5 py-1">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-bull" aria-hidden="true" />
              Advancing
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-chip/60 px-2.5 py-1">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-bear" aria-hidden="true" />
              Declining
            </span>
          </div>
        </div>

        {/* ------------------------- Mobile / tablet cards ------------------------ */}
        <div className="border-t border-line lg:hidden">
          <div className="flex flex-wrap items-center gap-2 px-4 py-3">
            <label
              htmlFor="sector-sort-mobile"
              className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted"
            >
              Sort by
            </label>
            <div className="relative min-w-[132px] flex-1">
              <select
                id="sector-sort-mobile"
                value={sortKey}
                onChange={(event) => handleSortSelect(event.target.value)}
                className="w-full appearance-none rounded-lg border border-line bg-chip/60 py-2 pl-3 pr-8 text-[13px] font-semibold text-fg"
              >
                {COLUMNS.map((column) => (
                  <option key={column.key} value={column.key}>
                    {column.sortLabel}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
            </div>
            <button
              type="button"
              onClick={toggleDir}
              aria-label={`Sorted ${sortDir === 'desc' ? 'descending' : 'ascending'}. Tap to reverse.`}
              className="inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-card px-2.5 py-2 text-xs font-semibold text-fg transition-colors hover:bg-chip"
            >
              {sortDir === 'desc' ? (
                <ArrowDown size={13} strokeWidth={2.6} aria-hidden="true" />
              ) : (
                <ArrowUp size={13} strokeWidth={2.6} aria-hidden="true" />
              )}
              {dirText}
            </button>
          </div>

          <div className="grid grid-cols-1 items-start gap-3 px-4 pb-4 sm:grid-cols-2">
            {sorted.map((sector) => {
              const isOpen = expanded === sector.key
              return (
                <article
                  key={sector.key}
                  className={`overflow-hidden rounded-xl border bg-card transition-colors ${
                    isOpen ? 'border-line-strong' : 'border-line'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`sector-card-${sector.key}`}
                    onClick={() => toggleRow(sector.key)}
                    className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-semibold leading-tight text-fg">
                        {sector.name}
                      </span>
                      <span className="mt-1 block text-[11px] leading-none text-muted">
                        {fmtInt(sector.count)} stocks
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <ChangePill sector={sector} />
                      <ChevronDown
                        size={16}
                        aria-hidden="true"
                        className={`text-muted transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-fg' : ''
                        }`}
                      />
                    </span>
                  </button>

                  <div className="px-4 pb-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-muted">3M return</span>
                      <ThreeMonthPill sector={sector} />
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-muted">Adv / Dec</span>
                      <AdvanceDeclineCell sector={sector} />
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <PctStat label="Above 50-DMA" value={sector.pct50} />
                      <PctStat label="Above 200-DMA" value={sector.pct200} />
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/70 pt-2.5">
                      <span className="text-[11px] font-medium text-muted">52W Highs / Lows</span>
                      <HighLowCell sector={sector} />
                    </div>
                  </div>

                  {isOpen && (
                    <div
                      id={`sector-card-${sector.key}`}
                      className="border-t border-line bg-chip/30 p-3"
                    >
                      <StockList sector={sector} meta={meta} />
                      <p className="mt-2.5 px-0.5 text-[11px] leading-relaxed text-muted">
                        {sector.indexClose !== null && sector.indexClose !== undefined
                          ? `Index close ${fmtNum(sector.indexClose, 2)} · `
                          : ''}
                        {`${fmtInt(sector.advances)} advancing · ${fmtInt(sector.declines)} declining · ${fmtInt(sector.unchanged)} unchanged · ${fmtInt(sector.configuredCount)} index constituents`}
                        {sector.changeSource === 'constituents'
                          ? ' · 1D change is an equal-weight average (index close unavailable)'
                          : ''}
                      </p>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </div>

        {/* ----------------------------- Desktop table --------------------------- */}
        <div className="hidden border-t border-line lg:block">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <caption className="sr-only">
              NSE sector strength matrix, ranked by three-month return by default: one-day index
              change, three-month return, advance/decline split, share of stocks above 50-DMA and
              200-DMA, and 52-week highs and lows for 11 sectoral indices.
            </caption>
            <thead>
              <tr className="bg-chip/40">
                {COLUMNS.map((column) => {
                  const active = column.key === sortKey
                  const ariaSort = active
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                  const cellPad =
                    column.key === 'name' ? 'pl-4 pr-2 xl:pl-6 xl:pr-3' : 'px-2 xl:px-3'
                  return (
                    <th
                      key={column.key}
                      scope="col"
                      aria-sort={ariaSort}
                      className={`whitespace-nowrap py-3 text-[10.5px] font-semibold uppercase tracking-[0.08em] ${cellPad} ${
                        column.align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(column)}
                        title={`Sort by ${column.srLabel}`}
                        className={`group inline-flex items-center gap-1 rounded-sm align-middle transition-colors ${
                          column.align === 'right' ? 'flex-row-reverse' : ''
                        } ${active ? 'text-fg' : 'text-muted hover:text-fg'}`}
                      >
                        <span>{column.label}</span>
                        {active ? (
                          sortDir === 'asc' ? (
                            <ChevronUp size={13} strokeWidth={2.6} aria-hidden="true" />
                          ) : (
                            <ChevronDown size={13} strokeWidth={2.6} aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown
                            size={12}
                            className="opacity-40 transition-opacity group-hover:opacity-80"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </th>
                  )
                })}
                <th scope="col" className="w-10 py-3 pl-1 pr-4 xl:w-11 xl:pr-6">
                  <span className="sr-only">Sector details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((sector) => {
                const isOpen = expanded === sector.key
                return (
                  <Fragment key={sector.key}>
                    <tr
                      onClick={() => toggleRow(sector.key)}
                      className={`cursor-pointer border-t border-line/80 transition-colors ${
                        isOpen ? 'bg-chip/50' : 'hover:bg-chip/35'
                      }`}
                    >
                      <th scope="row" className="py-3.5 pl-4 pr-2 text-left font-normal xl:pl-6 xl:pr-3">
                        <span className="text-[13.5px] font-semibold text-fg">{sector.name}</span>
                        <span className="ml-1.5 text-xs font-medium text-muted">
                          ({fmtInt(sector.count)})
                        </span>
                      </th>
                      <td className="px-2 py-3.5 text-right xl:px-3">
                        <ChangePill sector={sector} />
                      </td>
                      <td className="px-2 py-3.5 text-right xl:px-3">
                        <ThreeMonthPill sector={sector} />
                      </td>
                      <td className="px-2 py-3.5 xl:px-3">
                        <AdvanceDeclineCell sector={sector} />
                      </td>
                      <td className="px-2 py-3.5 xl:px-3">
                        <PctCell value={sector.pct50} />
                      </td>
                      <td className="px-2 py-3.5 xl:px-3">
                        <PctCell value={sector.pct200} />
                      </td>
                      <td className="px-2 py-3.5 text-right xl:px-3">
                        <HighLowCell sector={sector} />
                      </td>
                      <td className="py-3.5 pl-1 pr-4 text-right xl:pr-6">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={`sector-detail-${sector.key}`}
                          aria-label={`${isOpen ? 'Hide' : 'Show'} all stocks in ${sector.name}`}
                          onClick={(event) => {
                            event.stopPropagation()
                            toggleRow(sector.key)
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-chip hover:text-fg"
                        >
                          <ChevronDown
                            size={16}
                            className={`transition-transform duration-200 ${isOpen ? 'rotate-180 text-fg' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      </td>
                    </tr>

                    {isOpen && (
                      <tr id={`sector-detail-${sector.key}`} className="border-t border-line/80 bg-chip/25">
                        <td colSpan={8} className="px-4 pb-5 pt-4 xl:px-6">
                          <StockList sector={sector} meta={meta} multiColumn />
                          <p className="mt-3 text-[11px] leading-relaxed text-muted">
                            <span className="font-semibold text-fg">{sector.name}</span>
                            {sector.indexClose !== null && sector.indexClose !== undefined
                              ? ` · Index close ${fmtNum(sector.indexClose, 2)}`
                              : ''}
                            {` · ${fmtInt(sector.advances)} advancing, ${fmtInt(sector.declines)} declining, ${fmtInt(sector.unchanged)} unchanged`}
                            {sector.pct50 !== null ? ` · ${fmtPct(sector.pct50, 1)} above 50-DMA` : ''}
                            {sector.pct200 !== null ? ` · ${fmtPct(sector.pct200, 1)} above 200-DMA` : ''}
                            {` · 52-week highs/lows ${fmtInt(sector.highs)}/${fmtInt(sector.lows)}`}
                            {` · ${fmtInt(sector.configuredCount)} index constituents`}
                          </p>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-1.5 border-t border-line px-4 py-3 text-[11px] leading-relaxed text-muted sm:px-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4">
            <span>
              Sorted by <span className="font-semibold text-fg">{activeColumn.label}</span> ({dirText})
            </span>
            <span>
              H = 52-week high · L = 52-week low · ≈ equal-weight change when the index close was
              unavailable
            </span>
          </div>
          <span>
            Sector 3M return = official NSE sector index change from{' '}
            {fmtDate(meta?.return3mBaseDate)} to {fmtDate(meta?.asOf)} (≈ equal-weight average of
            member stocks when index closes were unavailable). Stock 3M returns in a sector panel
            use each stock’s adjusted close over the same window; — means under three months of
            history.
          </span>
        </div>
      </div>
    </section>
  )
}
