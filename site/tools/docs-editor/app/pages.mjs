// The pages open in the editor: each page's text, and its base, the file's text as loaded or
// last saved. A page is unsaved while its text differs from its base. Kept in storage
// (localStorage in the browser), so unsaved pages survive a reload. No DOM: the tests drive it.
//
// A change on disk (onDisk) reloads a page with nothing unsaved; one with unsaved text is marked
// with the file's new text in disk, until loadTheirs or keepMine settles it.

/** The scratch page: a draft that's never saved, only turned into a new page. */
export const SCRATCH = 'Scratch.mdx'

/**
 * @typedef {{ path: string, text: string, base: string, disk?: string }} Page
 *   disk: the file's text, when it changed on disk while the page had unsaved text
 * @typedef {{ read(path: string): Promise<string>, save(path: string, text: string, base: string, force?: boolean): Promise<{ base: string }> }} Api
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
