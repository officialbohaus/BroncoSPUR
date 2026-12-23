import { describe, expect, test } from 'vitest'
import { tryDescribe } from '#src/sim/checkCircuit.ts'
import { component } from '#src/sim/component.ts'
import { describeType, library } from '#src/sim/library.ts'
import { Simulator } from '#src/sim/simulator.ts'
import type { Circuit, ComponentDef, Values } from '#src/sim/types.ts'

/** A cycle of one component, with each of its inputs driven by a constant. */
function cycleOf(type: string, inputs: Values) {
    const widths = new Map(library[type]().inputs.map(p => [p.name, p.width]))
    const names = Object.keys(inputs)
    const circuit: Circuit = {
        version: 1,
        components: [
            { id: 'x', type },
            ...names.map(n => ({ id: n, type: 'Constant', params: { value: inputs[n], width: widths.get(n) } })),
        ],
        wires: names.map(n => ({ from: `${n}.out`, to: `x.${n}` })),
    }
    return new Simulator(circuit).start()
}

/** The rule every component must keep: with a clock, it says which inputs the clock edge uses. */
const missingClockUses = (defs: Record<string, ComponentDef>) =>
    Object.keys(defs).filter(type => defs[type].clock && !defs[type].clockUses)

const defaults = Object.fromEntries(Object.keys(library).map(type => [type, library[type]()]))

// Story #139.
describe('Components report the inputs they use', () => {
    test('A mux uses only its selected input', () => {
        expect(cycleOf('Mux2', { a: 5, b: 7, sel: 1 }).usedByOutput('x.out')).toEqual(['x.sel', 'x.b'])
        expect(cycleOf('Mux2', { a: 5, b: 7, sel: 0 }).usedByOutput('x.out')).toEqual(['x.sel', 'x.a'])
    })

    test("A register file that isn't writing", () => {
        const inputs = { readReg1: 1, readReg2: 2, writeReg: 3, writeData: 9 }
        expect(cycleOf('RegFile', { ...inputs, regWrite: 0 }).usedByClock('x')).toEqual(['x.regWrite'])
        expect(cycleOf('RegFile', { ...inputs, regWrite: 1 }).usedByClock('x')).toEqual(['x.regWrite', 'x.writeReg', 'x.writeData'])
    })

    test("A stateful component that doesn't report its clock inputs", () => {
        expect(missingClockUses(defaults)).toEqual([])
        expect(missingClockUses({ ...defaults, Forgetful: { ...defaults.Register, clockUses: undefined } })).toEqual(['Forgetful'])
    })

    test('A component describes itself', () => {
        const { summary, params } = describeType('Register')
        expect(summary).toMatch(/^A register: stores `d` on each clock edge/)
        expect(params).toEqual({
            width: { kind: 'number', about: 'Width of `d` and `q`, in bits.', default: 32, min: 1, max: 32 },
            initial: { kind: 'number', about: 'The value it holds at cycle 0, and again after Reset.', default: 0 },
        })
        expect(() => describeType('toString')).toThrow('Unknown component type')
    })
})

describe('reading what a component used', () => {
    test('a component with no rule of its own uses every combinational input', () => {
        expect(cycleOf('Adder', { a: 1, b: 2 }).usedByOutput('x.sum')).toEqual(['x.a', 'x.b'])
    })

    test('a mux with nothing wired to sel reads 0, so its output depends on a', () => {
        expect(cycleOf('Mux2', {}).usedByOutput('x.out')).toEqual(['x.sel', 'x.a'])
    })

    test('a component with no clock uses nothing on the clock edge', () => {
        expect(cycleOf('Adder', { a: 1, b: 2 }).usedByClock('x')).toEqual([])
    })

    test('asking about a port or a component that is not there throws', () => {
        const cycle = cycleOf('Mux2', { a: 1 })
        expect(() => cycle.usedByOutput('x.nope')).toThrow('no such output port')
        expect(() => cycle.usedByOutput('x.a')).toThrow('no such output port')
        expect(() => cycle.usedByClock('nope')).toThrow('no such component')
    })
})

