// `npm run gen:components`: rewrites the component registry's generated files, the
// index (src/sim/components/index.ts) and the reference sheet
// (site/src/content/docs/Code/Component Reference.md), from the component files. With
// `--index-only`, as the dev server runs it, the reference sheet is left alone.
// See site/src/content/docs/Code/Adding a Component.md.
import { readFileSync, writeFileSync } from 'node:fs'
import { relative } from 'node:path'
import { generateIndex, generateReference } from './components/generate.ts'
import { INDEX_FILE, REFERENCE_FILE, ROOT } from './components/paths.ts'

/** Writes `text` to `file` if it differs, and says what happened. */
function write(file: string, text: string) {
    let old: string | undefined
    try { old = readFileSync(file, 'utf8') } catch { /* new file */ }
    const name = relative(ROOT, file)
    if (old === text) return console.log(`  unchanged  ${name}`)
    writeFileSync(file, text)
    console.log(`  ${old === undefined ? 'created  ' : 'updated  '}  ${name}`)
}

try {
    write(INDEX_FILE, await generateIndex())
    if (!process.argv.includes('--index-only')) write(REFERENCE_FILE, await generateReference())
} catch (e) {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
}
