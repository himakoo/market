// Semantic tone system shared by pills, badges and interpretation labels.
// Full class names are written out so Tailwind picks them up at build time.

export const TONE = {
  bullish: {
    text: 'text-bull',
    bg: 'bg-bull/10',
    border: 'border-bull/25',
    dot: 'bg-bull',
  },
  bearish: {
    text: 'text-bear',
    bg: 'bg-bear/10',
    border: 'border-bear/25',
    dot: 'bg-bear',
  },
  amber: {
    text: 'text-amber',
    bg: 'bg-amber/10',
    border: 'border-amber/25',
    dot: 'bg-amber',
  },
  neutral: {
    text: 'text-muted',
    bg: 'bg-chip',
    border: 'border-line',
    dot: 'bg-muted',
  },
}

export function tone(value) {
  return TONE[value] || TONE.neutral
}

/** Colour for a breadth reading: strong >= 60, mixed 40-60, weak < 40. */
export function levelTone(pct) {
  if (pct === null || pct === undefined) return 'neutral'
  if (pct >= 60) return 'bullish'
  if (pct >= 40) return 'amber'
  return 'bearish'
}

export function levelColorVar(pct) {
  if (pct === null || pct === undefined) return 'var(--subtle)'
  if (pct >= 60) return 'var(--bull)'
  if (pct >= 40) return 'var(--amber)'
  return 'var(--bear)'
}

export function levelBarClass(pct) {
  return { bullish: 'bg-bull', amber: 'bg-amber', bearish: 'bg-bear', neutral: 'bg-subtle' }[levelTone(pct)]
}

export function changeTone(value) {
  if (value === null || value === undefined || value === 0) return 'neutral'
  return value > 0 ? 'bullish' : 'bearish'
}
