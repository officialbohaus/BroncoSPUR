// Dark (the default) or light, the projector fallback. The choice is a `data-theme`
// attribute on <html>, which index.css keys its light tokens on, and it's remembered in
// localStorage so a reload during a talk doesn't flip it back.
import { useSyncExternalStore } from 'react'

export type Theme = 'dark' | 'light'

const KEY = 'broncospur-theme'
const EVENT = 'broncospur-theme'

function stored(): Theme {
    try {
        return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'
    } catch {
        return 'dark'   // storage blocked: just use the default
    }
}

let current: Theme = stored()
document.documentElement.dataset.theme = current   // before the first render, so there's no flash

export function setTheme(theme: Theme) {
    current = theme
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem(KEY, theme) } catch { /* not remembered, still applied */ }
    window.dispatchEvent(new Event(EVENT))
}

const subscribe = (f: () => void) => {
    window.addEventListener(EVENT, f)
    return () => window.removeEventListener(EVENT, f)
}

export const useTheme = (): Theme => useSyncExternalStore(subscribe, () => current, () => 'dark')
