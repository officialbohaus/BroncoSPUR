import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll } from 'vitest'

/**
 * A new empty folder for files a test writes and then imports, removed when the tests around
 * the call are done. Call it at the top of a file or in a `describe`, not in a `test`.
 * @param name groups the folders of one test file, e.g. `scaffold`
 */
export function tempFolder(name: string): string {
    // Inside the repo (node_modules is ignored), so the files' #src imports resolve.
    const cache = fileURLToPath(new URL(`../node_modules/.cache/${name}/`, import.meta.url))
    mkdirSync(cache, { recursive: true })
    const dir = mkdtempSync(cache)
    afterAll(() => rmSync(dir, { recursive: true }))
    return dir
}
