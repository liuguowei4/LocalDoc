import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(<App />)

if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext &&
    ['http:', 'https:'].includes(location.protocol) && !('__TAURI_INTERNALS__' in window)) {
  window.addEventListener('load', () => {
    // A restricted browser may disallow caching. Local processing still works.
    void navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
