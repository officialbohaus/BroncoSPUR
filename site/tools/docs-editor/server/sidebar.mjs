// The docs site's top-level sidebar groups, in site/src/sidebar.json: [{ label, directory, collapsed? }].
// The editor adds a group for a new top-level folder, renames one with its folder, and removes
// one with its folder. A new group goes before History and Reviews, so those stay last.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const SIDEBAR_FILE = fileURLToPath(new URL('../../../src/sidebar.json', import.meta.url))
const LAST = ['History', 'Reviews']

/** @param {string} file The sidebar.json to keep. */
export function sidebarFile(file = SIDEBAR_FILE) {
    const read = () => JSON.parse(readFileSync(file, 'utf8'))
    // Each group on one line ({ "label": …, "directory": … }), so the file stays easy to read and edit by hand.
    const write = (groups) => writeFileSync(file, JSON.stringify(groups, null, 2).replace(/\{\n\s+("label".*?)\n\s+\}/gs, (_, inner) => `{ ${inner.replace(/\n\s+/g, ' ')} }`) + '\n')
    return {
        read,
        add(directory) {
            const groups = read()
            if (groups.some((g) => g.directory === directory)) return
            const at = groups.findIndex((g) => LAST.includes(g.directory))
            groups.splice(at < 0 ? groups.length : at, 0, { label: directory, directory })
            write(groups)
        },
        rename(from, to) {
            const groups = read()
            const g = groups.find((g) => g.directory === from)
            if (!g) return
            // A label that was the folder's name follows it; one written by hand is kept.
            if (g.label === from) g.label = to
            g.directory = to
            write(groups)
        },
        remove(directory) {
            const groups = read()
            const kept = groups.filter((g) => g.directory !== directory)
            if (kept.length !== groups.length) write(kept)
        },
    }
}
