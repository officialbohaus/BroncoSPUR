import { describe, expect, test } from "vitest"
import { Simulator } from "#src/sim/simulator.ts"
import type { Circuit } from '#src/sim/types.ts'
import { FUNC_BITS } from '#src/sim/components/basic.ts'

const pcCounter = (): Circuit => ({
    version: 1,
    components: [
        { id: 'pc', type: 'Register' },
        { id: 'four', type: 'Constant', params: { value: 4} },
        { id: 'add', type: 'Adder' },
    ],
    wires: [
        { from: 'pc.q', to: 'add.a'},
        { from: 'four.out', to: 'add.b'},
        { from: 'add.sum', to: 'pc.d'},
    ],
})

const pcCounterALU = (): Circuit => ({
    version: 1,
    components: [
        { id: 'pc', type: 'Register' },
        { id: 'four', type: 'Constant', params: { value: 4} },
        { id: 'func_add', type: 'Constant', params: { value: FUNC_BITS.add, width: 3}},
        { id: 'alu', type: 'Alu' },
    ],
    wires: [
        { from: 'pc.q', to: 'alu.a'},
        { from: 'four.out', to: 'alu.b'},
        { from: 'alu.out', to: 'pc.d'},
        { from: 'func_add.out', to: 'alu.func'},
    ],
})

describe('running', () => {
    test('PC implementation with adder', () => {
        const sim = new Simulator(pcCounter())
        for (let i = 0; i < 25; i++) {
            expect(sim.get('pc.q')).toBe(i * 4)
            expect(sim.get('add.sum')).toBe((i + 1) * 4)
            expect(sim.cycle).toBe(i)
            sim.step()
        }
    })

    test('PC implementation with ALU', () => {
        const sim = new Simulator(pcCounterALU())
        for (let i = 0; i < 25; i++) {
            expect(sim.get('pc.q')).toBe(i * 4)
            expect(sim.get('alu.out')).toBe((i + 1) * 4)
            expect(sim.cycle).toBe(i)
            sim.step()
        }
    })
})

// Two registers wired into each other's inputs. On a real clock edge both
// sample their inputs at the same instant, so they trade values every cycle.
// If the simulator settled between individual register clocks, whichever
// register clocked second would see the first one's *new* output, and both
// would end up holding the same value. That failure occurs no matter which
// register is clocked first, so this test doesn't depend on iteration order.
const registerSwap = (): Circuit => ({
    version: 1,
    components: [
        { id: 'a', type: 'Register', params: { initial: 1 } },
        { id: 'b', type: 'Register', params: { initial: 2 } },
    ],
    wires: [
        { from: 'a.q', to: 'b.d' },
        { from: 'b.q', to: 'a.d' },
    ],
})

// A 3-stage shift register fed by a constant. Each stage should take one
// cycle to pass the value along, so the value reaches r3 on the third step.
const shiftChain = (): Circuit => ({
    version: 1,
    components: [
        { id: 'src', type: 'Constant', params: { value: 7 } },
        { id: 'r1', type: 'Register' },
        { id: 'r2', type: 'Register' },
        { id: 'r3', type: 'Register' },
    ],
    wires: [
        { from: 'src.out', to: 'r1.d' },
        { from: 'r1.q', to: 'r2.d' },
        { from: 'r2.q', to: 'r3.d' },
    ],
})

describe('step', () => {
    test('all registers sample their inputs before any output updates', () => {
        const sim = new Simulator(registerSwap())
        expect([sim.get('a.q'), sim.get('b.q')]).toEqual([1, 2])
        for (let i = 1; i <= 6; i++) {
            sim.step()
            const expected = i % 2 === 0 ? [1, 2] : [2, 1]
            expect([sim.get('a.q'), sim.get('b.q')]).toEqual(expected)
        }
    })

    test('a value advances exactly one register per cycle', () => {
        const sim = new Simulator(shiftChain())
        const regs = () => [sim.get('r1.q'), sim.get('r2.q'), sim.get('r3.q')]
        expect(regs()).toEqual([0, 0, 0])
        sim.step()
        expect(regs()).toEqual([7, 0, 0])
        sim.step()
        expect(regs()).toEqual([7, 7, 0])
        sim.step()
        expect(regs()).toEqual([7, 7, 7])
    })
})
