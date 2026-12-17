// The editor page's script: smart insert from the toolbar, the draft sent as you type, copy and load.
import { GROUPS } from './features.mjs'
import { smartInsert } from './insert.mjs'

// The toolbar: a menu per feature group, each feature with a link to its documentation.
const el = (tag, props = {}, ...children) => {
    const e = Object.assign(document.createElement(tag), props)
    e.append(...children)
    return e
}
const featureButton = (f) => {
    const b = el('button', { type: 'button', title: f.about }, f.name, el('small', { textContent: f.about }))
    b.dataset.feature = f.name
    return b
}
document.getElementById('menus').append(...GROUPS.map((g) => el('details', {},
    el('summary', { textContent: g.name }),
    el('div', { className: 'menu' }, ...g.features.map((f) => el('div', { className: 'feature' },
        featureButton(f),
        el('a', { href: f.docs, target: '_blank', rel: 'noopener', title: `${f.name} documentation`, textContent: '?' }),
    ))),
)))

const $ = (id) => document.getElementById(id)
const text = $('text'), page = $('page'), format = $('format'), status = $('status'), preview = $('preview')
const FEATURES = Object.fromEntries(GROUPS.flatMap((g) => g.features).map((f) => [f.name, f]))
// What the editor was last showing, kept across reloads.
const STORE = 'docs-editor'
const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null') ?? { path: 'Scratch.mdx', text: '', loaded: '' }
let path = saved.path, loaded = saved.loaded

const say = (msg, error = false) => { status.textContent = msg; status.classList.toggle('error', error) }
const ext = (p) => p.match(/\.mdx?$/)[0]
const remember = () => localStorage.setItem(STORE, JSON.stringify({ path, text: text.value, loaded }))

// The draft is written a moment after typing stops, so each keystroke doesn't rebuild the page.
let timer = 0
const schedule = () => { clearTimeout(timer); timer = setTimeout(render, 400); remember() }
async function render() {
    say('Rendering…')
    try {
        const res = await fetch('/__editor/draft', { method: 'POST', body: JSON.stringify({ path, text: text.value }) })
        if (!res.ok) throw new Error(await res.text())
        const { url } = await res.json()
        // A new page needs the frame pointed at it; an edit to the same page reloads through Astro's HMR.
        if (new URL(preview.src || 'about:blank', location.href).pathname !== url) preview.src = url
        say(`Draft of ${path}`)
    } catch (err) {
        say(String(err.message ?? err), true)
    }
}

// Keep the preview's scroll position when Astro reloads it after an edit.
let scroll = 0
preview.addEventListener('load', () => {
    const win = preview.contentWindow
    win.scrollTo(0, scroll)
    win.addEventListener('scroll', () => { scroll = win.scrollY })
})

// Replaces the text through the browser's editing, so Undo still works.
function replaceText(next, start, end) {
    const old = text.value
    let a = 0
    while (a < old.length && a < next.length && old[a] === next[a]) a++
    let b = 0
    while (b < old.length - a && b < next.length - a && old[old.length - 1 - b] === next[next.length - 1 - b]) b++
    text.focus()
    text.setSelectionRange(a, old.length - b)
    if (!document.execCommand('insertText', false, next.slice(a, next.length - b))) text.value = next
    text.setSelectionRange(start, end)
    schedule()
}

function setPath(next) {
    path = next
    format.value = ext(path)
    if (![...page.options].some((o) => o.value === path)) page.add(new Option(path, path))
    page.value = path
    remember()
}

for (const b of document.querySelectorAll('[data-feature]')) {
    b.addEventListener('click', () => {
        b.closest('details').open = false
        const r = smartInsert(text.value, text.selectionStart, text.selectionEnd, FEATURES[b.dataset.feature], { mdx: path.endsWith('.mdx') })
        if (r.error) return say(r.error, true)
        replaceText(r.text, r.start, r.end)
    })
}
// One menu open at a time, closed by a click elsewhere.
for (const d of document.querySelectorAll('details')) d.addEventListener('toggle', () => {
    if (d.open) for (const o of document.querySelectorAll('details[open]')) if (o !== d) o.open = false
})
document.addEventListener('click', (e) => {
    for (const d of document.querySelectorAll('details[open]')) if (!d.contains(e.target)) d.open = false
})

$('copy').addEventListener('click', async () => {
    await navigator.clipboard.writeText(text.value)
    say('Copied to the clipboard')
})

page.addEventListener('change', async () => {
    const next = page.value
    if (text.value.trim() && text.value !== loaded && !confirm(`Replace the editor's text with ${next === 'Scratch.mdx' ? 'an empty scratch page' : next}?`)) {
        page.value = path
        return
    }
    const body = next === 'Scratch.mdx' ? '' : await (await fetch(`/__editor/page?path=${encodeURIComponent(next)}`)).text()
    loaded = body
    setPath(next)
    replaceText(body, 0, 0)
    text.scrollTop = 0
    scroll = 0
})

format.addEventListener('change', () => { setPath(path.replace(/\.mdx?$/, format.value)); schedule() })

text.addEventListener('input', schedule)
text.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    document.execCommand('insertText', false, '    ')
})

// The divider sets the editor's width, as a share of the window.
const main = document.querySelector('main')
$('divider').addEventListener('pointerdown', (e) => {
    main.classList.add('dragging')
    const move = (ev) => main.style.setProperty('--split', `${Math.min(85, Math.max(15, (ev.clientX / innerWidth) * 100))}%`)
    const up = () => { main.classList.remove('dragging'); removeEventListener('pointermove', move); removeEventListener('pointerup', up) }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    e.preventDefault()
})

const pages = await (await fetch('/__editor/pages')).json()
for (const p of pages) page.add(new Option(p, p))
text.value = saved.text
setPath(path)
render()
