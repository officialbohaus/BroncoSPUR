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

describe('back', () => {
    test('canBack is false on a freshly built simulator', () => {
        const sim = new Simulator(pcCounter())
        expect(sim.canBack).toBe(false)
    })

    test('canBack is true after a step', () => {
        const sim = new Simulator(pcCounter())
        sim.step()
        expect(sim.canBack).toBe(true)
    })

    test('one step then back returns to the initial cycle', () => {
        const sim = new Simulator(pcCounter())
        sim.step()
        sim.back()
        expect(sim.cycle).toBe(0)
        expect(sim.get('pc.q')).toBe(0)
        // combinational outputs come back too, not just register state
        expect(sim.get('add.sum')).toBe(4)
        expect(sim.canBack).toBe(false)
    })

    test('back walks through every earlier cycle in order', () => {
        const sim = new Simulator(pcCounter())
        for (let i = 0; i < 10; i++) sim.step()
        for (let i = 9; i >= 0; i--) {
            sim.back()
            expect(sim.cycle).toBe(i)
            expect(sim.get('pc.q')).toBe(i * 4)
            expect(sim.get('add.sum')).toBe((i + 1) * 4)
        }
        expect(sim.canBack).toBe(false)
    })

    test('back throws at cycle 0 and leaves the simulator unchanged', () => {
        const sim = new Simulator(pcCounter())
        expect(() => sim.back()).toThrow()
        expect(sim.cycle).toBe(0)
        expect(sim.get('pc.q')).toBe(0)
        // still usable afterwards
        sim.step()
        expect(sim.get('pc.q')).toBe(4)
    })

    test('stepping after back recomputes the same future', () => {
        const sim = new Simulator(shiftChain())
        const regs = () => [sim.get('r1.q'), sim.get('r2.q'), sim.get('r3.q')]
        sim.step(); sim.step(); sim.step()
        sim.back(); sim.back()
        expect(sim.cycle).toBe(1)
        expect(regs()).toEqual([7, 0, 0])
        sim.step()
        expect(sim.cycle).toBe(2)
        expect(regs()).toEqual([7, 7, 0])
    })

    test('history stays consistent after stepping back and forth', () => {
        // back to 1, forward to 3, then all the way back: every cycle must match
        const sim = new Simulator(pcCounter())
        sim.step(); sim.step(); sim.step()
        sim.back(); sim.back()
        sim.step(); sim.step()
        for (let i = 2; i >= 0; i--) {
            sim.back()
            expect(sim.cycle).toBe(i)
            expect(sim.get('pc.q')).toBe(i * 4)
        }
        expect(sim.canBack).toBe(false)
    })

    test('back restores the state of every register together', () => {
        const sim = new Simulator(registerSwap())
        sim.step()                       // a=2, b=1
        sim.back()                       // a=1, b=2
        expect([sim.get('a.q'), sim.get('b.q')]).toEqual([1, 2])
        sim.step()                       // must swap again from the restored state
        expect([sim.get('a.q'), sim.get('b.q')]).toEqual([2, 1])
    })

    // Simulation Semantics: history is capped at about 1000 cycles.
    test.todo('history is capped, so canBack turns false after ~1000 backs')
})