/** Values to try on an input: small ones, where registers, addresses and codes are, and its largest. */
const samples = (width: number) => [...new Set([0, 1, 2, 4, 8, 34, 2 ** width - 1])].filter(v => v < 2 ** width)

/** Every combination of the samples for these inputs. */
const combinations = (ports: ComponentDef['inputs']): Values[] =>
    ports.reduce<Values[]>((all, p) => all.flatMap(v => samples(p.width).map(x => ({ ...v, [p.name]: x }))), [{}])

/**
 * What a component gets wrong about its inputs: changes each one it says it didn't use, and
 * lists those that change an output or the next state anyway. It can't tell when a component
 * claims an input it doesn't need, which only lights a wire too many.
 */
function wrongAboutInputs(def: ComponentDef): string[] {
    // Something different in every register and address, so that reading another one shows.
    let state = def.initState?.()
    if (Array.isArray(state)) state = state.map((_, i) => i * 3)
    if (state instanceof Map) state = new Map([0, 4, 8].map(addr => [addr, addr + 7]))
    // Throwing is an outcome too: a misaligned address only matters while it's used.
    const outcome = (run: () => unknown) => {
        const result = attempt(run)
        return JSON.stringify(result instanceof Map ? [...result] : result)
    }
    const found = new Set<string>()
    for (const before of combinations(def.inputs)) for (const { name, width } of def.inputs) {
        const others = samples(width).filter(v => v !== before[name]).map(v => ({ ...before, [name]: v }))
        for (const output of def.outputs) {
            if ((def.outputUses?.(output.name, before) ?? def.combInputs).includes(name)) continue
            const value = (v: Values) => outcome(() => def.evaluate(v, state)[output.name])
            if (others.some(after => value(after) !== value(before))) found.add(`${output.name} depends on ${name}`)
        }
        if (!def.clock || def.clockUses?.(before).includes(name)) continue
        const next = (v: Values) => outcome(() => def.clock!(v, state))
        if (others.some(after => next(after) !== next(before))) found.add(`the clock edge depends on ${name}`)
    }
    return [...found]
}

/** The result, or the word "throws". */
function attempt(run: () => unknown): unknown {
    try { return run() } catch { return 'throws' }
}

describe("an input a component says it didn't use can't change anything", () => {
    test.each(Object.keys(library))('%s', type => {
        expect(wrongAboutInputs(defaults[type])).toEqual([])
    })

    test('the check catches a wrong rule for an output, and for the clock edge', () => {
        expect(wrongAboutInputs({ ...defaults.Mux2, outputUses: () => ['sel', 'a'] })).toEqual(['out depends on b'])
        expect(wrongAboutInputs({ ...defaults.Register, clockUses: () => [] })).toEqual(['the clock edge depends on d'])
    })
})

describe('control outputs', () => {
    test('exactly the outputs of Control, AluControl and SwitchBank are control signals', () => {
        const control = Object.keys(library).filter(type => tryDescribe({ id: 'x', type })!.controlOutputs.length > 0)
        expect(control.sort()).toEqual(['AluControl', 'Control', 'SwitchBank'])
        for (const type of control) {
            const { outputs, controlOutputs } = tryDescribe({ id: 'x', type })!
            expect(controlOutputs).toEqual(outputs.map(p => p.name))
        }
    })

    test("a SwitchBank's follow its params", () => {
        expect(tryDescribe({ id: 'x', type: 'SwitchBank', params: { signals: { sel: 1, op: 4 } } })!.controlOutputs).toEqual(['sel', 'op'])
    })

    test("naming an output that isn't there is reported as the component file's mistake", () => {
        library.Typo = component({ summary: 'A typo.', params: {}, build: () => ({ ...defaults.Not, controlOutputs: ['otu'] }) })
        try {
            expect(() => tryDescribe({ id: 'x', type: 'Typo' })).toThrow('Typo: controlOutputs lists "otu", which isn\'t an output')
        } finally {
            delete library.Typo
        }
    })
})
