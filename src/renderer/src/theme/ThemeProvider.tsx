// Theme context provider
// E1-S1.3-T02: Dark-default theme with light-theme parity

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'
import { colors, elevation, type ThemeMode, type ThemeColors, type ThemeElevation } from './tokens'

interface ThemeContextValue {
  mode: ThemeMode
  colors: ThemeColors
  elevation: ThemeElevation
  setMode: (mode: ThemeMode) => void
  toggleMode: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}

function applyThemeCssVars(mode: ThemeMode): void {
  const root = document.documentElement
  const c = colors[mode]
  const e = elevation[mode]

  // Background
  root.style.setProperty('--color-bg-app', c.bg.app)
  root.style.setProperty('--color-bg-surface', c.bg.surface)
  root.style.setProperty('--color-bg-elevated', c.bg.elevated)
  root.style.setProperty('--color-bg-overlay', c.bg.overlay)
  root.style.setProperty('--color-bg-hover', c.bg.hover)
  root.style.setProperty('--color-bg-active', c.bg.active)

  // Border
  root.style.setProperty('--color-border-subtle', c.border.subtle)
  root.style.setProperty('--color-border-default', c.border.default)
  root.style.setProperty('--color-border-strong', c.border.strong)

  // Text
  root.style.setProperty('--color-text-primary', c.text.primary)
  root.style.setProperty('--color-text-secondary', c.text.secondary)
  root.style.setProperty('--color-text-tertiary', c.text.tertiary)
  root.style.setProperty('--color-text-disabled', c.text.disabled)

  // Accent
  root.style.setProperty('--color-accent-default', c.accent.default)
  root.style.setProperty('--color-accent-hover', c.accent.hover)
  root.style.setProperty('--color-accent-text', c.accent.text)
  root.style.setProperty('--color-accent-subtle', c.accent.subtle)

  // Status
  root.style.setProperty('--color-status-success', c.status.success)
  root.style.setProperty('--color-status-warning', c.status.warning)
  root.style.setProperty('--color-status-error', c.status.error)

  // Panel
  root.style.setProperty('--color-panel-bg', c.panel.bg)
  root.style.setProperty('--color-panel-header', c.panel.header)
  root.style.setProperty('--color-panel-divider', c.panel.divider)

  // Elevation
  root.style.setProperty('--elevation-sm', e.sm)
  root.style.setProperty('--elevation-md', e.md)
  root.style.setProperty('--elevation-lg', e.lg)
  root.style.setProperty('--elevation-xl', e.xl)

  // Set data attribute for CSS selectors
  root.dataset.theme = mode
}

interface ThemeProviderProps {
  children: ReactNode
  defaultMode?: ThemeMode
}

export function ThemeProvider({ children, defaultMode = 'dark' }: ThemeProviderProps) {
  const [mode, setModeState] = useState<ThemeMode>(defaultMode)

  const setMode = useCallback((newMode: ThemeMode) => {
    setModeState(newMode)
    applyThemeCssVars(newMode)
  }, [])

  const toggleMode = useCallback(() => {
    setMode(mode === 'dark' ? 'light' : 'dark')
  }, [mode, setMode])

  useEffect(() => {
    applyThemeCssVars(mode)
  }, [])

  const value: ThemeContextValue = {
    mode,
    colors: colors[mode],
    elevation: elevation[mode],
    setMode,
    toggleMode,
  }

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
