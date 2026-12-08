// Dark (the default) or light, the projector fallback. The choice is a `data-theme`
// attribute on <html>, which index.css keys its light tokens on, and it's remembered in
// localStorage so a reload during a talk doesn't flip it back.
import { useSyncExternalStore } from 'react'

/** The color theme: dark by default, light for projectors in bright rooms. */
export type Theme = 'dark' | 'light'

const KEY = 'broncospur-theme'
const EVENT = 'broncospur-theme'

/** The remembered theme, or dark if there's none or storage is blocked. */
function stored(): Theme {
    try {
        return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'
    } catch {
        return 'dark'   // storage blocked: just use the default
    }
}

let current: Theme = stored()
document.documentElement.dataset.theme = current   // before the first render, so there's no flash

/** Switches the theme: sets `data-theme` on <html>, remembers it, and tells every `useTheme()`. */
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

/** The current theme; re-renders the caller when `setTheme` changes it. */
export const useTheme = (): Theme => useSyncExternalStore(subscribe, () => current, () => 'dark')
