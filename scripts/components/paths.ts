// Where the component registry's files live, as absolute paths.
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'

/** The repository root. */
export const ROOT = fileURLToPath(new URL('../../', import.meta.url))
/** The folder of component files: one component per file, in category folders. */
export const COMPONENTS_DIR = join(ROOT, 'src/sim/components')
/** The generated index the sim's library re-exports. */
export const INDEX_FILE = join(COMPONENTS_DIR, 'index.ts')
/** The repository on GitHub, from package.json's repository field. */
export const REPO_URL: string = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).repository.url
/** The generated reference sheet. */
export const REFERENCE_FILE = join(ROOT, 'site/src/content/docs/Code/Component Reference.md')
/** The script that writes both. */
export const GEN_SCRIPT = join(ROOT, 'scripts/gen-components.ts')
/** The command that regenerates both, for messages. */
export const GEN_COMMAND = 'npm run gen:components'
