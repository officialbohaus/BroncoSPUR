// The editor page's script: wires the open pages (pages.mjs), the explorer, the text editor,
// the toolbar, the preview and the dev server's live notices together.
import { editorApi } from './api.mjs'
import { openPages, SCRATCH } from './pages.mjs'
import { smartInsert } from './insert.mjs'
import { buildToolbar } from './toolbar.mjs'
import { textBox } from './text-box.mjs'
import { explorer } from './explorer.mjs'
import { showMenu } from './menu.mjs'
import { tabStrip } from './tabs.mjs'
import { moved } from '../shared/links.mjs'
import { slugOf } from '../../../src/slug.mjs'

const $ = (id) => document.getElementById(id)
const status = $('status'), preview = $('preview'), banner = $('banner'), main = document.querySelector('main')
const api = editorApi()
const pages = openPages({ api, storage: localStorage })
const editor = textBox($('text'), { hint: 'Write Markdown here, or pick a feature from the toolbar.' })

const say = (msg, error = false) => { status.textContent = msg; status.classList.toggle('error', error) }
const report = (err) => say(String(err?.message ?? err), true)

// The scratch page's draft is .mdx unless switched; the other pages keep their own format.
let scratchFormat = localStorage.getItem('docs-editor:scratch-format') ?? '.mdx'
const draftPath = (path) => path === SCRATCH ? `Scratch${scratchFormat}` : path

// The draft is written a moment after typing stops, so each keystroke doesn't rebuild the page.
let timer = 0
const schedule = () => { clearTimeout(timer); timer = setTimeout(render, 400) }
async function render() {
    try {
        const { url } = await api.draft(draftPath(pages.active), editor.text)
        // A new page needs the frame pointed at it; an edit to the same page reloads through Astro's HMR.
        if (new URL(preview.src || 'about:blank', location.href).pathname !== url) { scroll = 0; preview.src = url }
    } catch (err) { report(err) }
}

// Keep the preview's scroll position when Astro reloads it after an edit.
let scroll = 0
preview.addEventListener('load', () => {
    const win = preview.contentWindow
    win.scrollTo(0, scroll)
    win.addEventListener('scroll', () => { scroll = win.scrollY })
})

const files = explorer($('explorer'), { pages, onOpen: (path, line) => open(path, line), onMenu: menuFor })
const tabs = tabStrip($('tabs'), { pages, onOpen: (path) => open(path), onClose: closeTab })

/** Shows the active page: its text, the Save buttons, the banner, the format switch, the marks. */
function show() {
    const p = pages.get(pages.active)
    if (editor.text !== p.text) editor.set(p.text)
    $('save').disabled = p.path === SCRATCH || !pages.isUnsaved(p.path)
    $('save-all').disabled = pages.unsavedPaths().length === 0
    $('format').hidden = p.path !== SCRATCH
    $('format').value = scratchFormat
    banner.hidden = p.disk === undefined
    files.marks()
    tabs.render()
    schedule()
}

async function open(path, line) {
    try {
        await pages.open(path)
    } catch (err) {
        // A page that's gone (deleted while the editor was closed) loses its tab.
        if (err?.status === 404) pages.forget(path)
        report(err)
        if (pages.active === path) return
        return open(pages.active)
    }
    files.reveal(path)
    show()
    line ? editor.goTo(line) : editor.focus()
}

function closeTab(path) {
    pages.close(path)
    if (pages.isUnsaved(path)) say(`Closed ${path}; its unsaved changes are kept.`)
    open(pages.active)
}

async function refreshTree() {
    try { files.set(await api.tree()) } catch (err) { report(err) }
}
// The tree (and its ⚠ marks) is read again a moment after the last of a burst of changes:
// 150 ms gathers the watcher's notices for one save or rename into one read.
let treeTimer = 0
const refreshTreeSoon = () => { clearTimeout(treeTimer); treeTimer = setTimeout(refreshTree, 150) }

async function save(path = pages.active) {
    try {
        let result = await pages.save(path)
        if (result === 'conflict' && confirm(`${path} changed on disk since you loaded it. Overwrite it with your text?`)) {
            result = await pages.save(path, { force: true })
        }
        if (result === 'gone' && confirm(`${path} was deleted on disk. Create it again with your text?`)) {
            await pages.recreate(path)
            result = 'saved'
        }
        if (result === 'conflict') say(`${path} changed on disk: choose Load theirs or Keep mine.`, true)
        else if (result === 'gone') say(`${path} was deleted on disk; your text is kept here.`, true)
        else if (result === 'saved') { say(`Saved ${path}`); refreshTreeSoon() }
    } catch (err) { report(err) }
    show()
}

