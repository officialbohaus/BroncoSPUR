// Calls to the dev server's /__editor/ routes (server/routes.mjs). A failed call throws an
// ApiError carrying the status and the server's answer, such as { disk } for a 409.

export class ApiError extends Error {
    constructor(status, data) {
        super(data?.error ?? `HTTP ${status}`)
        this.status = status
        this.data = data
    }
}

/** @param {typeof fetch} [http] */
export function editorApi(http = fetch, base = '/__editor/') {
    const call = async (method, name, body) => {
        const res = await http(base + name, {
            method,
            headers: body ? { 'content-type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined,
        })
        const type = res.headers.get('content-type') ?? ''
        const data = type.includes('json') ? await res.json() : await res.text()
        if (!res.ok) throw new ApiError(res.status, typeof data === 'string' ? { error: data } : data)
        return data
    }
    return {
        pages: () => call('GET', 'pages'),
        tree: () => call('GET', 'tree'),
        create: (path, text) => call('POST', 'page', { path, text }),
        mkdir: (path) => call('POST', 'folder', { path }),
        remove: (path) => call('DELETE', `entry?path=${encodeURIComponent(path)}`),
        rename: (from, to) => call('POST', 'rename', { from, to }),
        relink: (from, to, skip) => call('POST', 'relink', { from, to, skip }),
        read: (path) => call('GET', `page?path=${encodeURIComponent(path)}`),
        save: (path, text, base, force = false) => call('PUT', 'page', { path, text, base, force }),
        draft: (path, text) => call('POST', 'draft', { path, text }),
    }
}
