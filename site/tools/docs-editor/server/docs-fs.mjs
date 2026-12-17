// The docs folder as the editor changes it. Every read and write of a docs page goes through
// here, on a folder passed in, so the tests run it on a temporary folder instead of the docs.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, posix } from 'node:path'

/** A page's path under the docs folder (Code/Testing.md), or null if it leaves it or isn't .md / .mdx. */
export function pagePath(path) {
    const p = posix.normalize(String(path ?? ''))
    return /\.mdx?$/.test(p) && !p.startsWith('..') && !p.startsWith('/') ? p : null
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
 */
export function docsFs(root) {
    const file = (path) => {
        const p = pagePath(path)
        if (!p) throw new DocsError(400, `${path} is not a docs page`)
        return join(root, p)
    }
    const read = (path) => readFileSync(file(path), 'utf8')

    const listPages = (dir, prefix = '') => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? listPages(join(dir, e.name), `${prefix}${e.name}/`)
            : /\.mdx?$/.test(e.name) ? [`${prefix}${e.name}`] : [])

    return {
        root,
        read,
        /** Every page's path, sorted. */
        pages: () => listPages(root).sort(),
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
