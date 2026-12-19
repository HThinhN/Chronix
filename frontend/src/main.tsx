import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { environment } from './api/environment'

document.title = environment === 'prod' ? 'Chronix' : 'Chronix [' + environment.toUpperCase() + ']'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
