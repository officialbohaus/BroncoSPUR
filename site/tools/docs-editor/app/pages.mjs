// The pages open in the editor: each page's text, and its base, the file's text as loaded or
// last saved. A page is unsaved while its text differs from its base. Kept in storage
// (localStorage in the browser), so unsaved pages survive a reload. No DOM: the tests drive it.
//
// A change on disk (onDisk) reloads a page with nothing unsaved; one with unsaved text is marked
// with the file's new text in disk, until loadTheirs or keepMine settles it.

/** The scratch page: a draft that's never saved, only turned into a new page. */
export const SCRATCH = 'Scratch.mdx'

/**
 * A new page's text: the body with title set in its frontmatter (added if it has none).
 * Quotes keep a title with a colon or # valid YAML.
 */
export function newPageText(title, body = '') {
    const line = `title: ${JSON.stringify(title)}`
    const m = body.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(\r?\n|$)/)
    if (!m) return `---\n${line}\n---\n\n${body}`
    const fields = /^title:.*$/m.test(m[1]) ? m[1].replace(/^title:.*$/m, line) : `${line}\n${m[1]}`
    return `---\n${fields}\n---${m[2]}${body.slice(m[0].length)}`
}

/**
 * @typedef {{ path: string, text: string, base: string, disk?: string }} Page
 *   disk: the file's text, when it changed on disk while the page had unsaved text
 * @typedef {{ read(path: string): Promise<string>, save(path: string, text: string, base: string, force?: boolean): Promise<{ base: string }>, create(path: string, text: string): Promise<{ base: string }>, remove(path: string): Promise<unknown> }} Api
 */

/**
 * @param {{ api: Api, storage?: Pick<Storage, 'getItem' | 'setItem'>, key?: string }} options
 */
export function openPages({ api, storage, key = 'docs-editor' }) {
    /** @type {Map<string, Page>} */
    const pages = new Map()
    let active = SCRATCH
    const listeners = new Set()

    const saved = JSON.parse(storage?.getItem(key) ?? 'null')
    for (const p of saved?.pages ?? []) pages.set(p.path, p)
    if (!pages.has(SCRATCH)) pages.set(SCRATCH, { path: SCRATCH, text: '', base: '' })
    if (saved?.active && pages.has(saved.active)) active = saved.active

    const unsaved = (p) => !!p && p.path !== SCRATCH && p.text !== p.base
    // Only what can't be read back from disk is kept: unsaved pages and the scratch page.
    const persist = () => storage?.setItem(key, JSON.stringify({
        active,
        pages: [...pages.values()].filter((p) => p.path === SCRATCH || unsaved(p) || p.disk !== undefined),
    }))
    const changed = () => { persist(); for (const fn of listeners) fn() }
    const page = (path) => {
        const p = pages.get(path)
        if (!p) throw new Error(`${path} isn't open`)
        return p
    }

    return {
        get active() { return active },
        get: (path) => pages.get(path),
        list: () => [...pages.values()],
        isUnsaved: (path) => unsaved(pages.get(path)),
        unsavedPaths: () => [...pages.values()].filter(unsaved).map((p) => p.path),
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },

        /** Makes a page the active one, reading it from disk the first time. */
        async open(path) {
            if (!pages.has(path)) {
                const text = await api.read(path)
                pages.set(path, { path, text, base: text })
            }
            active = path
            changed()
            return page(path)
        },

        /**
         * Creates a page on disk and opens it. From the scratch page, its text becomes the
         * page's body and the scratch page empties.
         */
        async create(path, title, { fromScratch = false } = {}) {
            const scratch = page(SCRATCH)
            const text = newPageText(title, fromScratch ? scratch.text : '')
            const { base } = await api.create(path, text)
            pages.set(path, { path, text: base, base })
            if (fromScratch) scratch.text = scratch.base = ''
            active = path
            changed()
            return page(path)
        },

        /** Deletes a page on disk, and forgets it here, unsaved text and all. */
        async remove(path) {
            await api.remove(path)
            this.forget(path)
        },

        /** Forgets a page that's gone (deleted here or on disk); the scratch page becomes active if it was. */
        forget(path) {
            if (!pages.delete(path)) return
            if (active === path) active = SCRATCH
            changed()
        },

        edit(path, text) {
            page(path).text = text
            changed()
        },

        /**
         * Saves a page. A page that changed on disk is refused, unless force.
         * @returns {Promise<'saved' | 'unchanged' | 'conflict'>}
         */
        async save(path, { force = false } = {}) {
            const p = page(path)
            if (path === SCRATCH) throw new Error('The scratch page is never saved: make it a new page.')
            if (!unsaved(p) && !force) return 'unchanged'
            try {
                p.base = (await api.save(path, p.text, p.base, force)).base
                delete p.disk
                changed()
                return 'saved'
            } catch (err) {
                if (err?.status !== 409) throw err
                p.disk = err.data.disk
                changed()
                return 'conflict'
            }
        },

        /** Saves every unsaved page that didn't change on disk; names the ones it skipped. */
        async saveAll() {
            const saved = [], skipped = []
            for (const path of this.unsavedPaths()) {
                if (pages.get(path).disk !== undefined) { skipped.push(path); continue }
                ;(await this.save(path)) === 'conflict' ? skipped.push(path) : saved.push(path)
            }
            return { saved, skipped }
        },

        /**
         * A file's text changed on disk. A page with nothing unsaved takes the new text;
         * one with unsaved text keeps it and is marked.
         * @returns {'reloaded' | 'conflict' | 'ignored'}
         */
        onDisk(path, text) {
            const p = pages.get(path)
            if (!p || text === p.base) return 'ignored'
            if (!unsaved(p)) {
                p.text = p.base = text
                delete p.disk
                changed()
                return 'reloaded'
            }
            p.disk = text
            changed()
            return 'conflict'
        },

        /** Drops the page's unsaved text for the file's. */
        loadTheirs(path) {
            const p = page(path)
            p.text = p.base = p.disk ?? p.base
            delete p.disk
            changed()
        },

        /** Keeps the page's text; its next save overwrites the file. */
        keepMine(path) {
            const p = page(path)
            if (p.disk !== undefined) p.base = p.disk
            delete p.disk
            changed()
        },
    }
}
