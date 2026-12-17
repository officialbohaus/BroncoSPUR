// A docs editor server on a temporary docs folder, for the editor's tests: the real routes
// (server/routes.mjs) over HTTP, the browser's API client, and an in-memory storage.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach } from 'vitest'
import { docsFs } from '#root/site/tools/docs-editor/server/docs-fs.mjs'
import { editorRoutes } from '#root/site/tools/docs-editor/server/routes.mjs'
import { editorApi } from '#root/site/tools/docs-editor/app/api.mjs'
import { openPages } from '#root/site/tools/docs-editor/app/pages.mjs'

export const page = (title: string, body = '') => `---\ntitle: "${title}"\n---\n\n${body}`

const cleanups: (() => void)[] = []
afterEach(() => { while (cleanups.length) cleanups.pop()!() })

/** A temporary docs folder holding files (path → text), served by the editor's routes. */
export async function editorOn(files: Record<string, string>) {
    const root = mkdtempSync(join(tmpdir(), 'docs-editor-'))
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(join(root, path)), { recursive: true })
        writeFileSync(join(root, path), text)
    }
    const docs = docsFs(root)
    const drafts = { write: () => ({ url: '/' }), reset() {} }
    const events = { connect: () => {} }
    const server: Server = createServer(editorRoutes({ docs, drafts, events } as never))
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
    const { port } = server.address() as { port: number }
    const api = editorApi(fetch, `http://127.0.0.1:${port}/`)
    cleanups.push(() => { server.close(); rmSync(root, { recursive: true, force: true }) })

    const store = new Map<string, string>()
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
    return {
        root,
        api,
        storage,
        pages: () => openPages({ api, storage }),
        read: (path: string) => readFileSync(join(root, path), 'utf8'),
        write: (path: string, text: string) => writeFileSync(join(root, path), text),
    }
}
