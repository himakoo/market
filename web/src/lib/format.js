// Formatting helpers. All numbers use Indian digit grouping and are rendered
// inside elements that inherit font-variant-numeric: tabular-nums.

const intFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

function fixed(n, digits) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n)
}

export function fmtInt(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return intFmt.format(Math.round(n))
}

export function fmtNum(n, digits = 2) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return fixed(n, digits)
}

/** Signed number with an explicit + or − prefix, e.g. +128 or −14. */
export function fmtSigned(n, digits = 0, suffix = '') {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  const rounded = Number(n.toFixed(digits))
  if (rounded === 0) return `${fixed(0, digits)}${suffix}`
  const sign = rounded > 0 ? '+' : '−'
  return `${sign}${fixed(Math.abs(rounded), digits)}${suffix}`
}

/** Level percentage without a sign, e.g. 55.3%. */
export function fmtPct(n, digits = 1) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return `${fixed(n, digits)}%`
}

/** "2026-12-18" -> "18 Dec 2026" */
export function fmtDate(iso) {
  if (!iso) return '—'
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** "2026-12-18" -> "18 Dec" */
export function fmtDateShort(iso) {
  if (!iso) return ''
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

/** "2026-12-18" -> "Dec '25" (used on long-range chart axes) */
export function fmtMonthYear(iso) {
  if (!iso) return ''
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  const month = d.toLocaleDateString('en-IN', { month: 'short' })
  const year = String(d.getFullYear()).slice(-2)
  return `${month} '${year}`
}

/** ISO timestamp -> "19 Dec 2026, 3:04 pm IST" */
export function fmtDateTime(isoTs) {
  if (!isoTs) return '—'
  const d = new Date(isoTs)
  if (Number.isNaN(d.getTime())) return isoTs
  const text = d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
  return `${text} IST`
}

export function clampPct(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 0
  return Math.max(0, Math.min(100, value))
}

export function round1(n) {
  return Math.round(n * 10) / 10
}