async function saveAll() {
    try {
        const { saved, skipped, failed } = await pages.saveAll()
        const parts = [`Saved ${saved.length} page(s).`]
        if (skipped.length) parts.push(`Skipped ${skipped.join(', ')}: changed on disk.`)
        if (failed.length) parts.push(`Not saved: ${failed.map((f) => `${f.path} (${f.error})`).join('; ')}.`)
        say(parts.join(' '), skipped.length + failed.length > 0)
        if (saved.length) refreshTreeSoon()
    } catch (err) { report(err) }
    show()
}

// New page: the dialog asks for a title and format; the file is named after the title.
function newPage(folder) {
    const dialog = $('new-page'), title = $('new-page-title'), error = $('new-page-error'), fromScratch = $('new-page-scratch')
    $('new-page-folder').textContent = folder || 'the docs folder'
    title.value = ''
    error.textContent = ''
    fromScratch.checked = pages.active === SCRATCH && pages.get(SCRATCH).text.trim() !== ''
    fromScratch.disabled = pages.get(SCRATCH).text.trim() === ''
    dialog.showModal()
    dialog.querySelector('form').onsubmit = async (e) => {
        e.preventDefault()
        const name = title.value.trim()
        if (!name) { error.textContent = 'Give the page a title.'; return }
        if (/[/\\]/.test(name)) { error.textContent = 'A title can\'t contain / or \\.'; return }
        const path = `${folder ? `${folder}/` : ''}${name}${$('new-page-format').value}`
        try {
            await pages.create(path, name, { fromScratch: fromScratch.checked })
            dialog.close()
            await refreshTree()
            files.reveal(path)
            show()
            say(`Created ${path}`)
        } catch (err) { error.textContent = err.message }
    }
    $('new-page-cancel').onclick = () => dialog.close()
    title.oninput = () => { error.textContent = '' }
}

async function newFolder(parent) {
    const name = prompt(`New folder in ${parent || 'the docs folder'}:`)?.trim()
    if (!name) return
    const path = parent ? `${parent}/${name}` : name
    try {
        await api.mkdir(path)
        await refreshTree()
        say(parent ? `Created ${path}` : `Created ${path}, with a sidebar group in site/src/sidebar.json`)
    } catch (err) { report(err) }
}

async function deleteEntry(kind, path) {
    if (kind === 'page') {
        const unsaved = pages.isUnsaved(path) ? ' Its unsaved changes are lost too.' : ''
        if (!confirm(`Delete ${path}?${unsaved} (git can bring the file back.)`)) return
        try { await pages.remove(path) } catch (err) { return report(err) }
    } else {
        if (!confirm(`Delete the empty folder ${path}?`)) return
        try { await api.remove(path) } catch (err) { return report(err) }
    }
    await refreshTree()
    show()
    say(`Deleted ${path}`)
}

// The rename in flight, if any: the watcher's remove notices for its old name are ignored, so
// they can't close a tab that's about to move to the new name.
let renaming = null

// Rename keeps a page in its folder and its .md or .mdx; then it offers to fix the links to it.
async function rename(kind, path) {
    const slash = path.lastIndexOf('/')
    const folder = path.slice(0, slash + 1)
    const ext = kind === 'page' ? path.match(/\.mdx?$/)[0] : ''
    const old = path.slice(slash + 1, path.length - ext.length)
    const name = prompt(`Rename ${path} to:`, old)?.trim()
    if (!name || name === old) return
    if (/[/\\]/.test(name)) return say('A name can\'t contain / or \\.', true)
    const to = folder + name + ext
    const address = kind === 'page' ? `Its address on the site becomes /${slugOf(to)}/` : 'The addresses of the pages in it change'
    if (!confirm(`Rename ${path} to ${to}?\n\n${address}, and links from outside the site to the old address stop working.`)) return
    const move = { from: path, to }
    let found
    renaming = move
    try {
        ({ linkers: found } = await api.rename(path, to))
        pages.renamed(move)
    } catch (err) { return report(err) } finally { renaming = null }
    // The server sees only the text on disk; a link only in unsaved text is found here.
    const linkers = [...new Set([...found, ...pages.unsavedLinkers(move)])]
    await refreshTree()
    show()
    if (!linkers.length) return say(`Renamed to ${to}`)
    if (!confirm(`Renamed to ${to}. These link to the old name:\n\n${linkers.join('\n')}\n\nUpdate their links?`)) {
        return say(`Renamed to ${to}. Pages with links to the old name are marked ⚠ in the explorer.`, true)
    }
    const unsaved = linkers.filter((p) => pages.isUnsaved(p))
    pages.relinkUnsaved(move, unsaved)
    try {
        await api.relink(path, to, unsaved)
        say(`Renamed to ${to} and updated the links in ${linkers.length} file(s)${unsaved.length ? `, ${unsaved.length} of them in unsaved changes` : ''}.`)
    } catch (err) { report(err) }
    await refreshTree()
    show()
}

