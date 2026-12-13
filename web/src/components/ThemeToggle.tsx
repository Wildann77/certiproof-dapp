import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type ThemeMode = 'dark' | 'light'

export const THEME_STORAGE_KEY = 'certiproof-theme'

export const THEME_BOOTSTRAP_SCRIPT = `(() => {
  try {
    const stored = window.localStorage.getItem('${THEME_STORAGE_KEY}');
    const theme = stored === 'light' || stored === 'dark' ? stored : 'dark';
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
  } catch {
    document.documentElement.classList.add('dark');
  }
})();`

export function readStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark'
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') {
      return stored
    }
  } catch {
    // Ignore storage access errors.
  }
  if (typeof document !== 'undefined') {
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  }
  return 'dark'
}

export function applyThemeMode(theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    const style = document.createElement('style')
    style.textContent =
      '*,*::before,*::after{-webkit-transition:none!important;transition:none!important}'
    document.head.appendChild(style)
    try {
      document.documentElement.classList.toggle('dark', theme === 'dark')
      document.documentElement.style.colorScheme = theme
      void document.documentElement.offsetHeight
    } finally {
      style.remove()
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage access errors.
    }
  }
}

export interface ThemeToggleProps {
  readonly className?: string
}

/** Accessible Dark/Light theme switcher defaulting to Deep Cryptographic Dark (#0e0d0c) with Warm Cream (#faf9f5) toggle. */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const [theme, setTheme] = useState<ThemeMode>('dark')

  useEffect(() => {
    const initial = readStoredTheme()
    setTheme(initial)
    applyThemeMode(initial)
  }, [])

  const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark'
  const label = theme === 'dark' ? 'Aktifkan Light Mode' : 'Aktifkan Dark Mode'

  const handleToggle = () => {
    setTheme(nextTheme)
    applyThemeMode(nextTheme)
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={handleToggle}
      aria-label={label}
      aria-pressed={theme === 'light'}
      title={label}
      data-testid="theme-toggle"
      data-theme={theme}
      className={cn('shrink-0', className)}
    >
      {theme === 'dark' ? (
        <Sun className="size-4 text-primary" aria-hidden="true" />
      ) : (
        <Moon className="size-4 text-ink" aria-hidden="true" />
      )}
    </Button>
  )
}
