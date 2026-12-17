// The editor's dev-server routes, added through an Astro integration's server hook:
//
//   GET  /editor/…                   the editor page and its scripts, from app/
//   GET  /__editor/pages             the site's docs pages, as paths under src/content/docs
//   GET  /__editor/page?path=…       one page's Markdown
//   POST /__editor/draft {path,text} writes the draft the preview shows; answers { url }
//
// The draft goes to the same path under this project's src/content/docs as the page it came
// from, so its relative links and the Glossary's cards render as they do on the site.
// The editor page is plain files, not an Astro page: Astro reloads every page it serves when
// a draft changes, and the editor must keep its text, cursor and undo while the preview reloads.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { slugOf } from '../../../src/slug.mjs'
import { DOCS_DIR } from '../../../src/docs-pipeline.mjs'

export const DRAFTS_DIR = fileURLToPath(new URL('../src/content/docs/', import.meta.url))
const APP_DIR = fileURLToPath(new URL('../app/', import.meta.url))
const APP_TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' }

/** A path under a docs folder, or null if it leaves it or isn't a Markdown page. */
const pagePath = (path) => {
    const p = posix.normalize(String(path ?? ''))
    return /\.mdx?$/.test(p) && !p.startsWith('..') && !p.startsWith('/') ? p : null
}

const listPages = (dir, prefix = '') => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listPages(join(dir, e.name), `${prefix}${e.name}/`)
        : /\.mdx?$/.test(e.name) ? [`${prefix}${e.name}`] : [])

// Starlight needs a title; a draft without frontmatter is titled after its file.
const withTitle = (path, text) => /^---\r?\n/.test(text) ? text
    : `---\ntitle: ${posix.basename(path).replace(/\.mdx?$/, '')}\n---\n\n${text}`

const send = (res, status, body, type) => {
    res.statusCode = status
    res.setHeader('content-type', type ?? (typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json'))
    res.end(typeof body === 'string' ? body : JSON.stringify(body))
}

const readBody = (req) => new Promise((ok, fail) => {
    let data = ''
    req.on('data', (c) => { data += c })
    req.on('end', () => ok(data))
    req.on('error', fail)
})

export default function editorServer() {
    // The draft written last, so switching pages removes the old one from the preview site.
    let current = null
    return {
        name: 'docs-editor-server',
        hooks: {
            'astro:config:setup': () => {
                // Each start begins clean: drafts from an earlier run would linger in the preview's sidebar.
                rmSync(DRAFTS_DIR, { recursive: true, force: true })
                mkdirSync(DRAFTS_DIR, { recursive: true })
                // A first draft, so Starlight doesn't warn about an empty docs collection.
                writeFileSync(join(DRAFTS_DIR, 'Scratch.mdx'), withTitle('Scratch.mdx', ''))
            },
            'astro:server:setup': ({ server }) => {
                server.middlewares.use((req, res, next) => {
                    const { pathname } = new URL(req.url, 'http://x')
                    if (pathname === '/') { res.statusCode = 302; res.setHeader('location', '/editor/'); return res.end() }
                    const m = pathname.match(/^\/editor\/([\w-]*(\.\w+)?)$/)
                    if (!m) return next()
                    const file = m[1] || 'index.html'
                    const type = APP_TYPES[posix.extname(file)]
                    if (!type) return send(res, 404, 'not found')
                    try { send(res, 200, readFileSync(join(APP_DIR, file), 'utf8'), `${type}; charset=utf-8`) } catch { send(res, 404, 'not found') }
                })
                server.middlewares.use('/__editor', async (req, res) => {
                    const url = new URL(req.url, 'http://x')
                    try {
                        if (req.method === 'GET' && url.pathname === '/pages') return send(res, 200, listPages(DOCS_DIR).sort())
                        if (req.method === 'GET' && url.pathname === '/page') {
                            const path = pagePath(url.searchParams.get('path'))
                            if (!path) return send(res, 400, 'not a docs page')
                            return send(res, 200, readFileSync(join(DOCS_DIR, path), 'utf8'))
                        }
                        if (req.method === 'POST' && url.pathname === '/draft') {
                            const { path: raw, text } = JSON.parse(await readBody(req))
                            const path = pagePath(raw)
                            if (!path || typeof text !== 'string') return send(res, 400, 'needs a .md or .mdx path and text')
                            if (current && current !== path) rmSync(join(DRAFTS_DIR, current), { force: true })
                            const file = join(DRAFTS_DIR, path)
                            const draft = withTitle(path, text)
                            mkdirSync(dirname(file), { recursive: true })
                            // An unchanged draft isn't rewritten: each write reloads the preview.
                            let same = false
                            try { same = readFileSync(file, 'utf8') === draft } catch {}
                            if (!same) writeFileSync(file, draft)
                            current = path
                            return send(res, 200, { url: `/${slugOf(path)}/` })
                        }
                        send(res, 404, 'unknown editor route')
                    } catch (err) {
                        send(res, 500, String(err?.message ?? err))
                    }
                })
            },
        },
    }
}
