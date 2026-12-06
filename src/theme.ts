/**
 * Single source of truth for the yellow palette (JS side).
 * The CSS-side variables in style.css mirror these exact values.
 *
 * NOTE: Naive UI's themeOverrides MUST receive literal, parseable colors —
 * it derives hover/pressed shades at runtime (seemly/rgba) and throws on
 * "var(--...)" strings, which crashes the whole app at mount.
 */
export const palette = {
  accent: '#FFC81E',
  accentHover: '#FFD54A',
  accentActive: '#E6B000',
  accentText: '#1A1A1A',
  selectedBg: '#FFF8E0',
  selectedText: '#B38600',
  bg: '#FFFFFF',
  sidebarBg: '#F7F7F5',
  cardBg: '#FAFAFA',
  textPrimary: '#333333',
  textSecondary: '#999999',
  border: '#EEEEEE',
  white: '#FFFFFF',
  focusRing: 'rgba(255, 200, 30, 0.20)'
} as const

/** Dark-mode counterpart of `palette`; mirrors the `html.dark` CSS variables
 *  in style.css. The yellow accent stays the same — only the surfaces flip. */
export const darkPalette = {
  accent: '#FFC81E',
  accentHover: '#FFD54A',
  accentActive: '#E6B000',
  accentText: '#1A1A1A',
  selectedBg: '#3A3115',
  selectedText: '#FFD54A',
  bg: '#1E1E1E',
  sidebarBg: '#191919',
  cardBg: '#262626',
  textPrimary: '#EAEAEA',
  textSecondary: '#8C8C8C',
  border: '#333333',
  white: '#FFFFFF',
  focusRing: 'rgba(255, 200, 30, 0.28)'
} as const

/** 'os' follows the system preference; 'light' / 'dark' force the theme. */
export type ThemeMode = 'light' | 'dark' | 'os'
