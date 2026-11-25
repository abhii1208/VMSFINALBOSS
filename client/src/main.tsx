import { useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './original.css'
import { mountLegacyUi } from './legacy-ui'

function App() {
  useLayoutEffect(() => { mountLegacyUi() }, [])
  return <>
    <div id="app" className="app" />
    <div id="modal-root" />
    <div id="toast-root" aria-live="polite" aria-atomic="true" />
    <div id="tooltip-root" className="tooltip-popup" role="tooltip" hidden />
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
