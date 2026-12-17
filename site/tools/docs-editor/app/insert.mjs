// Smart insert: what a toolbar button does to the editor's text (see features.mjs).
// Pure, so it can be tried without a browser: smartInsert(text, start, end, feature) gives the
// new text and the selection to set, or { error } when the feature can't go where the cursor is.
import { closesFence } from '../shared/links.mjs'

const FENCE = /^(\s*)(`{3,}|~{3,})(.*)$/

/** The fenced code block holding line `at`, as { open, lang }, or null outside one. */
export function blockAt(lines, at) {
    let open = null
    for (let i = 0; i <= at; i++) {
        const m = lines[i].match(FENCE)
        if (!m) continue
        if (!open) open = { open: i, marker: m[2], lang: m[3].trim().split(/\s+/)[0] ?? '' }
        else if (closesFence(open.marker, m[2], m[3])) {
            if (i === at) return null
            open = null
        }
    }
    return open
}

const HASH = new Set('py python sh bash shell zsh console yaml yml toml make makefile r ruby rb dockerfile ini conf perl pl powershell ps1 nix elixir ex nextflow-config'.split(' '))
const DASHES = new Set('sql lua haskell hs'.split(' '))
const MARKUP = new Set('html xml md markdown mdx vue svelte'.split(' '))
const CSS = new Set('css scss less'.split(' '))

/** A directive as a comment in the block's language. */
export function asComment(lang, text) {
    const l = lang.toLowerCase()
    if (HASH.has(l)) return `# ${text}`
    if (DASHES.has(l)) return `-- ${text}`
    if (MARKUP.has(l)) return `<!-- ${text} -->`
    if (CSS.has(l)) return `/* ${text} */`
    return `// ${text}`
}

/** The selected text if it's on one line, else the word at the cursor, else a placeholder. */
function wordAt(text, start, end) {
    if (end > start) {
        const sel = text.slice(start, end)
        if (!sel.includes('\n')) return sel
    }
    const before = text.slice(0, start).match(/[\w$.-]*$/)[0]
    const after = text.slice(start).match(/^[\w$-]*/)[0]
    const word = (before + after).replace(/^[.-]+|[.-]+$/g, '')
    return word || '«word»'
}

/** Text with «…» markers removed, and where the first marked span was (relative). */
function unmark(s) {
    const at = s.indexOf('«')
    const close = s.indexOf('»', at)
    const plain = s.replace(/[«»]/g, '')
    if (at < 0 || close < 0) return { plain, sel: null }
    return { plain, sel: [at, close - 1] }
}

/** Adds attr to a fence's info string; a range attribute already there gets the new line added. */
function addToFence(fence, attr) {
    const key = attr.match(/^[\w.]+(?==)/)?.[0]
    const range = attr.match(/^([\w.]+)=\{(.+)\}$/)
    if (range) {
        const existing = new RegExp(`(\\s${range[1]}=\\{)([^}]*)\\}`)
        if (existing.test(fence)) return fence.replace(existing, (whole, head, list) =>
            list.split(',').map((s) => s.trim()).includes(range[2]) ? whole : `${head}${list}, ${range[2]}}`)
    }
    if (key && new RegExp(`\\s${key}=`).test(fence)) return fence
    if (!key && new RegExp(`\\s${attr.replace(/[{}$]/g, '\\$&')}(\\s|$)`).test(fence)) return fence
    return `${fence} ${attr}`
}

/**
 * What a toolbar feature does to the text with start..end selected: inside a code block it
 * goes on the fence (feature.fence) or as a comment in the block's language (feature.comment);
 * elsewhere its example goes in on lines of its own.
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @param {{ name: string, fence?: string, comment?: { at: 'end' | 'above', text: string }, example: string, mdx?: boolean }} feature one of features.mjs's
 * @param {{ mdx?: boolean }} [options] mdx: whether the page is .mdx (some features need it)
 * @returns {{ text: string, start: number, end: number } | { error: string }} the new text and selection, or why it can't go here
 */
export function smartInsert(text, start, end, feature, { mdx = true } = {}) {
    const lines = text.split('\n')
    const at = text.slice(0, start).split('\n').length - 1
    const block = blockAt(lines, at)
    const lineStart = (i) => lines.slice(0, i).reduce((n, l) => n + l.length + 1, 0)
    const fill = (s) => s.replace(/\$n/g, String(Math.max(1, at - (block?.open ?? at)))).replace(/\$word/g, wordAt(text, start, end))

    if (block && feature.fence) {
        const { plain, sel } = unmark(fill(feature.fence))
        const fence = lines[block.open]
        const updated = addToFence(fence, plain)
        lines[block.open] = updated
        const base = lineStart(block.open)
        // Select the placeholder if one was added, else leave the cursor where it was.
        if (updated !== fence && sel && updated.endsWith(plain)) {
            const from = base + updated.length - plain.length
            return { text: lines.join('\n'), start: from + sel[0], end: from + sel[1] }
        }
        const shift = at > block.open ? updated.length - fence.length : 0
        return { text: lines.join('\n'), start: start + shift, end: end + shift }
    }

    if (block && feature.comment && at > block.open) {
        const { plain, sel } = unmark(asComment(block.lang, fill(feature.comment.text)))
        const line = lines[at]
        if (feature.comment.at === 'end') {
            const from = lineStart(at) + line.replace(/\s+$/, '').length + 2
            lines[at] = `${line.replace(/\s+$/, '')}  ${plain}`
            return { text: lines.join('\n'), ...(sel ? { start: from + sel[0], end: from + sel[1] } : { start: from + plain.length, end: from + plain.length }) }
        }
        const indent = line.match(/^\s*/)[0]
        lines.splice(at, 0, indent + plain)
        const from = lineStart(at) + indent.length
        return { text: lines.join('\n'), ...(sel ? { start: from + sel[0], end: from + sel[1] } : { start: from, end: from }) }
    }

    if (feature.mdx && !mdx) return { error: `${feature.name} needs an .mdx page: switch the page to .mdx first.` }

    // Outside a block (or a feature with no fence or comment form): the example, on lines of its own.
    const { plain, sel } = unmark(feature.example)
    const before = text.slice(0, start)
    const after = text.slice(end)
    const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
    const trail = after === '' || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n'
    const from = start + lead.length
    const insert = lead + plain + trail
    return {
        text: before + insert + after,
        ...(sel ? { start: from + sel[0], end: from + sel[1] } : { start: from + plain.length, end: from + plain.length }),
    }
}
