// A right-click menu at the pointer: items of { label, run }, or '-' for a separator.
// One menu at a time; a click elsewhere, Escape or a scroll closes it.
import { el } from './toolbar.mjs'

let current = null
const close = () => { current?.remove(); current = null }
addEventListener('click', close)
addEventListener('blur', close)
addEventListener('keydown', (e) => { if (e.key === 'Escape') close() })

/** @param {MouseEvent} e @param {({ label: string, run(): void } | '-')[]} items */
export function showMenu(e, items) {
    close()
    current = el('div', { className: 'context-menu', role: 'menu' }, ...items.map((item) => {
        if (item === '-') return el('hr')
        const b = el('button', { type: 'button', role: 'menuitem', textContent: item.label })
        b.addEventListener('click', () => { close(); item.run() })
        return b
    }))
    document.body.append(current)
    // Kept inside the window.
    const { width, height } = current.getBoundingClientRect()
    current.style.left = `${Math.min(e.clientX, innerWidth - width - 4)}px`
    current.style.top = `${Math.min(e.clientY, innerHeight - height - 4)}px`
    current.querySelector('button')?.focus()
}
