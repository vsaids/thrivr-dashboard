import { createTheme } from '@mui/material/styles'

const BORDER = '#e2e8f0'

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#2563eb', dark: '#1d4ed8', light: '#eff6ff', contrastText: '#ffffff' },
    secondary: { main: '#0f172a' },
    background: { default: '#f8fafc', paper: '#ffffff' },
    text: { primary: '#0f172a', secondary: '#64748b' },
    success: { main: '#16a34a' },
    warning: { main: '#d97706' },
    error: { main: '#dc2626' },
    divider: BORDER,
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h4: { fontWeight: 700, letterSpacing: '-0.025em' },
    h5: { fontWeight: 700, letterSpacing: '-0.02em' },
    h6: { fontWeight: 650, letterSpacing: '-0.015em' },
    subtitle1: { fontWeight: 600 },
    overline: { fontWeight: 600, fontSize: 11 },
    button: { fontWeight: 600, textTransform: 'none' },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 8, minHeight: 38 } },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          border: `1px solid ${BORDER}`,
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
          transition: 'border-color 150ms ease, box-shadow 150ms ease',
          '&:hover': { borderColor: '#bfdbfe', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.08)' },
        },
      },
    },
    MuiPaper: { styleOverrides: { outlined: { borderColor: BORDER } } },
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 8 } } },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          '&.Mui-selected': { backgroundColor: '#eff6ff', color: '#1d4ed8', boxShadow: 'inset 3px 0 0 #2563eb' },
          '&.Mui-selected:hover': { backgroundColor: '#eff6ff' },
        },
      },
    },
  },
})
