// Live notices of changes in the docs folder, sent to each open editor as server-sent events:
// { kind: 'change' | 'add' | 'remove' | 'addDir' | 'removeDir', path }, path under the docs folder.
import { relative, sep } from 'node:path'

const KINDS = { change: 'change', add: 'add', unlink: 'remove', addDir: 'addDir', unlinkDir: 'removeDir' }

/**
 * @param {string} root The docs folder.
 * @param {import('vite').FSWatcher} watcher The dev server's file watcher.
 */
export function docsEvents(root, watcher) {
    const clients = new Set()
    watcher.add(root)
    watcher.on('all', (event, file) => {
        const kind = KINDS[event]
        const path = relative(root, file).split(sep).join('/')
        if (!kind || !path || path.startsWith('..')) return
        const message = `data: ${JSON.stringify({ kind, path })}\n\n`
        for (const res of clients) res.write(message)
    })
    return {
        /** Keeps a request open as an event stream. */
        connect(req, res) {
            res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' })
            res.write(': connected\n\n')
            clients.add(res)
            req.on('close', () => clients.delete(res))
        },
    }
}
