import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// The stylesheets load in this order, which the cascade relies on: theme tokens and the
// page first, then each UI folder's sheet; tracing comes after canvas so a trace wins.
import './index.css'
import './ui/panels/panels.css'
import './ui/canvas/canvas.css'
import './ui/program/program.css'
import './ui/tracing/tracing.css'
import './ui/files/files.css'
import './ui/canvas/bodies/bodies.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>,
)
