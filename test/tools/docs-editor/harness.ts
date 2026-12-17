// A docs editor server on a temporary docs folder, for the editor's tests: the real routes
// (server/routes.mjs) over HTTP, the browser's API client, and an in-memory storage.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach } from 'vitest'
import { docsFs } from '#root/site/tools/docs-editor/server/docs-fs.mjs'
import { editorRoutes } from '#root/site/tools/docs-editor/server/routes.mjs'
import { sidebarFile } from '#root/site/tools/docs-editor/server/sidebar.mjs'
import { editorApi } from '#root/site/tools/docs-editor/app/api.mjs'
import { openPages } from '#root/site/tools/docs-editor/app/pages.mjs'

export const page = (title: string, body = '') => `---\ntitle: "${title}"\n---\n\n${body}`

/** The site's sidebar groups as they are today, for a test's sidebar.json. */
export const SIDEBAR = ['Decisions', 'Concepts', 'Code', 'UML', 'History', 'Reviews'].map((d) => ({ label: d, directory: d }))

const cleanups: (() => void)[] = []
afterEach(() => { while (cleanups.length) cleanups.pop()!() })

/**
 * A temporary docs folder holding files (path → text; a path ending in / is an empty folder),
 * served by the editor's routes, with its own sidebar.json.
 */
export async function editorOn(files: Record<string, string>) {
    const tmp = mkdtempSync(join(tmpdir(), 'docs-editor-'))
    const root = join(tmp, 'docs')
    mkdirSync(root)
    for (const [path, text] of Object.entries(files)) {
        if (path.endsWith('/')) { mkdirSync(join(root, path), { recursive: true }); continue }
        mkdirSync(dirname(join(root, path)), { recursive: true })
        writeFileSync(join(root, path), text)
    }
    const sidebarJson = join(tmp, 'sidebar.json')
    writeFileSync(sidebarJson, JSON.stringify(SIDEBAR))
    // A file given as ../NAME sits beside the docs folder, standing in for the repo's README or
    // CONTRIBUTING, whose links reach the docs through site/src/content/docs/.
    const others = Object.keys(files).filter((p) => p.startsWith('../')).map((p) => ({ path: p.slice(3), file: join(root, p) }))
    const docs = docsFs(root, { sidebar: sidebarFile(sidebarJson), others, docsPrefix: 'site/src/content/docs/' })
    const drafts = { write: () => ({ url: '/' }), reset() {} }
    const events = { connect: () => {} }
    // drafts and events are stand-ins with only the methods the routes call, not the full types.
    const server: Server = createServer(editorRoutes({ docs, drafts, events } as never))
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
    const { port } = server.address() as { port: number }
    const url = `http://127.0.0.1:${port}/`
    const api = editorApi(fetch, url)
    cleanups.push(() => { server.close(); rmSync(tmp, { recursive: true, force: true }) })

    // Shared by every pages() of a test, as localStorage is by every editor window.
    const store = new Map<string, string>()
    const storage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
        key: (i: number) => [...store.keys()][i] ?? null,
        get length() { return store.size },
    }
    return {
        root,
        url,
        api,
        storage,
        pages: () => openPages({ api, storage }),
        read: (path: string) => readFileSync(join(root, path), 'utf8'),
        exists: (path: string) => existsSync(join(root, path)),
        sidebar: () => JSON.parse(readFileSync(sidebarJson, 'utf8')) as { label: string, directory: string }[],
        write: (path: string, text: string) => writeFileSync(join(root, path), text),
        docs,
    }
}
