import { describe, expect, test } from 'vitest'
import { library } from '#src/sim/library.ts'
import type { ComponentDef, Values } from '#src/sim/types.ts'

// A cycle keeps its components' state without copying it, so a component must return new
// state rather than change the old one: changing it would rewrite cycles already run.

/** Runs everything a component can do to a state; returns what it did that changed the state it was given. */
function changesItsState(def: ComponentDef): string[] {
    const inputs = (n: number): Values => Object.fromEntries(def.inputs.map(p => [p.name, p.width === 1 ? Math.min(n, 1) : n]))
    const states = [def.initState?.(), ...def.load ? [def.load([1, 2, 3], 0)] : []]
    const found = new Set<string>()
    const check = (what: string, state: unknown, run: () => unknown) => {
        const before = structuredClone(state)
        const result = run()
        try { expect(state).toEqual(before) } catch { found.add(what) }
        return result
    }
    for (const start of states) {
        let state = start
        // 0 turns every write off; 4 and 8 turn them on, at two word-aligned addresses
        for (const n of [0, 4, 8]) {
            check('evaluate', state, () => def.evaluate(inputs(n), state))
            if (def.set) for (const { name } of def.outputs) state = check('set', state, () => def.set!(state, name, 1))
            if (def.clock) state = check('clock', state, () => def.clock!(inputs(n), state))
        }
    }
    return [...found]
}

describe('components never change the state they are given', () => {
    const stateful = Object.keys(library).filter(type => library[type]().initState)
    test.each(stateful)('%s', type => {
        expect(changesItsState(library[type]())).toEqual([])
    })

    test('the check catches a component that does', () => {
        const careless: ComponentDef<number[]> = {
            inputs: [{ name: 'd', width: 32 }], outputs: [], combInputs: [],
            initState: () => [0],
            evaluate: () => ({}),
            clock: ({ d }, state) => { state[0] = d; return state },
        }
        expect(changesItsState(careless)).toEqual(['clock'])
    })
})
