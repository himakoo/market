import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  fmtDate,
  fmtDateShort,
  fmtInt,
  fmtMonthYear,
  fmtNum,
  fmtPct,
  fmtSigned,
} from '../lib/format.js'

const RANGES = [
  { key: '1M', label: '1M', days: 22, axis: 'day', title: 'Last 22 trading sessions (about 1 month)' },
  { key: '3M', label: '3M', days: 66, axis: 'day', title: 'Last 66 trading sessions (about 3 months)' },
  { key: '6M', label: '6M', days: 126, axis: 'month', title: 'Last 126 trading sessions (about 6 months)' },
  { key: '1Y', label: '1Y', days: 252, axis: 'month', title: 'Last 252 trading sessions (about 1 year)' },
]

function TimeframeSelector({ value, onChange }) {
  return (
    <div
      className="inline-flex items-center rounded-xl border border-line bg-card p-1 shadow-[var(--card-shadow)]"
      role="group"
      aria-label="Chart timeframe"
    >
      {RANGES.map((range) => {
        const selected = range.key === value
        return (
          <button
            key={range.key}
            type="button"
            aria-pressed={selected}
            title={range.title}
            onClick={() => onChange(range.key)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:py-1.5 ${
              selected ? 'bg-fg text-canvas shadow-sm' : 'text-muted hover:bg-chip hover:text-fg'
            }`}
          >
            {range.label}
          </button>
        )
      })}
    </div>
  )
}

function ChartEmpty({ text }) {
  return (
    <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-line bg-chip/30 px-6 text-center text-xs text-muted">
      {text}
    </div>
  )
}

/* ------------------------------- Tooltips -------------------------------- */

function TipRow({ color, label, value }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-1.5 text-muted">
        {color && (
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: color }}
            aria-hidden="true"
          />
        )}
        {label}
      </span>
      <span className="font-semibold text-fg">{value}</span>
    </div>
  )
}

function TipShell({ title, children }) {
  return (
    <div className="min-w-[196px] rounded-xl border border-line bg-card px-3 py-2.5 shadow-xl">
      <p className="text-[11px] font-semibold text-fg">{title}</p>
      <div className="mt-2 flex flex-col gap-1 text-[11.5px] leading-snug">{children}</div>
    </div>
  )
}

function BreadthTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null
  const row = payload[0].payload
  return (
    <TipShell title={fmtDate(row.date)}>
      <TipRow color="var(--bull)" label="Above 50-DMA" value={fmtPct(row.pct50, 1)} />
      <TipRow color="var(--chart-200)" label="Above 200-DMA" value={fmtPct(row.pct200, 1)} />
      <div className="mt-1 border-t border-line pt-1.5">
        <TipRow label="NIFTY 50" value={row.nifty != null ? fmtNum(row.nifty, 2) : '—'} />
      </div>
    </TipShell>
  )
}

function HighLowTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null
  const row = payload[0].payload
  const netTone = row.netHL > 0 ? 'text-bull' : row.netHL < 0 ? 'text-bear' : 'text-fg'
  return (
    <TipShell title={fmtDate(row.date)}>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted">Net 52W Highs − Lows</span>
        <span className={`font-semibold ${netTone}`}>{fmtSigned(row.netHL, 0)}</span>
      </div>
      <TipRow color="var(--bull)" label="52-week highs" value={fmtInt(row.highs)} />
      <TipRow color="var(--bear)" label="52-week lows" value={fmtInt(row.lows)} />
      <div className="mt-1 border-t border-line pt-1.5">
        <TipRow label="NIFTY 50" value={row.nifty != null ? fmtNum(row.nifty, 2) : '—'} />
      </div>
    </TipShell>
  )
}

function AdLineTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null
  const row = payload[0].payload
  const dayNet = row.adv - row.dec
  return (
    <TipShell title={fmtDate(row.date)}>
      <TipRow
        color="var(--chart-200)"
        label="Cumulative A/D line"
        value={fmtSigned(row.adLine, 0)}
      />
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted">Day net (adv − dec)</span>
        <span className={`font-semibold ${dayNet >= 0 ? 'text-bull' : 'text-bear'}`}>
          {fmtSigned(dayNet, 0)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-[10.5px] text-muted">
        <span>
          <span className="font-semibold text-bull">{fmtInt(row.adv)}</span> adv
        </span>
        <span>
          <span className="font-semibold text-bear">{fmtInt(row.dec)}</span> dec
        </span>
        <span>{fmtInt(row.unch)} unch</span>
      </div>
      <div className="mt-1 border-t border-line pt-1.5">
        <TipRow label="NIFTY 50" value={row.nifty != null ? fmtNum(row.nifty, 2) : '—'} />
      </div>
    </TipShell>
  )
}

/* ------------------------------ Main section ------------------------------ */

export default function BreadthHistory({ universe }) {
  const [rangeKey, setRangeKey] = useState('6M')
  const [chartMode, setChartMode] = useState('hl')

  const range = RANGES.find((r) => r.key === rangeKey) ?? RANGES[2]

  const rows = useMemo(() => {
    const windowRows = universe.history.slice(-range.days)
    let cumulative = 0
    return windowRows.map((row) => {
      cumulative += row.adv - row.dec
      return { ...row, netHL: row.highs - row.lows, adLine: cumulative }
    })
  }, [universe, range.days])

  const dateTick = range.axis === 'month' ? fmtMonthYear : fmtDateShort
  const hasMA = rows.some((r) => r.pct50 !== null || r.pct200 !== null)
  const latestDate = universe.history[universe.history.length - 1]?.date

  // Long ranges label the axis by month. Pick four evenly spaced sessions so
  // every tick lands in a different month and the labels never collide, even
  // on a 320 px phone screen.
  const monthTicks = useMemo(() => {
    if (range.axis !== 'month' || rows.length === 0) return null
    const count = 3
    const ticks = []
    for (let i = 0; i <= count; i += 1) {
      ticks.push(rows[Math.round((i * (rows.length - 1)) / count)].date)
    }
    return [...new Set(ticks)]
  }, [rows, range.axis])

  const hlPad = Math.max(1, Math.ceil(Math.max(...rows.map((r) => Math.abs(r.netHL)), 1) * 1.15))
  const adMin = Math.min(0, ...rows.map((r) => r.adLine))
  const adMax = Math.max(0, ...rows.map((r) => r.adLine))
  const adSpan = Math.max(1, adMax - adMin)
  // Round the A/D-line axis to readable steps (multiples of 1/10/100/…) while
  // keeping a little breathing room above and below the data.
  const adStep = Math.max(1, Math.pow(10, Math.floor(Math.log10(adSpan / 4))))
  const adDomain = [
    Math.floor((adMin - (adMin < 0 ? adStep * 0.5 : 0)) / adStep) * adStep,
    Math.ceil((adMax + (adMax > 0 ? adStep * 0.5 : 0)) / adStep) * adStep,
  ]

  const sharedXAxis = (
    <XAxis
      dataKey="date"
      tickFormatter={dateTick}
      tick={{ fill: 'var(--muted)', fontSize: 11 }}
      tickLine={false}
      axisLine={{ stroke: 'var(--line)' }}
      tickMargin={8}
      {...(monthTicks ? { ticks: monthTicks, interval: 0 } : { interval: 'preserveStartEnd' })}
      minTickGap={monthTicks ? 0 : 40}
    />
  )

  return (
    <section className="mt-7 sm:mt-9" aria-labelledby="history-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            Historical Breadth Analytics
          </p>
          <h2 id="history-title" className="mt-1 text-lg font-semibold tracking-tight sm:text-xl">
            Participation over time
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            {universe.label}
            <span className="mx-1.5 text-subtle">·</span>
            {rows.length} sessions
            {latestDate ? (
              <>
                <span className="mx-1.5 text-subtle">·</span>
                latest {fmtDate(latestDate)}
              </>
            ) : null}
          </p>
        </div>
        <TimeframeSelector value={rangeKey} onChange={setRangeKey} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        {/* Left: Moving average breadth history */}
        <article className="flex min-w-0 flex-col rounded-2xl border border-line bg-card p-4 shadow-[var(--card-shadow)] sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-fg">Moving Average Breadth</h3>
              <p className="mt-0.5 text-xs text-muted">
                Share of stocks trading above their 50-DMA and 200-DMA
              </p>
            </div>
            <div
              className="flex items-center gap-3 text-[11px] font-medium text-muted"
              aria-hidden="true"
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-[3px] w-4 rounded-full bg-bull" />
                50-DMA
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-[3px] w-4 rounded-full bg-chart200" />
                200-DMA
              </span>
            </div>
          </div>

          <div className="mt-3 h-[270px] w-full min-w-0 sm:h-[300px]">
            {hasMA ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rows} margin={{ top: 6, right: 24, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                  <ReferenceArea y1={80} y2={100} fill="var(--bull)" fillOpacity={0.06} />
                  <ReferenceArea y1={0} y2={20} fill="var(--bear)" fillOpacity={0.06} />
                  {sharedXAxis}
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 20, 40, 60, 80, 100]}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={4}
                    width={36}
                  />
                  <ReferenceLine
                    y={80}
                    stroke="var(--bull)"
                    strokeOpacity={0.6}
                    strokeDasharray="4 4"
                  />
                  <ReferenceLine
                    y={20}
                    stroke="var(--bear)"
                    strokeOpacity={0.6}
                    strokeDasharray="4 4"
                  />
                  <Tooltip
                    content={<BreadthTooltip />}
                    cursor={{ stroke: 'var(--line-strong)', strokeDasharray: '3 3' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="pct50"
                    name="Above 50-DMA"
                    stroke="var(--bull)"
                    strokeWidth={2.2}
                    dot={false}
                    activeDot={{ r: 3.5, strokeWidth: 0, fill: 'var(--bull)' }}
                    connectNulls
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="pct200"
                    name="Above 200-DMA"
                    stroke="var(--chart-200)"
                    strokeWidth={2.2}
                    dot={false}
                    activeDot={{ r: 3.5, strokeWidth: 0, fill: 'var(--chart-200)' }}
                    connectNulls
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmpty text="Not enough stored history yet to compute moving-average breadth." />
            )}
          </div>

          <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
            Dashed thresholds mark 20% (oversold) and 80% (overbought); shaded bands highlight
            those zones. Tap, drag or hover any point to see the NIFTY 50 level that day.
          </p>
        </article>

        {/* Right: Net 52W Highs-Lows or Cumulative A/D line */}
        <article className="flex min-w-0 flex-col rounded-2xl border border-line bg-card p-4 shadow-[var(--card-shadow)] sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-fg">
                {chartMode === 'hl'
                  ? 'Net 52-Week Highs − Lows'
                  : 'Cumulative Advance–Decline Line'}
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                {chartMode === 'hl'
                  ? 'Stocks hitting new 52-week highs minus those hitting new lows'
                  : 'Running total of daily net advances (advances − declines)'}
              </p>
            </div>
            <div
              className="inline-flex items-center rounded-lg border border-line bg-chip/60 p-0.5"
              role="group"
              aria-label="Chart mode"
            >
              <button
                type="button"
                aria-pressed={chartMode === 'hl'}
                title="Daily net 52-week highs minus lows"
                onClick={() => setChartMode('hl')}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  chartMode === 'hl'
                    ? 'bg-card text-fg shadow-sm ring-1 ring-line'
                    : 'text-muted hover:text-fg'
                }`}
              >
                Net 52W H−L
              </button>
              <button
                type="button"
                aria-pressed={chartMode === 'adline'}
                title="Cumulative advance–decline line"
                onClick={() => setChartMode('adline')}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  chartMode === 'adline'
                    ? 'bg-card text-fg shadow-sm ring-1 ring-line'
                    : 'text-muted hover:text-fg'
                }`}
              >
                A/D Line
              </button>
            </div>
          </div>

          <div className="mt-3 h-[270px] w-full min-w-0 sm:h-[300px]">
            {chartMode === 'hl' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows} margin={{ top: 6, right: 24, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                  {sharedXAxis}
                  <YAxis
                    domain={[-hlPad, hlPad]}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={4}
                    width={48}
                  />
                  <ReferenceLine y={0} stroke="var(--line-strong)" />
                  <Tooltip
                    content={<HighLowTooltip />}
                    cursor={{ fill: 'var(--chip)', fillOpacity: 0.65 }}
                  />
                  <Bar dataKey="netHL" isAnimationActive={false} radius={[2, 2, 2, 2]} maxBarSize={18}>
                    {rows.map((row) => (
                      <Cell
                        key={row.date}
                        fill={
                          row.netHL > 0
                            ? 'var(--bull)'
                            : row.netHL < 0
                              ? 'var(--bear)'
                              : 'var(--subtle)'
                        }
                        fillOpacity={row.netHL === 0 ? 0.7 : 0.88}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={rows} margin={{ top: 6, right: 24, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="adLineFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-200)" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="var(--chart-200)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                  {sharedXAxis}
                  <YAxis
                    domain={adDomain}
                    tickFormatter={(value) => fmtInt(value)}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={4}
                    width={54}
                  />
                  <ReferenceLine y={0} stroke="var(--line-strong)" strokeDasharray="3 3" />
                  <Tooltip
                    content={<AdLineTooltip />}
                    cursor={{ stroke: 'var(--line-strong)', strokeDasharray: '3 3' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="adLine"
                    stroke="var(--chart-200)"
                    strokeWidth={2.2}
                    fill="url(#adLineFill)"
                    dot={false}
                    activeDot={{
                      r: 3.5,
                      strokeWidth: 2,
                      stroke: 'var(--card)',
                      fill: 'var(--chart-200)',
                    }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
            {chartMode === 'hl'
              ? 'Green bars: more stocks made new 52-week highs than lows. Red bars: more made new lows than highs.'
              : 'A rising line means net advances are accumulating (broad participation); a falling line means selling pressure is broadening. Cumulative total starts at zero for the selected window.'}
          </p>
        </article>
      </div>
    </section>
  )
}
