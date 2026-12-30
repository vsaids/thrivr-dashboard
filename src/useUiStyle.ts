import { createContext, useContext } from 'react'
import type { UiStyle } from './theme'

export const UiStyleContext = createContext<{ style: UiStyle; setStyle: (s: UiStyle) => void }>({ style: 'modern', setStyle: () => {} })

export const useUiStyle = () => useContext(UiStyleContext)
