import { useCallback, useEffect, useMemo, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { getHealth } from '../services/api.js'
import { applyTheme, getInitialTheme } from '../utils/theme.js'

function Icon({ name, className = '' }) {
  const common = `inline-block ${className}`
  switch (name) {
    case 'spark':
      return (
        <svg viewBox="0 0 24 24" className={common} aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 2l1.4 6.1L20 10l-6.6 1.9L12 18l-1.4-6.1L4 10l6.6-1.9L12 2Z"
          />
        </svg>
      )
    case 'sun':
      return (
        <svg viewBox="0 0 24 24" className={common} aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm0 4a1 1 0 0 1-1-1v-1a1 1 0 1 1 2 0v1a1 1 0 0 1-1 1Zm0-18a1 1 0 0 1-1-1V2a1 1 0 1 1 2 0v1a1 1 0 0 1-1 1ZM4 13H3a1 1 0 1 1 0-2h1a1 1 0 1 1 0 2Zm18 0h-1a1 1 0 1 1 0-2h1a1 1 0 1 1 0 2ZM6.05 6.05a1 1 0 0 1 0-1.41l.7-.7a1 1 0 1 1 1.41 1.41l-.7.7a1 1 0 0 1-1.41 0Zm11.8 11.8a1 1 0 0 1 0-1.41l.7-.7a1 1 0 1 1 1.41 1.41l-.7.7a1 1 0 0 1-1.41 0ZM17.95 6.05a1 1 0 0 1-1.41 0l-.7-.7a1 1 0 0 1 1.41-1.41l.7.7a1 1 0 0 1 0 1.41ZM6.05 17.95a1 1 0 0 1-1.41 0l-.7-.7a1 1 0 0 1 1.41-1.41l.7.7a1 1 0 0 1 0 1.41Z"
          />
        </svg>
      )
    case 'moon':
      return (
        <svg viewBox="0 0 24 24" className={common} aria-hidden="true">
          <path
            fill="currentColor"
            d="M21 14.5A8.5 8.5 0 0 1 9.5 3a7 7 0 1 0 11.5 11.5Z"
          />
        </svg>
      )
    default:
      return null
  }
}

function ThemeToggle({ theme, setTheme }) {
  const isDark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-fg-2 hover:bg-surface-3"
      aria-label="Toggle theme"
    >
      <Icon name={isDark ? 'moon' : 'sun'} className="h-4 w-4" />
      <span className="hidden sm:inline">{isDark ? 'Dark' : 'Light'}</span>
    </button>
  )
}

function TopNav({ theme, setTheme }) {
  const linkBase =
    'rounded-xl px-3 py-2 text-sm font-medium transition-colors'
  const linkActive = 'bg-surface-3 text-fg-1'
  const linkIdle = 'text-fg-2 hover:bg-surface-2 hover:text-fg-1'

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface-1/80 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-accent text-white">
            <Icon name="spark" className="h-6 w-6" />
          </div>
          <div>
            <div className="text-sm font-semibold text-fg-1">Sentiview</div>
            <div className="text-xs text-fg-3">Transforming Tweets into Meaningful Insights</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <nav className="flex items-center gap-1">
            <NavLink
              to="/"
              className={({ isActive }) =>
                `${linkBase} ${isActive ? linkActive : linkIdle}`
              }
              end
            >
              Dashboard
            </NavLink>
            <NavLink
              to="/tweets"
              className={({ isActive }) =>
                `${linkBase} ${isActive ? linkActive : linkIdle}`
              }
            >
              Tweets
            </NavLink>
          </nav>
          <ThemeToggle theme={theme} setTheme={setTheme} />
        </div>
      </div>
    </header>
  )
}

export function AppShell({ children }) {
  const [theme, setTheme] = useState(() => 'light')
  const [demoMode, setDemoMode] = useState(false)

  const refreshHealth = useCallback(async () => {
    try {
      const h = await getHealth()
      setDemoMode(Boolean(h?.demo_mode))
    } catch {
      setDemoMode(false)
    }
  }, [])

  useEffect(() => {
    void refreshHealth()
  }, [refreshHealth])

  useEffect(() => {
    const onData = () => void refreshHealth()
    window.addEventListener('tsa:dataset-updated', onData)
    return () => window.removeEventListener('tsa:dataset-updated', onData)
  }, [refreshHealth])

  useEffect(() => {
    const t = getInitialTheme()
    setTheme(t)
    applyTheme(t)
  }, [])

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const year = useMemo(() => new Date().getFullYear(), [])

  return (
    <div className="min-h-screen bg-surface-1 text-fg-2">
      <TopNav theme={theme} setTheme={setTheme} />
      {demoMode ? (
        <div className="border-b border-accent/30 bg-accent/10">
          <div className="mx-auto max-w-6xl px-4 py-2 text-center text-xs text-fg-2">
            <span className="font-medium text-fg-1">Demo data</span> — Kaggle CSV not found; showing synthetic tweets.
            Place your file at{' '}
            <code className="rounded bg-surface-2 px-1 font-mono text-fg-1">
              backend/data/raw/data_science_tweets.csv
            </code>{' '}
            or set <code className="font-mono">DATA_PATH</code>, then restart with{' '}
            <code className="font-mono">FORCE_REBUILD=true</code>.
          </div>
        </div>
      ) : null}
      <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
      <footer className="border-t border-border bg-surface-1">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 text-xs text-fg-3">
          <span>© {year} Sentiview</span>
          <span className="hidden sm:inline">FastAPI • VADER • React • Tailwind</span>
        </div>
      </footer>
    </div>
  )
}
