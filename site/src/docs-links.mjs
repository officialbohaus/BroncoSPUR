// Markdown plugin (Sätteri, Astro's processor): makes the docs' file links work on the site.
//
// - A link to another page (../Decisions/Live%20Edit.md#why) becomes its address.
// - A link out of the docs (../../src/sim/simulator.ts) opens the file on GitHub.
// - A link to another file in the docs (the proposal PDF) opens it on GitHub, which shows it.
// - A [[wikilink]] left in prose fails the build: run scripts/convert-wikilinks.mjs on the page.
// The links validator checks the results afterwards, anchors included.
import { defineMdastPlugin } from 'satteri'
import { posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { slugOf } from './slug.mjs'

const GITHUB = 'https://github.com/officialbohaus/BroncoSPUR/blob/main/'

export default function docsLinks({ docsDir, base }) {
    const root = resolve(docsDir)
    const repo = resolve(root, '../../../..')
    return ({ fileURL }) => {
        if (!fileURL) return null
        const file = fileURLToPath(fileURL)
        const from = relative(root, file).split('\\').join('/')
        // Where a link that leaves the docs points in the repo, for its GitHub address.
        const inRepo = (target) => relative(repo, resolve(root, target)).split('\\').join('/')
        if (from.startsWith('..')) return null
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
                const target = posix.normalize(posix.join(posix.dirname(from), decodeURIComponent(rawPath)))
                const tail = hash ? `#${hash}` : ''
                const to = target.startsWith('..') ? GITHUB + encodeURI(inRepo(target)) + tail
                    : target.endsWith('.md') ? `${base}/${slugOf(target)}/${tail}`
                    : GITHUB + encodeURI(inRepo(target))
                ctx.setProperty(node, 'url', to)
            },
        })
    }
}
