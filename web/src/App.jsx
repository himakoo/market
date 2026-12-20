import { useCallback, useEffect, useState } from 'react'
import TopNav from './components/TopNav.jsx'
import KpiGrid from './components/KpiGrid.jsx'
import BreadthHistory from './components/BreadthHistory.jsx'
import SectorMatrix from './components/SectorMatrix.jsx'
import Education from './components/Education.jsx'
import Footer from './components/Footer.jsx'
import { ErrorState, LoadingState } from './components/States.jsx'

// data.json is published next to index.html by the Python ETL and copied into
// the build by Vite (web/public/data -> dist/data). The relative path works at
// any sub-path, including https://<user>.github.io/market/.
const DATA_URL = `${import.meta.env.BASE_URL}data/data.json`
const THEME_KEY = 'market-theme'

function readInitialTheme() {
  try {
    return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [universeKey, setUniverseKey] = useState('nifty500')
  const [theme, setTheme] = useState(readInitialTheme)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
    try {
      window.localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* private mode: theme simply won't be remembered */
    }
  }, [theme])

  useEffect(() => {
    let cancelled = false
    setError(null)
    fetch(DATA_URL, { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json()
      })
      .then((json) => {
        if (cancelled) return
        if (!json || !json.universes || !json.meta) {
          throw new Error('unexpected data format')
        }
        setData(json)
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || String(err))
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }, [])

  if (error) {
    return <ErrorState message={error} />
  }
  if (!data) {
    return <LoadingState />
  }

  const activeKey = data.universes[universeKey] ? universeKey : 'nifty500'
  const active = data.universes[activeKey]

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-fg focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-canvas"
      >
        Skip to content
      </a>

      <TopNav
        data={data}
        universeKey={activeKey}
        onUniverseChange={setUniverseKey}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main
        id="main"
        className="mx-auto w-full max-w-[1400px] px-4 pb-[max(3rem,env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-6 lg:px-8"
      >
        <KpiGrid
          universe={active}
          history={active.history}
          benchmark={data.benchmark}
        />

        <BreadthHistory key={activeKey} universe={active} />

        <SectorMatrix sectors={data.sectors} meta={data.meta} />

        <Education meta={data.meta} />
      </main>

      <Footer meta={data.meta} />
    </div>
  )
}
