import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import { stub } from '#src/templates/stub.ts'
import { perCycle } from '#src/ui/session/perCycle.ts'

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
