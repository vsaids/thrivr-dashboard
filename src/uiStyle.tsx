import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { CssBaseline, ThemeProvider } from '@mui/material'
import { makeTheme, type UiStyle } from './theme'
import { UiStyleContext } from './useUiStyle'

const KEY = 'thrivr-ui-style'
const read = (): UiStyle => (localStorage.getItem(KEY) === 'enterprise' ? 'enterprise' : 'modern')

// The chosen look is a per-browser preference; plain CSS follows it through the data-style attribute on <html>
export function UiStyleProvider({ children }: { children: ReactNode }) {
  const [style, setStyleState] = useState<UiStyle>(read)
  useEffect(() => { document.documentElement.dataset.style = style }, [style])
  const theme = useMemo(() => makeTheme(style), [style])
  const setStyle = (s: UiStyle) => {
    localStorage.setItem(KEY, s)
    setStyleState(s)
  }
  return (
    <UiStyleContext.Provider value={{ style, setStyle }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </UiStyleContext.Provider>
  )
}
