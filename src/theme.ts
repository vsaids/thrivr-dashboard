import { createTheme } from '@mui/material/styles'

export type UiStyle = 'modern' | 'enterprise'

const BORDER = '#e2e8f0'

// Dashboard-First Modern is the default; Clean Enterprise is the flatter, denser alternative
export function makeTheme(style: UiStyle) {
  const modern = style === 'modern'
  return createTheme({
    palette: {
      mode: 'light',
      primary: { main: '#2563eb', dark: '#1d4ed8', light: '#eff6ff', contrastText: '#ffffff' },
      secondary: { main: '#0f172a' },
      background: { default: modern ? '#f4f7fb' : '#f8fafc', paper: '#ffffff' },
      text: { primary: '#0f172a', secondary: '#64748b' },
      success: { main: '#16a34a' },
      warning: { main: '#d97706' },
      error: { main: '#dc2626' },
      divider: BORDER,
    },
    shape: { borderRadius: modern ? 14 : 6 },
    typography: {
      fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      h4: { fontWeight: modern ? 750 : 700, letterSpacing: '-0.025em' },
      h5: { fontWeight: 700, letterSpacing: '-0.02em' },
      h6: { fontWeight: 650, letterSpacing: '-0.015em' },
      subtitle1: { fontWeight: 600 },
      overline: { fontWeight: 600, fontSize: 11 },
      button: { fontWeight: 600, textTransform: 'none' },
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { borderRadius: modern ? 999 : 6, minHeight: 38, paddingInline: modern ? 18 : 14 } },
      },
      MuiCard: {
        styleOverrides: {
          root: modern
            ? {
              border: 0,
              borderRadius: 16,
              boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
              transition: 'transform 150ms ease, box-shadow 150ms ease',
              '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 12px 28px rgba(37, 99, 235, 0.12)' },
            }
            : {
              border: `1px solid ${BORDER}`,
              borderRadius: 6,
              boxShadow: 'none',
              '&:hover': { borderColor: '#93c5fd' },
            },
        },
      },
      MuiPaper: { styleOverrides: { outlined: { borderColor: BORDER } } },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: modern ? 10 : 6 } } },
      MuiListItemButton: {
        styleOverrides: {
          root: modern
            ? {
              borderRadius: 12,
              '&.Mui-selected': { backgroundColor: '#2563eb', color: '#ffffff', boxShadow: '0 6px 14px rgba(37, 99, 235, 0.25)' },
              '&.Mui-selected:hover': { backgroundColor: '#1d4ed8' },
            }
            : {
              borderRadius: 6,
              '&.Mui-selected': { backgroundColor: '#eff6ff', color: '#1d4ed8', boxShadow: 'inset 3px 0 0 #2563eb' },
              '&.Mui-selected:hover': { backgroundColor: '#eff6ff' },
            },
        },
      },
    },
  })
}
