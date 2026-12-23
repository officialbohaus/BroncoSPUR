// The component registry's generated files, built from the component folder
// (Decisions/Component Registration). Used by `npm run gen:components`, the dev-server
// plugin (the index only) and the guard tests, so all three agree exactly.
import { readFileSync } from 'node:fs'
import { readComponentDoc } from './docs.ts'
import { indexSource } from './indexSource.ts'
import { loadComponent } from './load.ts'
import { COMPONENTS_DIR } from './paths.ts'
import { referenceSource } from './reference.ts'
import { scanComponents } from './scan.ts'

/** Every component file under `dir`, with what it says about itself. Throws if the folder breaks the naming rules (the message lists every problem). */
async function loadAll(dir: string, fresh = false) {
    const { files, problems } = scanComponents(dir)
    if (problems.length) throw new Error(`The component folder breaks the naming rules:\n- ${problems.join('\n- ')}`)
    return Promise.all(files.map(async f => ({ ...f, runtime: await loadComponent(f, fresh) })))
}

/** The text of `src/sim/components/index.ts`. Imports every component file, to read its summary and params; `fresh` is `loadComponent`'s. */
export async function generateIndex(dir = COMPONENTS_DIR, fresh = false): Promise<string> {
    return indexSource(await loadAll(dir, fresh))
}

/** The text of the reference sheet. Imports every component file, and reads its doc comment. */
export async function generateReference(dir = COMPONENTS_DIR): Promise<string> {
    const entries = await loadAll(dir)
    return referenceSource(entries.map(e => ({ ...e, doc: readComponentDoc(readFileSync(e.abs, 'utf8'), e.abs) })))
}
