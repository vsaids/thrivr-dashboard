import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#a92d59', dark: '#842044', light: '#f4dce5' },
    secondary: { main: '#62736d' },
    background: { default: '#f7f6f4', paper: '#ffffff' },
    text: { primary: '#292723', secondary: '#77736e' },
    success: { main: '#367b5e' },
    warning: { main: '#bd7b24' },
    error: { main: '#bd4d4d' },
    divider: '#ece9e5',
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h4: { fontWeight: 700, letterSpacing: '-0.04em' },
    h5: { fontWeight: 700, letterSpacing: '-0.03em' },
    h6: { fontWeight: 650, letterSpacing: '-0.02em' },
    button: { fontWeight: 600, textTransform: 'none' },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { borderRadius: 10, minHeight: 40 },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: { border: '1px solid #ece9e5', boxShadow: '0 3px 14px rgba(41, 39, 35, 0.045)' },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 10 },
      },
    },
  },
})
