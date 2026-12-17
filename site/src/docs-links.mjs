// Markdown plugin (Sätteri, Astro's processor): makes the docs' file links work on the site.
//
// - A link to another page (../Decisions/Live%20Edit.md#why, or an .mdx page) becomes its address.
// - A link out of the docs (../../src/sim/simulator.ts) opens the file on GitHub.
// - A link to another file in the docs (the proposal PDF) opens it on GitHub, which shows it.
// - A link to a Glossary term (../Glossary.md#cycle) also carries the term's definition, for its hover card.
// - A [[wikilink]] left in prose fails the build: run scripts/convert-wikilinks.mjs on the page.
// The links validator checks the results afterwards, anchors included.
//
// pagesDir is for pages kept outside docsDir in the same layout (the docs editor's drafts):
// their links resolve as if each page sat at the same path in docsDir.
import { defineMdastPlugin } from 'satteri'
import { posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { slugOf } from './slug.mjs'
import { GLOSSARY, readGlossary } from './glossary.mjs'

export default function docsLinks({ docsDir, pagesDir = docsDir, base, repoDir, repoUrl }) {
    const root = resolve(docsDir)
    const pages = resolve(pagesDir)
    const repo = resolve(repoDir)
    const github = `${repoUrl}/blob/main/`
    return ({ fileURL }) => {
        if (!fileURL) return null
        const file = fileURLToPath(fileURL)
        const from = relative(pages, file).split('\\').join('/')
        // Where a link that leaves the docs points in the repo, for its GitHub address.
        const inRepo = (target) => relative(repo, resolve(root, target)).split('\\').join('/')
        // Markdown outside the docs folder (e.g. a theme's own pages) isn't a docs page.
        if (from.startsWith('..')) return null
        // Read for each page, so the dev server picks up Glossary edits.
        const terms = readGlossary(resolve(root, GLOSSARY))
        return defineMdastPlugin({
            name: 'docs-links',
            text(node) {
                const m = node.value.match(/\[\[[^\]]*\]\]/)
                if (m) throw new Error(`${from}: ${m[0]} is an Obsidian wikilink; run node scripts/convert-wikilinks.mjs on the page`)
            },
            link(node, ctx) {
                const url = node.url
                if (/^[a-z][a-z0-9+.-]*:|^#|^\//i.test(url)) return
                const [rawPath, hash] = url.split('#')
                let path
                try { path = decodeURIComponent(rawPath) } catch {
                    throw new Error(`${from}: the link ${url} has a malformed %-escape; write a literal % as %25`)
                }
                const target = posix.normalize(posix.join(posix.dirname(from), path))
                const tail = hash ? `#${hash}` : ''
                const to = target.startsWith('..') ? github + encodeURI(inRepo(target)) + tail
                    : /\.mdx?$/.test(target) ? `${base}/${slugOf(target)}/${tail}`
                    : github + encodeURI(inRepo(target)) + tail
                ctx.setProperty(node, 'url', to)
                const term = target === GLOSSARY && hash && terms.get(hash)
                if (term) ctx.setProperty(node, 'data', { hProperties: { className: ['glossary-link'], dataTerm: term.name, dataDefinition: term.definition } })
            },
        })
    }
}
