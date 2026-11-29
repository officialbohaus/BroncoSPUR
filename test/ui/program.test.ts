import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import { stub } from '#src/presets/stub.ts'
import { atProgramEnd, pcPort } from '#src/ui/program.ts'
import type { Circuit } from '#src/sim/types.ts'

// PC counting by 4 and addressing an InstrMem.
const fetch: Circuit = {
    version: 1,
    components: [
        { id: 'pc', type: 'Register' },
        { id: 'four', type: 'Constant', params: { value: 4 } },
        { id: 'add', type: 'Adder' },
        { id: 'imem', type: 'InstrMem' },
    ],
    wires: [
        { from: 'pc.q', to: 'add.a' },
        { from: 'four.out', to: 'add.b' },
        { from: 'add.sum', to: 'pc.d' },
        { from: 'pc.q', to: 'imem.addr' },
    ],
}

describe('pcPort', () => {
    test('finds the port driving the InstrMem address', () => {
        expect(pcPort(fetch)).toEqual({ imem: 'imem', pc: 'pc.q' })
    })

    test('is undefined without an InstrMem', () => {
        expect(pcPort(stub)).toBeUndefined()
    })
})

describe('atProgramEnd', () => {
    test('never ends for a circuit without an InstrMem', () => {
        const sim = new Simulator(stub)
        for (let i = 0; i < 5; i++, sim.step()) expect(atProgramEnd(stub, sim)).toBe(false)
    })

    test('ends once the PC passes the last loaded word', () => {
        const sim = new Simulator(fetch)
        sim.load([0x11, 0x22, 0x33])            // words at 0, 4, 8
        for (let i = 0; i < 3; i++, sim.step()) expect(atProgramEnd(fetch, sim)).toBe(false)
        expect(sim.get('pc.q')).toBe(12)
        expect(atProgramEnd(fetch, sim)).toBe(true)
    })

    test('an empty program is already at its end', () => {
        expect(atProgramEnd(fetch, new Simulator(fetch))).toBe(true)
    })
})