/** The right-click menu's items for each kind of explorer entry, given its path. */
const MENUS = {
    scratch: () => [],
    root: () => [
        { label: 'New page…', run: () => newPage('') },
        { label: 'New folder…', run: () => newFolder('') },
    ],
    folder: (path) => [
        { label: 'New page…', run: () => newPage(path) },
        { label: 'New folder…', run: () => newFolder(path) },
        '-',
        { label: 'Rename…', run: () => rename('folder', path) },
        { label: 'Delete…', run: () => deleteEntry('folder', path) },
    ],
    page: (path) => [
        ...(pages.isUnsaved(path) ? [{ label: 'Discard changes', run: () => {
            if (!confirm(`Drop your unsaved changes to ${path}?`)) return
            pages.discard(path)
            show()
            say(`Discarded the changes to ${path}`)
        } }, '-'] : []),
        { label: 'Rename…', run: () => rename('page', path) },
        { label: 'Delete…', run: () => deleteEntry('page', path) },
    ],
}

function menuFor(e, { kind, path }) {
    const items = MENUS[kind](path)
    if (items.length) showMenu(e, items)
}

editor.onChange((text) => { pages.edit(pages.active, text); show() })

buildToolbar($('menus'), (feature) => {
    const [start, end] = editor.selection
    const r = smartInsert(editor.text, start, end, feature, { mdx: draftPath(pages.active).endsWith('.mdx') })
    if (r.error) return say(r.error, true)
    editor.replace(r.text, r.start, r.end)
})

$('copy').addEventListener('click', async () => {
    await navigator.clipboard.writeText(editor.text)
    say('Copied to the clipboard')
})
$('save').addEventListener('click', () => save())
$('save-all').addEventListener('click', saveAll)
$('load-theirs').addEventListener('click', () => { pages.loadTheirs(pages.active); show() })
$('keep-mine').addEventListener('click', () => { pages.keepMine(pages.active); say('Keeping your text: the next save overwrites the file.'); show() })
$('format').addEventListener('change', (e) => {
    scratchFormat = e.target.value
    localStorage.setItem('docs-editor:scratch-format', scratchFormat)
    schedule()
})
const toggleExplorer = () => {
    main.classList.toggle('no-explorer')
    localStorage.setItem('docs-editor:explorer-hidden', main.classList.contains('no-explorer') ? '1' : '')
}
if (localStorage.getItem('docs-editor:explorer-hidden')) main.classList.add('no-explorer')
$('toggle-explorer').addEventListener('click', toggleExplorer)
addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey)) return
    if (e.key === 's') { e.preventDefault(); e.shiftKey ? saveAll() : save() }
    if (e.key === 'b') { e.preventDefault(); toggleExplorer() }
})
// The browser's own Leave dialog: unsaved pages are kept in storage anyway.
addEventListener('beforeunload', (e) => { if (pages.unsavedPaths().length) e.preventDefault() })

// Live notices: the tree (and its ⚠ marks) follows files added, removed and changed; a changed
// page that's open takes the file's text, or is marked if it has unsaved text; a page removed on
// disk is forgotten unless unsaved, or unless it's being renamed.
new EventSource('/__editor/events').addEventListener('message', async (e) => {
    const { kind, path } = JSON.parse(e.data)
    refreshTreeSoon()
    if (!pages.get(path) || path === SCRATCH) return
    if (kind === 'remove') {
        if (renaming && moved(renaming, path) !== null) return
        if (!pages.isUnsaved(path)) { pages.forget(path); show() }
        return
    }
    const result = pages.onDisk(path, await api.read(path))
    if (result === 'reloaded' && path === pages.active) say(`${path} changed on disk: reloaded.`)
    if (result === 'conflict') say(`${path} changed on disk while you had unsaved changes.`, true)
    if (result !== 'ignored') show()
})

// The dividers set the explorer's width in pixels and the editor's as a share of the window.
for (const divider of document.querySelectorAll('.divider')) {
    divider.addEventListener('pointerdown', (e) => {
        const target = divider.previousElementSibling
        const left = target.getBoundingClientRect().left
        main.classList.add('dragging')
        const move = (ev) => {
            // At least 120px, so the pane stays usable; the explorer at most 480px, the editor 80% of the window.
            const width = Math.max(120, ev.clientX - left)
            main.style.setProperty(divider.dataset.var, divider.dataset.var === '--explorer' ? `${Math.min(width, 480)}px` : `${Math.min(80, (width / innerWidth) * 100)}%`)
        }
        const up = () => { main.classList.remove('dragging'); removeEventListener('pointermove', move); removeEventListener('pointerup', up) }
        addEventListener('pointermove', move)
        addEventListener('pointerup', up)
        e.preventDefault()
    })
}

await refreshTree()
// Pages kept from an earlier visit may have changed on disk since, or gone.
for (const p of pages.list()) {
    if (p.path === SCRATCH) continue
    try { pages.onDisk(p.path, await api.read(p.path)) } catch { if (!pages.isUnsaved(p.path)) pages.forget(p.path) }
}
await open(pages.active)
say('Ready')
