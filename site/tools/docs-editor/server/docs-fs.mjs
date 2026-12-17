// The docs folder as the editor changes it. Every read and write of a docs page goes through
// here, on a folder passed in, so the tests run it on a temporary folder instead of the docs.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'

/** A page's path under the docs folder (Code/Testing.md), or null if it leaves it or isn't .md / .mdx. */
export function pagePath(path) {
    const p = posix.normalize(String(path ?? ''))
    return /\.mdx?$/.test(p) && !p.startsWith('..') && !p.startsWith('/') ? p : null
}

/** A folder's path under the docs folder (Code/Guides), or null if it leaves it or has an empty or dotted part. */
export function folderPath(path) {
    const p = String(path ?? '').replace(/\/+$/, '')
    return p && p.split('/').every((part) => part && !part.startsWith('.')) ? p : null
}

/** Whether a page's text has a title in its frontmatter, which Starlight needs to build it. */
export const hasTitle = (text) => /^---\r?\n(?:.*\r?\n)*?title:\s*\S.*\r?\n(?:.*\r?\n)*?---\s*(\r?\n|$)/.test(text)

/** An error the routes turn into an HTTP status. */
export class DocsError extends Error {
    constructor(status, message, data) {
        super(message)
        this.status = status
        this.data = data
    }
}

/**
 * @param {string} root The docs folder.
 * @param {{ sidebar?: ReturnType<import('./sidebar.mjs').sidebarFile> }} [options]
 *   sidebar: kept in step with the top-level folders
 */
export function docsFs(root, { sidebar } = {}) {
    const file = (path) => {
        const p = pagePath(path)
        if (!p) throw new DocsError(400, `${path} is not a docs page`)
        return join(root, p)
    }
    const read = (path) => readFileSync(file(path), 'utf8')
    const folder = (path) => {
        const p = folderPath(path)
        if (!p) throw new DocsError(400, `${path} is not a folder name`)
        return p
    }
    const topLevel = (path) => !path.includes('/')
    // Whether a folder holds any file at all, in it or below it.
    const holdsFiles = (dir) => readdirSync(dir, { withFileTypes: true }).some((e) => !e.isDirectory() || holdsFiles(join(dir, e.name)))

    const list = (dir, prefix = '') => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? [{ folder: `${prefix}${e.name}` }, ...list(join(dir, e.name), `${prefix}${e.name}/`)]
            : /\.mdx?$/.test(e.name) ? [{ page: `${prefix}${e.name}` }] : [])

    return {
        root,
        read,
        /** Every page's path, sorted. */
        pages: () => list(root).flatMap((e) => e.page ?? []).sort(),
        /** Every folder's and page's path, sorted: the explorer's tree. */
        tree() {
            const all = list(root)
            return { folders: all.flatMap((e) => e.folder ?? []).sort(), pages: all.flatMap((e) => e.page ?? []).sort() }
        },
        /** Creates a page; refuses one that exists or has no title. */
        create(path, text) {
            if (!hasTitle(text)) throw new DocsError(422, 'The page needs a title: line in its frontmatter.')
            const f = file(path)
            if (existsSync(f)) throw new DocsError(409, `${path} already exists.`)
            if (!existsSync(dirname(f))) throw new DocsError(404, `There's no folder ${posix.dirname(path)}.`)
            writeFileSync(f, text, { flag: 'wx' })
            return { base: text }
        },
        /** Creates a folder; a new top-level folder gets a sidebar group. */
        mkdir(path) {
            const p = folder(path)
            if (existsSync(join(root, p))) throw new DocsError(409, `${p} already exists.`)
            if (!existsSync(join(root, posix.dirname(p)))) throw new DocsError(404, `There's no folder ${posix.dirname(p)}.`)
            mkdirSync(join(root, p))
            if (topLevel(p)) sidebar?.add(p)
            return {}
        },
        /** Deletes a page, or a folder with no files in it; a top-level folder takes its sidebar group. */
        remove(path) {
            if (pagePath(path)) {
                rmSync(file(path))
                return {}
            }
            const p = folder(path)
            const dir = join(root, p)
            if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new DocsError(404, `There's no ${p}.`)
            if (holdsFiles(dir)) throw new DocsError(409, `${p} still holds files: delete or move them first.`)
            rmSync(dir, { recursive: true })
            if (topLevel(p)) sidebar?.remove(p)
            return {}
        },
        /**
         * Writes text to an existing page, if the file still holds base (the text the editor
         * loaded). A file that changed since is refused with its text, unless force.
         * @returns {{ base: string }} the page's new text, the editor's next base
         */
        save(path, text, base, { force = false } = {}) {
            if (!hasTitle(text)) throw new DocsError(422, 'The page needs a title: line in its frontmatter.')
            const disk = read(path)
            if (!force && disk !== base) throw new DocsError(409, `${path} changed on disk since you loaded it.`, { disk })
            writeFileSync(file(path), text)
            return { base: text }
        },
    }
}
