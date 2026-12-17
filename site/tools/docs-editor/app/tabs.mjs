// The tab strip above the editor: one tab per open page, with its mark (● unsaved, ▲ changed
// on disk) and a close button. Clicking a tab calls onOpen(path); closing one (×, or a middle
// click) calls onClose(path).
import { el } from './toolbar.mjs'
import { SCRATCH } from './pages.mjs'

/**
 * @param {HTMLElement} container
 * @param {{ pages: ReturnType<import('./pages.mjs').openPages>, onOpen(path: string): void, onClose(path: string): void }} options
 */
export function tabStrip(container, { pages, onOpen, onClose }) {
    container.addEventListener('click', (e) => {
        const tab = e.target.closest('.tab')
        if (!tab) return
        e.target.closest('.close') ? onClose(tab.dataset.path) : onOpen(tab.dataset.path)
    })
    container.addEventListener('auxclick', (e) => {
        const tab = e.target.closest('.tab')
        if (tab && e.button === 1) onClose(tab.dataset.path)
    })
    return {
        render() {
            container.replaceChildren(...pages.tabs.map((path) => {
                const p = pages.get(path)
                const mark = p?.disk !== undefined ? '▲' : pages.isUnsaved(path) ? '●' : ''
                const tab = el('div', { className: `tab${path === pages.active ? ' active' : ''}`, title: path, role: 'tab' },
                    el('span', { className: 'name', textContent: path === SCRATCH ? 'Scratch' : path.split('/').pop() }),
                    el('span', { className: 'mark', textContent: mark }),
                    el('button', { type: 'button', className: 'close', title: 'Close (unsaved changes are kept)', textContent: '×' }))
                tab.dataset.path = path
                tab.setAttribute('aria-selected', String(path === pages.active))
                return tab
            }))
            container.querySelector('.tab.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        },
    }
}
