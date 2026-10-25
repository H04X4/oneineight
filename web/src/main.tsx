// Официальный скрипт Telegram Mini Apps, собранный вместе с приложением
import '@twa-dev/sdk'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
