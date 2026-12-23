// Guard tests for the component registry (Decisions/Component Registration): the
// folder follows the rules, the generated files are up to date, and every component
// file loads and builds.
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { generateIndex, generateReference } from '#root/scripts/components/generate.ts'
import { loadComponent } from '#root/scripts/components/load.ts'
import { COMPONENTS_DIR, GEN_COMMAND, INDEX_FILE, REFERENCE_FILE } from '#root/scripts/components/paths.ts'
import { scanComponents } from '#root/scripts/components/scan.ts'
import { categories, components } from '#src/sim/components/index.ts'

const { files, problems } = scanComponents(COMPONENTS_DIR)

describe('the component folder', () => {
    test('follows the naming rules', () => {
        expect(problems, problems.join('\n')).toEqual([])
    })

    test('every file default-exports a component that builds with default params', async () => {
        for (const f of files) await expect(loadComponent(f), f.path).resolves.toBeDefined()
    })
})

describe('the generated files are up to date', () => {
    test(`src/sim/components/index.ts (run \`${GEN_COMMAND}\`)`, async () => {
        expect(readFileSync(INDEX_FILE, 'utf8') === await generateIndex(), `src/sim/components/index.ts is out of date: run \`${GEN_COMMAND}\``).toBe(true)
    })

    test(`site/src/content/docs/Code/Component Reference.md (run \`${GEN_COMMAND}\`)`, async () => {
        expect(readFileSync(REFERENCE_FILE, 'utf8') === await generateReference(), `The component reference is out of date: run \`${GEN_COMMAND}\``).toBe(true)
    })

    test('the index registers exactly the files, in their categories', () => {
        expect(Object.keys(components).sort()).toEqual(files.map(f => f.type).sort())
        expect(categories).toEqual(Object.fromEntries(files.map(f => [f.type, f.category])))
    })
})
