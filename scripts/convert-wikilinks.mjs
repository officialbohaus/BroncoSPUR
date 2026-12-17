// Converts Obsidian-style pages to the Markdown the docs site reads (#114).
//
//   node scripts/convert-wikilinks.mjs [files…]    (default: every page under site/src/content/docs)
//
// - [[Page]], [[Page|label]], [[Page#Heading|label]], [[#Heading]] become relative file
//   links, spaces and parentheses percent-encoded: [label](../Decisions/Live%20Edit.md#heading).
// - A page's first "# Title" moves into frontmatter as `title:`, which Starlight prints.
// Code (fenced blocks, indented fences too, and `inline spans`) is left alone. Kept for branches
// that still carry wikilinks: the site build fails on any it finds and points here.

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { slug } from 'github-slugger'

const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
const docsDir = join(repo, 'site', 'src', 'content', 'docs')

function walk(dir) {
    return readdirSync(dir).flatMap((name) => {
        if (name.startsWith('.')) return []
        const full = join(dir, name)
        return statSync(full).isDirectory() ? walk(full) : [full]
    })
}

const all = walk(docsDir).filter((f) => f.endsWith('.md')).map((f) => relative(docsDir, f).split('\\').join('/'))
const byPath = new Map(all.map((p) => [p.replace(/\.md$/, ''), p]))
const byBase = new Map(all.map((p) => [p.split('/').pop().replace(/\.md$/, ''), p]))

// GitHub's heading anchors, which Starlight also uses.
const anchor = (h) => slug(h.trim())
const encodePath = (p) => encodeURI(p).replace(/\(/g, '%28').replace(/\)/g, '%29')

const unresolved = []

function convertLinks(text, from) {
    return text.replace(/\[\[([^\]]+?)\]\]/g, (_, inner) => {
        const [target, label] = inner.split(/\\?\|/)
        const [name, hash] = target.split('#')
        const page = name
            ? byPath.get(name) ?? byPath.get(posix.join(posix.dirname(from), name)) ?? byBase.get(name.split('/').pop())
            : from
        const shown = label ?? (name || hash)
        if (!page) { unresolved.push(`${from}: [[${inner}]]`); return `[[${inner}]]` }
        const href = page === from ? '' : encodePath(posix.relative(posix.dirname(from), page))
        return `[${shown}](${href}${hash ? '#' + anchor(hash) : ''})`
    })
}

// A page as runs of lines, each prose or a fenced code block. A fence may be indented (in a
// list item) and opens with ``` or ~~~; it closes at a line of the same character, at least
// as long. One left open runs to the end of the page, as CommonMark has it.
function blocks(md) {
    const out = []
    let fence = null
    for (const line of md.split(/(?<=\n)/)) {
        let code = fence !== null
        if (code) {
            if (new RegExp(`^\\s*\\${fence[0]}{${fence.length},}\\s*$`).test(line)) fence = null
        } else {
            const open = line.match(/^\s*(`{3,}|~{3,})/)
            // A backtick fence's info string can't hold a backtick (CommonMark): that's an inline span.
            if (open && !(open[1][0] === '`' && line.slice(open[0].length).includes('`'))) { fence = open[1]; code = true }
        }
        const last = out.at(-1)
        if (last?.code === code) last.text += line
        else out.push({ code, text: line })
    }
    return out
}

// Applies fn to the prose only: outside fenced blocks, and outside inline spans within the prose.
function outsideCode(md, fn) {
    return blocks(md).map((b) => b.code ? b.text
        : b.text.split(/(`+[^`\n]*?`+)/).map((part, j) => j % 2 ? part : fn(part)).join('')).join('')
}

function titleToFrontmatter(md) {
    if (md.startsWith('---\n')) return md
    const parts = blocks(md)
    const prose = parts.find((b) => !b.code && /^# .+\n/m.test(b.text))
    if (!prose) return md
    const h1 = prose.text.match(/^# (.+)\n+/m)
    prose.text = prose.text.replace(h1[0], '')
    return `---\ntitle: ${JSON.stringify(h1[1].trim())}\n---\n\n` + parts.map((b) => b.text).join('')
}

const files = process.argv.slice(2).length
    ? process.argv.slice(2).map((f) => relative(docsDir, resolve(f)).split('\\').join('/'))
    : all
let changed = 0
for (const page of files) {
    const path = join(docsDir, page)
    const before = readFileSync(path, 'utf8')
    if (!before.trim()) continue
    const after = titleToFrontmatter(outsideCode(before, (prose) => convertLinks(prose, page)))
    if (after !== before) { writeFileSync(path, after); changed++ }
}
console.log(`${changed} of ${files.length} pages changed` + (unresolved.length ? `; unresolved:\n  ${unresolved.join('\n  ')}` : '; every wikilink resolved'))
if (unresolved.length) process.exitCode = 1
