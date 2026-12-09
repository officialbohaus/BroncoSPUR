// The component registry's generated files, built from the component folder
// (Decisions/Component Registration). Used by `npm run gen:components`, the dev-server
// plugin (the index only) and the guard tests, so all three agree exactly.
import { readFileSync } from 'node:fs'
import { readComponentDoc } from './docs.ts'
import { indexSource } from './indexSource.ts'
import { loadComponent } from './load.ts'
import { COMPONENTS_DIR } from './paths.ts'
import { referenceSource } from './reference.ts'
import { scanComponents, type ComponentFile } from './scan.ts'

/** A component file with its documentation read. */
const withDoc = (f: ComponentFile) => ({ ...f, doc: readComponentDoc(readFileSync(f.abs, 'utf8'), f.abs) })

/**
 * The text of `src/sim/components/index.ts`, from the files and their doc comments.
 * Syntax only: nothing is imported, so it's safe to call from the dev server.
 * Throws if the folder breaks the naming rules (the message lists every problem).
 */
export function generateIndex(dir = COMPONENTS_DIR): string {
    const { files, problems } = scanComponents(dir)
    if (problems.length) throw new Error(`The component folder breaks the naming rules:\n- ${problems.join('\n- ')}`)
    return indexSource(files.map(withDoc))
}

/** The text of the reference sheet. Imports every component file, to read its ports. */
export async function generateReference(dir = COMPONENTS_DIR): Promise<string> {
    const { files, problems } = scanComponents(dir)
    if (problems.length) throw new Error(`The component folder breaks the naming rules:\n- ${problems.join('\n- ')}`)
    const entries = await Promise.all(files.map(async f => ({ ...withDoc(f), runtime: await loadComponent(f) })))
    return referenceSource(entries)
}
