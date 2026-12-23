// `npm run new:component <Name> [Category]`: starts a component file from a template,
// with everything it has to say about itself present as a TODO (Decisions/Component Registration).
// The category is written as the reference shows it (`Logic-Gates` is
// components/Logic/Gates/). With none, the file goes into Uncategorized. A category that
// doesn't exist yet is created only after asking; with no terminal to ask in, the file
// goes into Uncategorized with a warning. See site/src/content/docs/Code/Adding a Component.md.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { generateIndex } from './components/generate.ts'
import { COMPONENTS_DIR, GEN_COMMAND, INDEX_FILE, ROOT } from './components/paths.ts'
import { categoryPath, existingCategories, PASCAL, scanComponents, UNCATEGORIZED } from './components/scan.ts'

/** The new file's text: a minimal one-input, one-output component, docs to fill in. */
export function template(type: string): string {
    const id = type[0].toLowerCase() + type.slice(1)
    return `import { component, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @example { id: '${id}', type: '${type}', params: { width: 32 } }
 * @behavior TODO: what happens on the clock edge. Required if it keeps state (initState); otherwise delete this tag.
 * @note TODO: anything else worth knowing, or delete this tag.
 */
export default component({
    summary: 'TODO: what ${type} is and does, in a sentence or two.',
    params: {
        width: width('TODO: what width sets.'),
    },
    build: ({ width }): ComponentDef => ({
        inputs: [{ name: 'in', width, about: 'TODO: what this input carries.' }],
        outputs: [{ name: 'out', width, about: 'TODO: what this output carries.' }],
        combInputs: ['in'],
        evaluate: ({ in: v }) => ({ out: v }),
    }),
})
`
}

const fail = (msg: string): never => {
    console.error(msg)
    process.exit(1)
}

/** Asks a yes/no question on the terminal; undefined when there's no terminal to ask in. */
async function confirm(question: string): Promise<boolean | undefined> {
    if (!process.stdin.isTTY) return undefined
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    try {
        return /^y(es)?$/i.test((await rl.question(`${question} [y/N] `)).trim())
    } finally {
        rl.close()
    }
}

async function main() {
    const [type, requested, ...extra] = process.argv.slice(2)
    if (!type || extra.length) fail('Usage: npm run new:component <Name> [Category]\n  e.g. npm run new:component Shifter Wiring')
    if (!PASCAL.test(type)) fail(`"${type}" isn't a valid type name: use PascalCase letters and digits, e.g. ShiftLeft2.`)
    const taken = scanComponents(COMPONENTS_DIR).files.find(f => f.type === type)
    if (taken) fail(`${type} already exists: src/sim/components/${taken.path}. Type names are unique across all categories.`)

    let category = requested ?? UNCATEGORIZED
    if (!category.split('-').every(part => PASCAL.test(part)))
        fail(`"${category}" isn't a valid category: PascalCase names, joined with hyphens for nesting, e.g. Logic-Gates.`)
    const categories = existingCategories(COMPONENTS_DIR)
    if (category !== UNCATEGORIZED && !categories.includes(category)) {
        const answer = await confirm(`Category "${category}" doesn't exist (there's ${categories.join(', ')}). Create it?`)
        if (answer === undefined) {
            console.warn(`warning: category "${category}" doesn't exist, and there's no terminal to ask about creating it, so ${type} goes into ${UNCATEGORIZED}. Move the file once the category exists.`)
            category = UNCATEGORIZED
        } else if (!answer) {
            fail('Nothing created.')
        }
    }

    // Generating the index runs every component file, so one that doesn't load has to stop this before anything is written.
    try {
        await generateIndex()
    } catch (e) {
        fail(`Nothing created. ${e instanceof Error ? e.message : e}\nFix that, then run this again.`)
    }

    const folder = join(COMPONENTS_DIR, categoryPath(category))
    mkdirSync(folder, { recursive: true })
    const file = join(folder, `${type}.ts`)
    if (existsSync(file)) fail(`${relative(ROOT, file)} already exists.`)
    writeFileSync(file, template(type))
    writeFileSync(INDEX_FILE, await generateIndex())

    console.log(`Created ${relative(ROOT, file)} (category ${category}), and registered it in src/sim/components/index.ts.

Next:
  1. Write build, and replace every TODO (the tests fail while any is left).
     With a clock, it needs clockUses. If an output ignores some inputs depending on their values, add
     outputUses. If any outputs are control signals, list them in controlOutputs.
  2. Add how it's drawn to src/ui/canvas/registry.ts (form, ports by side).
  3. Run \`${GEN_COMMAND}\` to update the reference sheet, then \`npx vitest run\`.
See site/src/content/docs/Code/Adding a Component.md.`)
}

if (import.meta.main) await main()
