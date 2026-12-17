// The docs editor's dev-server side, as an Astro integration:
//
//   GET /editor/…    the editor page and its scripts, from app/ and shared/
//   /__editor/…      the routes the editor calls (routes.mjs)
//
// The editor page is plain files, not an Astro page: Astro reloads every page it serves when a
// draft changes, and the editor must keep its text, cursor and undo while the preview reloads.
// Its scripts still load through Vite (/@fs/…), so their imports resolve from site/node_modules.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DOCS_DIR } from '../../../src/docs-pipeline.mjs'
import { docsFs } from './docs-fs.mjs'
import { drafts as makeDrafts } from './drafts.mjs'
import { docsEvents } from './events.mjs'
import { sidebarFile } from './sidebar.mjs'
import { editorRoutes, requestUrl } from './routes.mjs'

export { DRAFTS_DIR } from './drafts.mjs'
const TOOL_DIR = fileURLToPath(new URL('..', import.meta.url))
const REPO_DIR = fileURLToPath(new URL('../../../../', import.meta.url))
// Files outside the docs whose links into them a rename also fixes.
const OTHERS = ['README.md', 'CONTRIBUTING.md'].map((path) => ({ path, file: join(REPO_DIR, path) }))

export default function editorServer() {
    const drafts = makeDrafts()
    return {
        name: 'docs-editor-server',
        hooks: {
            // Each start begins clean: drafts from an earlier run would linger in the preview's sidebar.
            'astro:config:setup': () => drafts.reset(),
            'astro:server:setup': ({ server }) => {
                const docs = docsFs(DOCS_DIR, { sidebar: sidebarFile(), others: OTHERS, docsPrefix: 'site/src/content/docs/' })
                const events = docsEvents(DOCS_DIR, server.watcher)
                server.middlewares.use((req, res, next) => {
                    const { pathname } = requestUrl(req)
                    // The editor tool serves nothing at /, so the address the dev server prints opens the editor.
                    if (pathname === '/') { res.statusCode = 302; res.setHeader('location', '/editor/'); return res.end() }
                    if (pathname !== '/editor/') return next()
                    // The page's script tag points at the editor's folder through Vite's /@fs/ prefix.
                    const html = readFileSync(join(TOOL_DIR, 'app/index.html'), 'utf8').replaceAll('%TOOL%', `/@fs${TOOL_DIR.replace(/\/$/, '')}`)
                    res.setHeader('content-type', 'text/html; charset=utf-8')
                    res.end(html)
                })
                server.middlewares.use('/__editor', editorRoutes({ docs, drafts, events }))
            },
        },
    }
}
