// Every component documents itself (Decisions/Component Registration): a summary, an
// @param per param, an @port per port, at least one @example that builds and starts, @behavior if
// it keeps state, no unknown tags and no TODO left. The reference sheet and the hover
// text in circuit files are generated from these, so a gap here is a gap there.
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { readComponentDoc, type ComponentDoc } from '#root/scripts/components/docs.ts'
import { loadComponent, type ComponentRuntime } from '#root/scripts/components/load.ts'
import { COMPONENTS_DIR } from '#root/scripts/components/paths.ts'
import { scanComponents } from '#root/scripts/components/scan.ts'
import { template } from '#root/scripts/new-component.ts'
import { Simulator } from '#src/sim/simulator.ts'

/** Everything wrong with one component's doc comment, as messages. */
export function docProblems(type: string, doc: ComponentDoc, runtime: ComponentRuntime): string[] {
    const out: string[] = []
    if (!doc.hasComment) return ['no doc comment above `export default`']
    if (!doc.summary) out.push('no summary (the text before the first tag)')
    for (const t of doc.unknownTags) out.push(`unknown tag ${t} (allowed: @param, @port, @example, @behavior, @note)`)
    const text = [doc.summary, ...doc.params.map(p => p.description), ...doc.ports.map(p => p.description), ...doc.examples, ...doc.behavior, ...doc.notes].join('\n')
    if (/\bTODO\b/.test(text)) out.push('a TODO is left in the doc comment')

    for (const name of runtime.params) {
        const p = doc.params.find(p => p.name === name)
        if (!p?.tagged) out.push(`param "${name}" has no @param tag`)
        else if (!p.description) out.push(`@param ${name} has no description`)
        else if (!p.required && p.default === undefined) out.push(`@param ${name} gives no default: write [${name}=default], or no brackets if it's required`)
    }
    for (const p of doc.params) if (!runtime.params.includes(p.name)) out.push(`@param ${p.name} isn't a param the factory's signature reads`)

    const ports = [...runtime.inputs, ...runtime.outputs].map(p => p.name)
    for (const name of ports) if (!doc.ports.some(p => p.name === name)) out.push(`port "${name}" has no @port tag`)
    for (const p of doc.ports) {
        if (!ports.includes(p.name)) out.push(`@port ${p.name} isn't a port it has with default params`)
        else if (!p.description) out.push(`@port ${p.name} has no description`)
    }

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

describe('the scaffold template', () => {
    test('has every required tag, and fails only on its TODOs until they are filled in', async () => {
        const doc = readComponentDoc(template('Shifter'))
        const factory = (await import('data:text/javascript,export default ({ width = 32 } = {}) => ({ inputs: [{ name: "in", width }], outputs: [{ name: "out", width }], combInputs: ["in"], evaluate: ({ in: v }) => ({ out: v }) })')).default
        const runtime: ComponentRuntime = { factory, inputs: [{ name: 'in', width: 32 }], outputs: [{ name: 'out', width: 32 }], stateful: false, params: ['width'] }
        // Its example names a type the library doesn't have yet, so only that and the TODO may fail.
        expect(docProblems('Shifter', doc, runtime).filter(p => !p.includes('Unknown component type'))).toEqual(['a TODO is left in the doc comment'])
    })
})
