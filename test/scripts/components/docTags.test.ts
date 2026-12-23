// Every component documents itself (Decisions/Component Registration): a summary, a description
// of each param and port, at least one @example that builds and starts, @behavior if it keeps
// state, no unknown tags and no TODO left. The reference sheet and the hover text in circuit
// files are generated from these, so a gap here is a gap there.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { readComponentDoc, type ComponentDoc } from '#root/scripts/components/docs.ts'
import { loadComponent, type ComponentRuntime } from '#root/scripts/components/load.ts'
import { COMPONENTS_DIR } from '#root/scripts/components/paths.ts'
import { scanComponents } from '#root/scripts/components/scan.ts'
import { template } from '#root/scripts/new-component.ts'
import { component, paramProblem, width } from '#src/sim/component.ts'
import { Simulator } from '#src/sim/simulator.ts'

/** Everything a component file leaves out or gets wrong about itself, as messages. */
export function docProblems(type: string, doc: ComponentDoc, runtime: ComponentRuntime): string[] {
    const out: string[] = []
    const ports = [...runtime.inputs, ...runtime.outputs]
    const params = Object.entries(runtime.params)
    if (!runtime.summary) out.push('the summary is empty')
    for (const p of ports) if (!p.about) out.push(`port "${p.name}" has no about`)
    for (const [name, p] of params) {
        if (!p.about) out.push(`param "${name}" has no description`)
        const value = typeof p.default === 'function' ? undefined : p.default
        const problem = value === undefined ? null : paramProblem(name, p, value)
        if (problem) out.push(`the default isn't allowed: ${problem}`)
    }
    if (doc.strayText) out.push('text before the first tag: what the component is goes in summary')
    for (const t of doc.unknownTags) out.push(`unknown tag ${t} (allowed: @example, @behavior, @note)`)
    const text = [runtime.summary, ...params.map(([, p]) => p.about), ...ports.map(p => p.about), ...doc.examples, ...doc.behavior, ...doc.notes].join('\n')
    if (/\bTODO\b/.test(text)) out.push('a TODO is left')

    if (doc.examples.length === 0) out.push('no @example')
    for (const ex of doc.examples) {
        try {
            const entry = new Function(`return (${ex})`)()
            if (entry?.type !== type) out.push(`@example is for type "${entry?.type}", not ${type}: ${ex}`)
            else new Simulator({ version: 1, components: [entry], wires: [] }).start()
        } catch (e) {
            out.push(`@example doesn't build or start: ${e instanceof Error ? e.message : e} (${ex})`)
        }
    }
    if (runtime.stateful && doc.behavior.length === 0) out.push('no @behavior, which is required for a component that keeps state')
    return out
}

const { files } = scanComponents(COMPONENTS_DIR)

describe('every component documents itself', () => {
    test.each(files.map(f => [f.path, f] as const))('%s', async (_, f) => {
        const problems = docProblems(f.type, readComponentDoc(readFileSync(f.abs, 'utf8')), await loadComponent(f))
        expect(problems, `src/sim/components/${f.path}:\n- ${problems.join('\n- ')}`).toEqual([])
    })
})

test('every gap is reported', () => {
    const doc = readComponentDoc('/**\n * Old summary.\n * @port in x\n */\nexport default 1')
    const params = component({ summary: '', params: { width: width('', { default: 0 }) }, build: () => ({ inputs: [], outputs: [], combInputs: [], evaluate: () => ({}) }) }).params
    expect(docProblems('X', doc, { summary: '', params, inputs: [{ name: 'in', width: 1 }], outputs: [], stateful: true })).toEqual([
        'the summary is empty', 'port "in" has no about', 'param "width" has no description',
        `the default isn't allowed: "width" must be a whole number from 1 to 32, not 0.`,
        'text before the first tag: what the component is goes in summary',
        'unknown tag @port (allowed: @example, @behavior, @note)',
        'no @example', 'no @behavior, which is required for a component that keeps state',
    ])
})

describe('the scaffold template', () => {
    test('says everything it has to, and fails only on its TODOs until they are filled in', async () => {
        // A temp folder inside the repo (node_modules is ignored), so the template's #src imports resolve.
        const cache = fileURLToPath(new URL('../../../node_modules/.cache/scaffold/', import.meta.url))
        mkdirSync(cache, { recursive: true })
        const dir = mkdtempSync(cache)
        try {
            const abs = join(dir, 'Shifter.ts')
            writeFileSync(abs, template('Shifter'))
            const runtime = await loadComponent({ type: 'Shifter', category: 'Wiring', path: 'Wiring/Shifter.ts', abs })
            // Its example names a type the library doesn't have yet, so only that and the TODO may fail.
            expect(docProblems('Shifter', readComponentDoc(template('Shifter')), runtime).filter(p => !p.includes('unknown type'))).toEqual(['a TODO is left'])
        } finally {
            rmSync(dir, { recursive: true })
        }
    })
})
