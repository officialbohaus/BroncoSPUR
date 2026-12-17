// One-off converter from Obsidian syntax to the Markdown the docs site reads (#114).
//
//   node scripts/convert-wikilinks.mjs [files…]    (default: every page under site/src/content/docs)
//
// - [[Page]], [[Page|label]], [[Page#Heading|label]], [[#Heading]] become relative file
//   links, spaces and parentheses percent-encoded: [label](../Decisions/Live%20Edit.md#heading).
// - A page's first "# Title" moves into frontmatter as `title:`, which Starlight prints.
// Code (fenced blocks and `inline spans`) is left alone. Kept for branches that still carry
// wikilinks: the site build fails on any it finds, and running this on the file fixes it.

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, posix, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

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

// GitHub's heading anchors, which Starlight also uses (github-slugger).
const anchor = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-')
const encodePath = (p) => encodeURI(p).replace(/\(/g, '%28').replace(/\)/g, '%29')

const unresolved = []

function convertLinks(text, from) {
    return text.replace(/\[\[([^\]]+?)\]\]/g, (_, inner) => {
        const [target, label] = inner.split(/\\?\|/)
        const [name, hash] = target.split('#')
        const page = name
            ? byPath.get(name) ?? byPath.get(posix.join(posix.dirname(from), name)) ?? byBase.get(name.split('/').pop())
            : from
        const text = label ?? (name || hash)
        if (!page) { unresolved.push(`${from}: [[${inner}]]`); return `[[${inner}]]` }
        const href = page === from ? '' : encodePath(posix.relative(posix.dirname(from), page))
        return `[${text}](${href}${hash ? '#' + anchor(hash) : ''})`
    })
}

// Split prose from code: fenced blocks first, then inline spans inside the prose.
function outsideCode(md, fn) {
    return md.split(/(^```[\s\S]*?^```)/m).map((block, i) => i % 2 ? block
        : block.split(/(`+[^`\n]*?`+)/).map((part, j) => j % 2 ? part : fn(part)).join('')).join('')
}

function titleToFrontmatter(md) {
    if (md.startsWith('---\n')) return md
    const h1 = md.match(/^# (.+)\n+/m)
    if (!h1) return md
    return `---\ntitle: ${JSON.stringify(h1[1].trim())}\n---\n\n` + md.replace(h1[0], '')
}

const files = process.argv.slice(2).length
    ? process.argv.slice(2).map((f) => relative(docsDir, join(process.cwd(), f)).split('\\').join('/'))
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
