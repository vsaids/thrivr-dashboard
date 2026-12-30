import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { UiStyleProvider } from './uiStyle'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UiStyleProvider>
      <App />
    </UiStyleProvider>
  </StrictMode>,
)
