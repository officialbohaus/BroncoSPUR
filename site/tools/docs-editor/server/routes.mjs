// The editor's HTTP routes under /__editor/, a thin layer over docs-fs and drafts:
//
//   GET  pages                         every docs page's path
//   GET  tree                          { folders, pages, broken }: the explorer's tree and broken links
//   POST page {path, text}             creates a page: 409 if it exists, 422 no title
//   POST folder {path}                 creates a folder (and a sidebar group at the top level)
//   DELETE entry?path                  deletes a page, or a folder holding no files
//   POST rename {from, to}             renames a page or folder: { linkers } files linking to it
//   POST relink {from, to, skip}       fixes those links on disk, but in skip: { updated }
//   GET  page?path                     a page's text
//   PUT  page {path, text, base, force} saves it: 200 { base }, 409 { disk } changed on disk, 422 no title
//   POST draft {path, text}            writes the preview's draft: { url }
//   GET  events                        live notices of changes in the docs folder (events.mjs)
import { DocsError } from './docs-fs.mjs'

// A body that isn't JSON is refused with a 400, rather than thrown inside the stream's listener.
const readBody = (req) => new Promise((ok, fail) => {
    let data = ''
    req.on('data', (c) => { data += c })
    req.on('end', () => {
        try { ok(data ? JSON.parse(data) : {}) } catch { fail(new DocsError(400, 'The request body is not JSON.')) }
    })
    req.on('error', fail)
})

/** A request's URL. req.url holds only the path and query, so any origin serves as the base. */
export const requestUrl = (req) => new URL(req.url, 'http://x')

const send = (res, status, body) => {
    res.statusCode = status
    const text = typeof body === 'string'
    res.setHeader('content-type', text ? 'text/plain; charset=utf-8' : 'application/json')
    res.end(text ? body : JSON.stringify(body))
}

/**
 * @param {{ docs: ReturnType<import('./docs-fs.mjs').docsFs>, drafts: ReturnType<import('./drafts.mjs').drafts>, events: ReturnType<import('./events.mjs').docsEvents> }} parts
 * @returns a connect middleware, mounted at /__editor
 */
export function editorRoutes({ docs, drafts, events }) {
    const routes = {
        'GET pages': () => docs.pages(),
        'GET tree': () => docs.tree(),
        'GET page': ({ query }) => docs.read(query.get('path')),
        'POST page': ({ body }) => docs.create(body.path, body.text),
        'POST folder': ({ body }) => docs.mkdir(body.path),
        'DELETE entry': ({ query }) => docs.remove(query.get('path')),
        'POST rename': ({ body }) => docs.rename(body.from, body.to),
        'POST relink': ({ body }) => docs.relink(body.from, body.to, body.skip ?? []),
        'PUT page': ({ body }) => docs.save(body.path, body.text, body.base, { force: body.force }),
        'POST draft': ({ body }) => drafts.write(body.path, body.text),
    }
    return async (req, res) => {
        const url = requestUrl(req)
        const name = url.pathname.replace(/^\//, '')
        if (req.method === 'GET' && name === 'events') return events.connect(req, res)
        const route = routes[`${req.method} ${name}`]
        if (!route) return send(res, 404, 'unknown editor route')
        try {
            const body = req.method === 'GET' ? {} : await readBody(req)
            send(res, 200, (await route({ query: url.searchParams, body })) ?? {})
        } catch (err) {
            if (err instanceof DocsError) return send(res, err.status, { error: err.message, ...err.data })
            if (err?.code === 'ENOENT') return send(res, 404, { error: 'No such page.' })
            send(res, 500, { error: String(err?.message ?? err) })
        }
    }
}
