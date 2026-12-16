// Builds a browsable single-page site from the Markdown docs in docs/BroncoSPUR.
//
//   npm run docs:site      → docs-site/index.html (+ docs-site/mockups/*)
//
// The page renders the Markdown in the browser, resolves Obsidian [[links]], draws
// ```mermaid blocks (the UML diagrams), and points links into src/ and scripts/ at GitHub.
// Publish docs-site/index.html as an artifact, with the mockup images as
// supporting files. The template is scripts/docs-site/template.html.

import { execSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const docsDir = join(root, 'docs', 'BroncoSPUR')
const outDir = join(root, 'docs-site')
const template = readFileSync(join(root, 'scripts', 'docs-site', 'template.html'), 'utf8')

const slugify = (s) => s.toLowerCase().replace(/\.md$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

// Pages pinned to the top of their group, in this order; the rest follow alphabetically.
const PINNED = ['Vision.md', 'API Contract.md', 'Decisions/Overview.md', 'Code/Overview.md', 'UML/Coverage.md', 'History/Overview.md']
const FOLDER_GROUPS = ['Decisions', 'Concepts', 'Code', 'UML', 'History']   // one sidebar group per folder; everything else is Project
// The sidebar's groups in order, sent to the page so a new folder is added here only.
const GROUPS = ['Project', ...FOLDER_GROUPS, 'Mockups']
const groupOf = (path) => FOLDER_GROUPS.find((g) => path.startsWith(`${g}/`)) ?? 'Project'

function walk(dir) {
    return readdirSync(dir).flatMap((name) => {
        if (name.startsWith('.')) return []           // .obsidian, .DS_Store
        const full = join(dir, name)
        return statSync(full).isDirectory() ? walk(full) : [full]
    })
}

const files = walk(docsDir)
const skipped = []
const pages = files
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
        const path = relative(docsDir, f).split('\\').join('/')
        const md = readFileSync(f, 'utf8')
        if (!md.trim()) { skipped.push(path); return null }
        const h1 = md.match(/^#\s+(.+)$/m)
        const title = h1 ? h1[1].trim() : path.split('/').pop().replace(/\.md$/, '')
        return { path, slug: slugify(path), title, group: groupOf(path), md }
    })
    .filter(Boolean)
    .sort((a, b) => {
        const pa = PINNED.indexOf(a.path), pb = PINNED.indexOf(b.path)
        if (pa !== -1 || pb !== -1) return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb)
        return a.path.localeCompare(b.path)
    })

// Images under mockups/ get a generated gallery page and are copied next to the site.
const images = files.filter((f) => /\/mockups\/[^/]+\.(png|jpe?g|webp|gif|svg)$/i.test(f))
mkdirSync(join(outDir, 'mockups'), { recursive: true })
for (const img of images) copyFileSync(img, join(outDir, 'mockups', img.split('/').pop()))
// Copied rather than linked as ../favicon.svg, so the docs keep their icon when opened on their own, outside the app.
copyFileSync(join(root, 'public', 'favicon.svg'), join(outDir, 'favicon.svg'))
if (images.length) {
    const figures = images.map((img) => {
        const name = img.split('/').pop()
        return `<figure><img src="mockups/${encodeURI(name)}" alt="UI mockup: ${name}" loading="lazy"><figcaption>${name}</figcaption></figure>`
    }).join('')
    pages.push({
        path: 'mockups', slug: 'mockups', title: 'Mockups', group: 'Mockups', generated: true, md: '',
        html: `<h1>Mockups</h1><p>The Figma mockup the first UI decisions were checked against, kept in <a href="#history-overview">History</a>. The screen as built was derived from it in <a href="#decisions-ui">UI</a>.</p>${figures}`,
    })
}

const git = (args) => execSync(`git ${args}`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()

// The footer's label: the commit, and whether docs/ has edits not yet committed.
let commitLabel = 'unknown', sha = null
try {
    commitLabel = sha = git('rev-parse --short HEAD')
    if (git('status --porcelain -- docs')) commitLabel += ' + uncommitted edits'
} catch { /* not a git checkout */ }

// Where source links in the docs (../../src/...) open: the GitHub repo from origin, at this
// commit. A commit that isn't on any remote branch would 404 there, so those link to main.
let repo = null, ref = null
try {
    repo = git('remote get-url origin').match(/github\.com[:/](.+?)(\.git)?$/)?.[1] ?? null
    ref = sha && git(`branch -r --contains ${sha}`) ? sha : 'main'
} catch { /* no origin: source links stay relative */ }

const docsRoot = relative(root, docsDir).split('\\').join('/')
const data = { pages, start: 'vision', commit: commitLabel, repo, ref, docsRoot, groups: GROUPS, built: new Date().toISOString().slice(0, 10) }
const json = JSON.stringify(data).replace(/</g, '\\u003c')
if (!template.includes('/*__DOCS__*/')) throw new Error('template.html is missing the /*__DOCS__*/ placeholder')
writeFileSync(join(outDir, 'index.html'), template.replace('/*__DOCS__*/', () => json))

console.log(`docs-site/index.html: ${pages.length} pages (${images.length} image${images.length === 1 ? '' : 's'}), commit ${commitLabel}`)
if (skipped.length) console.log(`skipped empty: ${skipped.join(', ')}`)
