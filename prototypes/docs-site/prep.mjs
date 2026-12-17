// PROTOTYPE (#114): copies docs/BroncoSPUR into a site generator's content folder.
//
//   node prep.mjs starlight     → starlight/src/content/docs/  (+ starlight/public/assets/)
//   node prep.mjs docusaurus    → docusaurus/docs/             (+ docusaurus/static/assets/)
//
// Both variants get the same pages: Obsidian [[links]] become plain links, links into
// src/ go to GitHub, the H1 moves into frontmatter, and the old sidebar order is kept.
// This conversion is part of what the prototype tests: could we drop wikilinks for good?

import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, posix, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repo = join(here, '..', '..')
const docsDir = join(repo, 'docs', 'BroncoSPUR')
const GITHUB = 'https://github.com/officialbohaus/BroncoSPUR/blob/main/'

const target = process.argv[2]
const T = {
    starlight: { content: 'starlight/src/content/docs', assets: 'starlight/public/assets', base: '/starlight/' },
    docusaurus: { content: 'docusaurus/docs', assets: 'docusaurus/static/assets', base: '/' },
}[target]
if (!T) throw new Error('usage: node prep.mjs starlight|docusaurus')

// The order the current site uses: pinned pages first in their group, the rest alphabetical.
const PINNED = ['Vision.md', 'API Contract.md', 'Glossary.md', 'Decisions/Overview.md', 'Code/Overview.md', 'UML/README.md', 'UML/Coverage.md', 'History/Overview.md']
const GROUP_ORDER = ['Decisions', 'Concepts', 'Code', 'UML', 'History', 'Reviews']

const slugPart = (s) => s.toLowerCase().replace(/\.md$/, '').replace(/[()#]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const slugOf = (path) => path.split('/').map(slugPart).join('/')
// GitHub-style heading anchors, which both generators use.
const anchor = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-')

function walk(dir) {
    return readdirSync(dir).flatMap((name) => {
        if (name.startsWith('.')) return []
        const full = join(dir, name)
        return statSync(full).isDirectory() ? walk(full) : [full]
    })
}

const files = walk(docsDir).map((f) => relative(docsDir, f).split('\\').join('/'))
const pages = files.filter((f) => f.endsWith('.md'))
const byPath = new Map(pages.map((p) => [p.replace(/\.md$/, ''), p]))
const byBase = new Map(pages.map((p) => [p.split('/').pop().replace(/\.md$/, ''), p]))

const urlOf = (page, hash = '') => `${T.base}${slugOf(page)}/${hash ? '#' + anchor(hash) : ''}`
const missing = []

// [[Target]], [[Target|label]], [[Target#Heading|label]]; in tables the pipe is escaped as \|.
function wikilinks(text, from) {
    return text.replace(/(!?)\[\[([^\]]+?)\]\]/g, (_, bang, inner) => {
        const [targetPart, label] = inner.split(/\\?\|/)
        const [name, hash] = targetPart.split('#')
        const page = name ? (byPath.get(name) ?? byPath.get(posix.join(posix.dirname(from), name)) ?? byBase.get(name.split('/').pop())) : from
        const text = label ?? (hash && !name ? hash : (name || hash))
        if (!page) { missing.push(`${from}: [[${inner}]]`); return text }
        return `[${text}](${urlOf(page, hash)})`
    })
}

// Plain Markdown links: to another page → its URL; out of the docs → GitHub; to a file → assets.
function mdlinks(text, from) {
    return text.replace(/(!?)\[([^\]]*)\]\(([^)\s]+)(\s+"[^"]*")?\)/g, (all, bang, label, href, title = '') => {
        if (/^[a-z]+:|^#|^\//i.test(href)) return all
        const [rawPath, hash = ''] = href.split('#')
        const path = posix.normalize(posix.join(posix.dirname(from), decodeURIComponent(rawPath)))
        if (path.startsWith('..')) {
            const repoPath = posix.normalize(posix.join('docs/BroncoSPUR', path))
            return `${bang}[${label}](${GITHUB}${encodeURI(repoPath)}${hash ? '#' + hash : ''}${title})`
        }
        if (path.endsWith('.md')) return `[${label}](${urlOf(path, hash)})`
        return `${bang}[${label}](${T.base}assets/${encodeURI(path)}${title})`
    })
}

// Convert outside code fences only: a Mermaid diagram's [[...]] is a node shape, not a link.
function convert(md, from) {
    return md.split(/(^```[\s\S]*?^```)/m).map((chunk, i) => (i % 2 ? chunk : mdlinks(wikilinks(chunk, from), from))).join('')
}

const out = join(here, T.content)
rmSync(out, { recursive: true, force: true })
rmSync(join(here, T.assets), { recursive: true, force: true })

for (const page of pages) {
    let md = readFileSync(join(docsDir, page), 'utf8')
    if (!md.trim()) continue
    const h1 = md.match(/^#\s+(.+)$/m)
    const title = h1 ? h1[1].trim() : page.split('/').pop().replace(/\.md$/, '')
    if (h1) md = md.replace(h1[0], '')
    md = convert(md, page)
    const pin = PINNED.indexOf(page)
    const order = pin !== -1 ? pin : 100
    const front = target === 'starlight'
        ? [`title: ${JSON.stringify(title)}`, `slug: ${slugOf(page)}`, `sidebar:\n  order: ${order}`]
        : [`title: ${JSON.stringify(title)}`, `slug: /${slugOf(page)}`, `sidebar_position: ${order}`]
    const dest = join(out, page)
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, `---\n${front.join('\n')}\n---\n${md}`)
}

// Docusaurus labels and orders folders with a _category_.json.
if (target === 'docusaurus') {
    GROUP_ORDER.forEach((g, i) => {
        if (pages.some((p) => p.startsWith(g + '/'))) writeFileSync(join(out, g, '_category_.json'), JSON.stringify({ label: g, position: 100 + i }))
    })
}

for (const f of files.filter((f) => !f.endsWith('.md'))) {
    const dest = join(here, T.assets, f)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(join(docsDir, f), dest)
}

console.log(`${target}: ${pages.length} pages, ${files.length - pages.length} assets` + (missing.length ? `, ${missing.length} unresolved wikilinks:\n  ` + missing.join('\n  ') : ', every wikilink resolved'))
