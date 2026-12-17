// The explorer: the docs folders and pages as a tree, with Scratch pinned at the top. Folders
// open and close (remembered); each page shows marks: ● unsaved, ▲ changed on disk, ⚠ links
// to pages that don't exist (hover lists them). Clicking a page calls onOpen(path); clicking
// its ⚠ calls onOpen(path, line) with the first broken link's line; right-clicking calls
// onMenu(event, entry), entry being { kind: 'page' | 'folder' | 'root' | 'scratch', path }.
import { el } from './dom.mjs'
import { SCRATCH } from './pages.mjs'

const OPEN_KEY = 'docs-editor:open-folders'

/**
 * @param {HTMLElement} container
 * @param {{ pages: ReturnType<import('./pages.mjs').openPages>, onOpen(path: string): void, onMenu(e: MouseEvent, entry: { kind: string, path: string }): void }} options
 */
export function explorer(container, { pages, onOpen, onMenu }) {
    const openFolders = new Set(JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]'))
    let tree = { folders: [], pages: [], broken: {} }
    /** @type {Map<string, HTMLElement>} path → its row */
    const rows = new Map()

    const name = (path) => path.split('/').pop()
    const parentOf = (path) => path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''

    const row = (kind, path, label, depth) => {
        const r = el('div', { className: `row ${kind}`, tabIndex: 0, title: path },
            el('span', { className: 'twisty' }), el('span', { className: 'name', textContent: label }), el('span', { className: 'warn' }), el('span', { className: 'mark' }))
        // 8px clears the twisty from the edge; each level indents 14px, about one twisty's width.
        r.style.paddingLeft = `${8 + depth * 14}px`
        r.dataset.kind = kind
        r.dataset.path = path
        rows.set(path, r)
        return r
    }

    function render() {
        rows.clear()
        const list = el('div', { className: 'tree' })
        list.append(row('scratch', SCRATCH, 'Scratch', 0))
        // Folders first, then pages, each sorted by name, under their parent.
        const children = (parent) => [
            ...tree.folders.filter((f) => parentOf(f) === parent).map((f) => ({ kind: 'folder', path: f })),
            ...tree.pages.filter((p) => parentOf(p) === parent).map((p) => ({ kind: 'page', path: p })),
        ]
        const add = (parent, depth) => {
            for (const c of children(parent)) {
                const r = row(c.kind, c.path, name(c.path), depth)
                list.append(r)
                if (c.kind === 'folder') {
                    r.classList.toggle('open', openFolders.has(c.path))
                    if (openFolders.has(c.path)) add(c.path, depth + 1)
                }
            }
        }
        add('', 0)
        container.replaceChildren(list)
        marks()
    }

    /** Updates the marks and the active row, after the open pages change. */
    function marks() {
        for (const [path, r] of rows) {
            if (r.dataset.kind === 'folder') continue
            const mark = pages.mark(path)
            r.querySelector('.mark').textContent = mark
            r.querySelector('.mark').title = mark === '▲' ? 'Changed on disk while you had unsaved changes' : mark ? 'Unsaved changes' : ''
            r.classList.toggle('active', path === pages.active)
            const broken = tree.broken?.[path] ?? []
            const warn = r.querySelector('.warn')
            warn.textContent = broken.length ? '⚠' : ''
            warn.title = broken.length ? `Links to pages that don't exist:\n${broken.map((b) => `line ${b.line}: ${b.target}`).join('\n')}\nClick to go to the first.` : ''
        }
    }

    container.addEventListener('click', (e) => {
        const r = e.target.closest('.row')
        if (!r) return
        if (r.dataset.kind === 'folder') {
            const path = r.dataset.path
            openFolders.has(path) ? openFolders.delete(path) : openFolders.add(path)
            localStorage.setItem(OPEN_KEY, JSON.stringify([...openFolders]))
            render()
        } else if (e.target.closest('.warn') && tree.broken?.[r.dataset.path]) {
            onOpen(r.dataset.path, tree.broken[r.dataset.path][0].line)
        } else onOpen(r.dataset.path)
    })
    container.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.closest('.row')) e.target.click()
    })
    container.addEventListener('contextmenu', (e) => {
        e.preventDefault()
        const r = e.target.closest('.row')
        onMenu(e, r ? { kind: r.dataset.kind, path: r.dataset.path } : { kind: 'root', path: '' })
    })

    return {
        /** Shows a new tree from the server. */
        set(next) { tree = next; render() },
        get tree() { return tree },
        marks,
        /** Opens the folders above a path, so its row shows. */
        reveal(path) {
            let changed = false
            for (let p = parentOf(path); p; p = parentOf(p)) if (!openFolders.has(p)) { openFolders.add(p); changed = true }
            if (changed) { localStorage.setItem(OPEN_KEY, JSON.stringify([...openFolders])); render() }
        },
    }
}
