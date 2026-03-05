// Design tokens for Varchiver
// E1-S1.3-T01: Typography, color, spacing, elevation, border radius, motion timing

// --- Color Primitives ---
const palette = {
  // Neutral scale (dark-first)
  gray: {
    50: '#fafafa',
    100: '#f0f0f4',
    200: '#e0e0e4',
    300: '#c0c0c8',
    400: '#9898a2',
    500: '#6b6b74',
    600: '#4a4a52',
    700: '#2e2e36',
    800: '#1e1e26',
    900: '#14141a',
    950: '#0f0f12',
    1000: '#0a0a0c',
  },
  // Accent (subtle blue-violet tint for cinematic feel)
  accent: {
    50: '#eef2ff',
    100: '#dde6ff',
    200: '#bfcfff',
    300: '#93acff',
    400: '#6b8aff',
    500: '#4f6ef5',
    600: '#3b54d9',
    700: '#2e42b0',
    800: '#243488',
    900: '#1c2a6e',
  },
  // Success
  green: {
    400: '#4ade80',
    500: '#22c55e',
    600: '#16a34a',
  },
  // Warning
  amber: {
    400: '#facc15',
    500: '#eab308',
    600: '#ca8a04',
  },
  // Error
  red: {
    400: '#f87171',
    500: '#ef4444',
    600: '#dc2626',
  },
} as const

// --- Semantic Color Tokens ---
export const colors = {
  dark: {
    bg: {
      app: palette.gray[1000],
      surface: palette.gray[950],
      elevated: palette.gray[900],
      overlay: 'rgba(0, 0, 0, 0.6)',
      hover: 'rgba(255, 255, 255, 0.04)',
      active: 'rgba(255, 255, 255, 0.06)',
    },
    border: {
      subtle: palette.gray[800],
      default: palette.gray[700],
      strong: palette.gray[600],
    },
    text: {
      primary: palette.gray[100],
      secondary: palette.gray[300],
      tertiary: palette.gray[500],
      disabled: palette.gray[600],
      inverse: palette.gray[950],
    },
    accent: {
      default: palette.accent[500],
      hover: palette.accent[400],
      text: palette.accent[300],
      subtle: 'rgba(79, 110, 245, 0.12)',
    },
    status: {
      success: palette.green[400],
      warning: palette.amber[400],
      error: palette.red[400],
    },
    panel: {
      bg: palette.gray[950],
      header: palette.gray[500],
      divider: palette.gray[800],
    },
  },
  light: {
    bg: {
      app: palette.gray[50],
      surface: '#ffffff',
      elevated: '#ffffff',
      overlay: 'rgba(0, 0, 0, 0.3)',
      hover: 'rgba(0, 0, 0, 0.04)',
      active: 'rgba(0, 0, 0, 0.06)',
    },
    border: {
      subtle: '#e5e5ea',
      default: '#d1d1d6',
      strong: '#aeaeb2',
    },
    text: {
      primary: '#1c1c1e',
      secondary: '#48484a',
      tertiary: '#8e8e93',
      disabled: '#c7c7cc',
      inverse: '#ffffff',
    },
    accent: {
      default: palette.accent[600],
      hover: palette.accent[700],
      text: palette.accent[700],
      subtle: 'rgba(59, 84, 217, 0.08)',
    },
    status: {
      success: palette.green[600],
      warning: palette.amber[600],
      error: palette.red[600],
    },
    panel: {
      bg: '#ffffff',
      header: '#8e8e93',
      divider: '#e5e5ea',
    },
  },
} as const

// --- Typography ---
export const typography = {
  fontFamily: {
    sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
    mono: "'SF Mono', 'Fira Code', 'Cascadia Code', 'Consolas', monospace",
  },
  fontSize: {
    xs: '11px',
    sm: '12px',
    base: '13px',
    md: '14px',
    lg: '16px',
    xl: '18px',
    '2xl': '22px',
    '3xl': '28px',
  },
  fontWeight: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.6,
  },
  letterSpacing: {
    tight: '-0.02em',
    normal: '0',
    wide: '0.02em',
    wider: '0.05em',
  },
} as const

// --- Spacing ---
export const spacing = {
  0: '0',
  0.5: '2px',
  1: '4px',
  1.5: '6px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px',
  6: '24px',
  8: '32px',
  10: '40px',
  12: '48px',
  16: '64px',
} as const

// --- Border Radius ---
export const radius = {
  none: '0',
  sm: '4px',
  md: '6px',
  lg: '8px',
  xl: '12px',
  '2xl': '16px',
  full: '9999px',
} as const

// --- Elevation (box-shadow) ---
export const elevation = {
  dark: {
    none: 'none',
    sm: '0 1px 2px rgba(0, 0, 0, 0.3)',
    md: '0 2px 8px rgba(0, 0, 0, 0.4)',
    lg: '0 4px 16px rgba(0, 0, 0, 0.5)',
    xl: '0 8px 32px rgba(0, 0, 0, 0.6)',
  },
  light: {
    none: 'none',
    sm: '0 1px 2px rgba(0, 0, 0, 0.08)',
    md: '0 2px 8px rgba(0, 0, 0, 0.12)',
    lg: '0 4px 16px rgba(0, 0, 0, 0.16)',
    xl: '0 8px 32px rgba(0, 0, 0, 0.2)',
  },
} as const

// --- Motion ---
export const motion = {
  duration: {
    instant: '50ms',
    fast: '100ms',
    normal: '200ms',
    slow: '300ms',
    slower: '400ms',
  },
  easing: {
    default: 'cubic-bezier(0.25, 0.1, 0.25, 1.0)',
    in: 'cubic-bezier(0.4, 0, 1, 1)',
    out: 'cubic-bezier(0, 0, 0.2, 1)',
    inOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  },
} as const

// --- Layout ---
export const layout = {
  titlebarHeight: '38px',
  panelMinWidth: {
    library: '200px',
    canvas: '400px',
    inspector: '220px',
  },
  panelDefaultWidth: {
    library: '260px',
    inspector: '280px',
  },
} as const

export type ThemeMode = 'dark' | 'light'
export type ThemeColors = (typeof colors)[ThemeMode]
export type ThemeElevation = (typeof elevation)[ThemeMode]
