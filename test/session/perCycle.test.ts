import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import { stub } from '#src/templates/stub.ts'
import { perCircuit, perCycle } from '#src/session/perCycle.ts'

describe('perCycle', () => {
    test('works an answer out once per cycle, including when it is undefined', () => {
        const sim = new Simulator(stub)
        const a = sim.start(), b = sim.step(a)
        const asked: number[] = []
        const answer = perCycle(c => { asked.push(c.number); return c.number === 0 ? undefined : c.get('pc.q') })
        expect([answer(a), answer(b), answer(a), answer(b)]).toEqual([undefined, 4, undefined, 4])
        expect(asked).toEqual([0, 1])
    })
})

describe('perCircuit', () => {
    test('works an answer out once per circuit, and again for an edited copy', () => {
        const edited = { ...stub, components: stub.components.slice(1) }
        let asked = 0
        const count = perCircuit(c => { asked++; return c.components.length })
        const all = stub.components.length
        expect([count(stub), count(edited), count(stub), count(edited)]).toEqual([all, all - 1, all, all - 1])
        expect(asked).toBe(2)
    })
})
