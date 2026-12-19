import {
  Activity,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Minus,
  Trophy,
  TrendingUp,
} from 'lucide-react'
import {
  clampPct,
  fmtInt,
  fmtNum,
  fmtPct,
  fmtSigned,
  fmtDate,
  round1,
} from '../lib/format.js'
import { changeTone, levelColorVar, tone } from '../lib/tone.js'

/* -------------------------------------------------------------------------- */
/* Building blocks                                                             */
/* -------------------------------------------------------------------------- */

function KpiCard({ icon: Icon, title, children }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-line bg-card p-4 shadow-[var(--card-shadow)] sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <h3 className="pt-0.5 text-[11px] font-semibold uppercase leading-snug tracking-[0.12em] text-muted">
          {title}
        </h3>
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-chip text-muted"
          aria-hidden="true"
        >
          <Icon size={15} strokeWidth={2.2} />
        </span>
      </div>
      {children}
    </article>
  )
}

function DeltaBadge({ value }) {
  if (value === null || value === undefined) {
    return (
      <span className="inline-flex items-center rounded-full bg-chip px-2 py-1 text-[10.5px] font-semibold leading-none text-muted">
        no prior session
      </span>
    )
  }
  const rounded = Number(value.toFixed(1))
  const cls =
    rounded > 0
      ? 'bg-bull/10 text-bull'
      : rounded < 0
        ? 'bg-bear/10 text-bear'
        : 'bg-chip text-muted'
  const Icon = rounded > 0 ? ArrowUp : rounded < 0 ? ArrowDown : Minus
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10.5px] font-semibold leading-none ${cls}`}
      title="Change in percentage points versus the previous trading session"
    >
      <Icon size={11} strokeWidth={2.8} aria-hidden="true" />
      {fmtSigned(rounded, 1)} pp
      <span className="font-medium opacity-70">· vs prior</span>
    </span>
  )
}

/** Horizontal 0-100% bar with dashed-zone tick markers at 20% and 80%. */
function GaugeBar({ value }) {
  const width = clampPct(value)
  return (
    <div>
      <div className="relative h-2.5 rounded-full bg-chip">
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500"
          style={{ width: `${width}%`, backgroundColor: levelColorVar(value) }}
        />
        {[20, 80].map((marker) => (
          <span
            key={marker}
            className="absolute top-0 h-full w-[1.5px] -translate-x-1/2 bg-fg/30"
            style={{ left: `${marker}%` }}
            aria-hidden="true"
          />
        ))}
      </div>
      <div className="relative mt-1.5 h-4 text-[10px] font-medium leading-none text-subtle">
        <span className="absolute left-[20%] -translate-x-1/2 whitespace-nowrap">
          20 · Oversold
        </span>
        <span className="absolute left-[80%] -translate-x-1/2 whitespace-nowrap">
          80 · Overbought
        </span>
      </div>
    </div>
  )
}

/** Three-zone gauge (Weak &lt;40, Mixed 40-60, Broad &gt;60) with a marker. */
function ZoneBar({ value }) {
  const hasValue = value !== null && value !== undefined
  return (
    <div>
      <div className="relative h-2.5">
        <div className="absolute inset-0 flex overflow-hidden rounded-full">
          <div className="h-full w-[40%] bg-bear/25" />
          <div className="h-full w-[20%] bg-amber/30" />
          <div className="h-full w-[40%] bg-bull/25" />
        </div>
        {hasValue && (
          <span
            className="absolute top-1/2 h-3.5 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg shadow-[0_0_0_2px_var(--card)]"
            style={{ left: `${clampPct(value)}%` }}
            aria-hidden="true"
          />
        )}
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[10px] font-medium leading-none text-subtle">
        <span>Weak &lt;40</span>
        <span>Mixed 40–60</span>
        <span>Broad &gt;60</span>
      </div>
    </div>
  )
}

/** Tiny diverging bar chart of the last 10 sessions' net 52-week highs minus lows. */
function SparklineBars({ values }) {
  const list = values.length ? values : [0]
  const slot = 200 / list.length
  const barWidth = Math.max(6, slot * 0.56)
  const maxAbs = Math.max(1, ...list.map((v) => Math.abs(v)))
  const mid = 20
  const maxHeight = 16
  return (
    <svg
      viewBox="0 0 200 40"
      preserveAspectRatio="none"
      className="h-9 w-full"
      role="img"
      aria-label="Net 52-week highs minus lows over the last 10 trading sessions"
    >
      <line
        x1="0"
        x2="200"
        y1={mid}
        y2={mid}
        stroke="var(--line)"
        strokeWidth="1"
        strokeDasharray="2 3"
        vectorEffect="non-scaling-stroke"
      />
      {list.map((v, i) => {
        const height = v === 0 ? 1.2 : Math.max(1.8, (Math.abs(v) / maxAbs) * maxHeight)
        const x = i * slot + (slot - barWidth) / 2
        const y = v >= 0 ? mid - height : mid
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={barWidth}
            height={height}
            rx={1.4}
            fill={v > 0 ? 'var(--bull)' : v < 0 ? 'var(--bear)' : 'var(--subtle)'}
            fillOpacity={v === 0 ? 0.7 : 0.9}
          >
            <title>{`Net H−L: ${v >= 0 ? '+' : '−'}${Math.abs(v)}`}</title>
          </rect>
        )
      })}
    </svg>
  )
}

function BenchmarkChip({ label, data }) {
  if (!data || data.close === null || data.close === undefined) return null
  const chipTone = tone(changeTone(data.changePct))
  return (
    <div
      className="flex w-full flex-col gap-1 rounded-xl border border-line bg-card px-3 py-2 shadow-[var(--card-shadow)] sm:w-auto sm:flex-row sm:items-center sm:gap-2"
      title={data.date ? `Close on ${fmtDate(data.date)}` : undefined}
    >
      <span className="whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted">
        {label}
      </span>
      <span className="flex items-center justify-between gap-2 sm:justify-start">
        <span className="whitespace-nowrap text-[13px] font-semibold text-fg">
          {fmtNum(data.close, 2)}
        </span>
        <span
          className={`whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10.5px] font-bold leading-none ${chipTone.bg} ${chipTone.text}`}
        >
          {fmtSigned(data.changePct, 2, '%')}
        </span>
      </span>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* KPI grid                                                                    */
/* -------------------------------------------------------------------------- */

export default function KpiGrid({ universe, history, benchmark }) {
  const c = universe.current

  const total = Math.max(1, c.total || 0)
  const advWidth = (100 * c.adv) / total
  const unchWidth = (100 * c.unch) / total
  const decWidth = Math.max(0, 100 - advWidth - unchWidth)
  const unchPct = round1((100 * c.unch) / total)
  const netAdvTone =
    c.netAdvances > 0 ? 'text-bull' : c.netAdvances < 0 ? 'text-bear' : 'text-fg'
  const netHlTone = c.netHighLow > 0 ? 'text-bull' : c.netHighLow < 0 ? 'text-bear' : 'text-fg'
  const regimeTone = tone(c.regime200.tone)

  const sparkValues = history.slice(-10).map((row) => row.highs - row.lows)

  return (
    <section aria-labelledby="overview-title">
      {/* Overview header */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            Market Breadth · End-of-Day
          </p>
          <h1
            id="overview-title"
            className="mt-1 flex flex-wrap items-baseline gap-x-2.5 text-[22px] font-semibold tracking-tight text-fg sm:text-2xl"
          >
            {universe.label}
            <span className="text-sm font-medium text-muted">
              ({fmtInt(universe.count)} stocks)
            </span>
          </h1>
        </div>
        <div className="mt-4 flex w-full flex-wrap items-center gap-2 sm:w-auto xl:justify-end">
          <div className="min-w-0 flex-1 sm:flex-none">
            <BenchmarkChip label="NIFTY 50" data={benchmark?.nifty50} />
          </div>
          <div className="min-w-0 flex-1 sm:flex-none">
            <BenchmarkChip label="NIFTY 500" data={benchmark?.nifty500} />
          </div>
        </div>
      </div>

      {/* Four summary cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:mt-5 sm:gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* 1. Advances vs Declines */}
        <KpiCard icon={ArrowUpDown} title="Advances vs Declines">
          <div className="mt-4 flex items-end justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-[32px] font-semibold leading-none tracking-tight text-bull">
                {fmtInt(c.adv)}
              </span>
              <span className="text-[11px] font-medium text-muted">Adv</span>
            </div>
            <span className="pb-0.5 text-lg font-light leading-none text-subtle" aria-hidden="true">
              /
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] font-medium text-muted">Dec</span>
              <span className="font-mono text-[32px] font-semibold leading-none tracking-tight text-bear">
                {fmtInt(c.dec)}
              </span>
            </div>
          </div>

          <p className="mt-2.5 text-xs text-muted">
            <span className="font-semibold text-fg">{fmtInt(c.unch)}</span> unchanged
            <span className="mx-1.5 text-subtle">·</span>
            {fmtInt(c.total)} stocks traded
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span>
              A/D Ratio{' '}
              <strong className="ml-0.5 text-[13px] font-semibold text-fg">
                {c.advDecRatio === null || c.advDecRatio === undefined
                  ? '—'
                  : fmtNum(c.advDecRatio, 2)}
              </strong>
            </span>
            <span>
              Net Advances{' '}
              <strong className={`ml-0.5 text-[13px] font-semibold ${netAdvTone}`}>
                {fmtSigned(c.netAdvances, 0)}
              </strong>
            </span>
          </div>

          <div className="mt-auto pt-4">
            <div
              className="flex h-2.5 w-full overflow-hidden rounded-full bg-chip"
              role="img"
              aria-label={`Advances ${fmtPct(c.advPct, 1)}, unchanged ${fmtPct(unchPct, 1)}, declines ${fmtPct(c.decPct, 1)}`}
            >
              <div className="h-full bg-bull" style={{ width: `${advWidth}%` }} />
              <div className="h-full bg-line-strong" style={{ width: `${unchWidth}%` }} />
              <div className="h-full bg-bear" style={{ width: `${decWidth}%` }} />
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-medium">
              <span className="text-bull">{fmtPct(c.advPct, 1)} adv</span>
              <span className="text-muted">{fmtPct(unchPct, 1)} unch</span>
              <span className="text-bear">{fmtPct(c.decPct, 1)} dec</span>
            </div>
          </div>
        </KpiCard>

        {/* 2. 52-Week Highs vs Lows */}
        <KpiCard icon={Trophy} title="52-Week Highs vs Lows">
          <div className="mt-4 flex items-end justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-[32px] font-semibold leading-none tracking-tight text-bull">
                {fmtInt(c.highs)}
              </span>
              <span className="text-[11px] font-medium text-muted">Highs</span>
            </div>
            <span className="mb-1.5 h-7 w-px bg-line" aria-hidden="true" />
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] font-medium text-muted">Lows</span>
              <span className="font-mono text-[32px] font-semibold leading-none tracking-tight text-bear">
                {fmtInt(c.lows)}
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 text-xs">
            <span className="text-muted">Net High − Low</span>
            <span className={`font-mono text-[13px] font-semibold ${netHlTone}`}>
              {fmtSigned(c.netHighLow, 0)}
            </span>
          </div>

          <div className="mt-auto pt-3">
            <SparklineBars values={sparkValues} />
            <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.08em] text-subtle">
              Net H−L · last 10 sessions
            </p>
          </div>
        </KpiCard>

        {/* 3. % Above 50-DMA */}
        <KpiCard icon={Activity} title="Medium-Term Trend · Above 50-DMA">
          <div className="mt-4 flex flex-wrap items-end justify-between gap-x-2 gap-y-2">
            <span className="font-mono text-[32px] font-semibold leading-none tracking-tight text-fg">
              {fmtPct(c.pct50, 1)}
            </span>
            <DeltaBadge value={c.deltaPct50} />
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-muted">
            <span className="font-semibold text-fg">{fmtInt(c.above50Count)}</span> of{' '}
            <span className="font-semibold text-fg">{fmtInt(c.dma50Count)}</span> stocks above
            their 50-day average
          </p>

          <div className="mt-auto pt-5">
            <GaugeBar value={c.pct50} />
          </div>
        </KpiCard>

        {/* 4. % Above 200-DMA */}
        <KpiCard icon={TrendingUp} title="Long-Term Trend · Above 200-DMA">
          <div className="mt-4 flex flex-wrap items-end justify-between gap-x-2 gap-y-2">
            <span className="font-mono text-[32px] font-semibold leading-none tracking-tight text-fg">
              {fmtPct(c.pct200, 1)}
            </span>
            <DeltaBadge value={c.deltaPct200} />
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-muted">
            <span className="font-semibold text-fg">{fmtInt(c.above200Count)}</span> of{' '}
            <span className="font-semibold text-fg">{fmtInt(c.dma200Count)}</span> stocks above
            their 200-day average
          </p>

          <div className="mt-auto space-y-3 pt-4">
            <ZoneBar value={c.pct200} />
            <div
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 ${regimeTone.bg} ${regimeTone.border}`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${regimeTone.dot}`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p
                  className={`truncate text-xs font-semibold ${
                    c.regime200.tone === 'neutral' ? 'text-fg' : regimeTone.text
                  }`}
                >
                  {c.regime200.label}
                </p>
                <p className="text-[10.5px] leading-snug text-muted">
                  Regime thresholds: &gt;60 broad · 40–60 mixed · &lt;40 weak
                </p>
              </div>
            </div>
          </div>
        </KpiCard>
      </div>
    </section>
  )
}
