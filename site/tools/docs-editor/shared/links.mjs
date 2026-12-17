// The links in a docs page's text, and how a rename moves them. Pure text in and out, so the
// dev server fixes files on disk and the browser fixes unsaved text with the same code.
//
// Paths are posix paths under the docs folder (Code/Testing.md). A file outside it, such as
// the repo's README, is addressed from the docs folder too (../../../../README.md).
// Links in fenced code blocks and in inline code are left alone.
import { basename, dirname, join, relative } from './paths.mjs'

const FENCE = /^\s{0,3}(`{3,}|~{3,})/
const INLINE = /\]\(\s*<?([^)\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g
const DEFINITION = /^(\s{0,3}\[[^\]]+\]:\s*<?)([^\s>]+)/

/**
 * Whether a fence line (its marker, and the rest of the line after it) closes the block opened
 * by open: the same character, at least as long, with nothing after it.
 */
export const closesFence = (open, marker, rest) => marker[0] === open[0] && marker.length >= open.length && !rest.trim()

/**
 * Every link's target in text, with where it is: { start, end, url, line } (line from 1).
 * @param {string} text
 */
export function findLinks(text) {
    const links = []
    let fence = null
    let offset = 0
    text.split('\n').forEach((line, i) => {
        const f = line.match(FENCE)
        if (fence) {
            if (f && closesFence(fence, f[1], line.slice(f[0].length))) fence = null
        } else if (f) {
            fence = f[1]
        } else {
            // Inline code spans are blanked out, so links inside them aren't found.
            const masked = line.replace(/(`+)[\s\S]*?\1/g, (m) => ' '.repeat(m.length))
            for (const m of masked.matchAll(INLINE)) {
                const start = m.index + m[0].indexOf(m[1])
                links.push({ start: offset + start, end: offset + start + m[1].length, url: line.slice(start, start + m[1].length), line: i + 1 })
            }
            const d = masked.match(DEFINITION)
            if (d) links.push({ start: offset + d[1].length, end: offset + d[1].length + d[2].length, url: line.slice(d[1].length, d[1].length + d[2].length), line: i + 1 })
        }
        offset += line.length + 1
    })
    return links
}

/**
 * Where a link from a page points: { path, hash } under the docs folder (path may start with
 * ../ when it leaves it), or null for a web address, an absolute path or a bare #anchor.
 */
export function resolveLink(fromPath, url) {
    if (/^[a-z][a-z0-9+.-]*:|^#|^\/|^\?/i.test(url)) return null
    const [raw, ...rest] = url.split('#')
    let decoded
    try { decoded = decodeURIComponent(raw) } catch { return null }
    if (!decoded) return null
    return { path: join(dirname(fromPath), decoded), hash: rest.length ? rest.join('#') : null }
}

/** A path as a link writes it: relative to the page, spaces and % escaped as the docs do. */
const linkTo = (fromPath, target) => {
    const rel = relative(dirname(fromPath), target) || basename(target)
    return encodeURI(rel).replace(/#/g, '%23').replace(/\?/g, '%3F')
}

/**
 * A rename: from and to are the old and new paths of a page or a folder. Where a path was
 * before and is after it; null for a path it doesn't touch.
 */
export const moved = ({ from, to }, path) =>
    path === from ? to : path.startsWith(`${from}/`) ? to + path.slice(from.length) : null
const unmoved = ({ from, to }, path) => moved({ from: to, to: from }, path) ?? path

/**
 * The text of a page at pagePath (its path after the rename), with every link the rename
 * broke pointed at the new path, #anchors kept. A link the rename didn't touch keeps its form.
 * @param {string} text
 * @param {string} pagePath
 * @param {{ from: string, to: string }} rename
 */
export function relinkText(text, pagePath, rename) {
    // Links are written from where the page was, and resolved from there.
    const wasAt = unmoved(rename, pagePath)
    let out = ''
    let last = 0
    for (const link of findLinks(text)) {
        const target = resolveLink(wasAt, link.url)
        if (!target) continue
        const now = moved(rename, target.path) ?? target.path
        // A link that still reaches its page from where the page is now keeps its form.
        if (resolveLink(pagePath, link.url)?.path === now) continue
        out += text.slice(last, link.start) + linkTo(pagePath, now) + (target.hash !== null ? `#${target.hash}` : '')
        last = link.end
    }
    return out + text.slice(last)
}

/**
 * The links in a page that point at a docs page that doesn't exist: { line, target }.
 * Only links to .md and .mdx pages inside the docs folder are checked (not #anchors).
 * @param {(path: string) => boolean} exists
 */
export function brokenLinks(text, pagePath, exists) {
    return findLinks(text).flatMap((link) => {
        const target = resolveLink(pagePath, link.url)
        if (!target || target.path.startsWith('../') || !/\.mdx?$/.test(target.path) || exists(target.path)) return []
        return [{ line: link.line, target: link.url }]
    })
}
