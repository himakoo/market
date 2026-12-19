import { AlertTriangle, RefreshCw } from 'lucide-react'

export function LoadingState() {
  return (
    <div
      className="min-h-screen bg-canvas px-4 py-6 text-fg sm:px-6 lg:px-8"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="mx-auto max-w-[1400px] animate-pulse">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-chip" />
            <div className="h-4 w-24 rounded bg-chip" />
          </div>
          <div className="h-8 w-28 rounded-lg bg-chip" />
        </div>
        <div className="mt-10 h-3 w-40 rounded bg-chip" />
        <div className="mt-2 h-7 w-64 rounded bg-chip" />
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-2xl border border-line bg-card" />
          ))}
        </div>
        <div className="mt-9 h-3 w-48 rounded bg-chip" />
        <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-80 rounded-2xl border border-line bg-card" />
          <div className="h-80 rounded-2xl border border-line bg-card" />
        </div>
        <p className="mt-8 text-center text-xs text-muted">Loading market breadth data…</p>
      </div>
    </div>
  )
}

export function ErrorState({ message }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 text-fg">
      <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center shadow-[var(--card-shadow)]">
        <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-bear/10 text-bear">
          <AlertTriangle size={18} aria-hidden="true" />
        </span>
        <h1 className="mt-3 text-base font-semibold">Couldn’t load the breadth data</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          The dashboard file{' '}
          <code className="rounded bg-chip px-1 py-0.5 font-mono text-xs">data/data.json</code>{' '}
          could not be fetched{message ? ` (${message})` : ''}.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-fg px-3.5 py-2 text-sm font-semibold text-canvas transition-opacity hover:opacity-90"
        >
          <RefreshCw size={14} aria-hidden="true" />
          Retry
        </button>
      </div>
    </div>
  )
}
