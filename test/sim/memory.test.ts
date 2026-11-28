import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import type { Circuit } from '#src/sim/types.ts'

// PC + 4 feeding an instruction memory: the fetch half of a datapath.
const fetch = (): Circuit => ({
    version: 1,
    components: [
        { id: 'pc', type: 'Register' },
        { id: 'four', type: 'Constant', params: { value: 4 } },
        { id: 'add', type: 'Adder' },
        { id: 'imem', type: 'InstrMem' },
    ],
    wires: [
        { from: 'pc.q', to: 'imem.addr' },
        { from: 'pc.q', to: 'add.a' },
        { from: 'four.out', to: 'add.b' },
        { from: 'add.sum', to: 'pc.d' },
    ],
})

const PROGRAM = [0x20080005, 0x01095020, 0xAD0A0004]

describe('InstrMem', () => {
    test('reads 0 everywhere before a program is loaded', () => {
        const sim = new Simulator(fetch())
        expect(sim.get('imem.instr')).toBe(0)
    })

    test('throws on a misaligned address', () => {
        const misaligned: Circuit = {
            version: 1,
            components: [
                { id: 'addr', type: 'Constant', params: { value: 2 } },
                { id: 'imem', type: 'InstrMem' },
            ],
            wires: [{ from: 'addr.out', to: 'imem.addr' }],
        }
        expect(() => new Simulator(misaligned)).toThrow(/misaligned/)
    })
})

describe('load', () => {
    test('puts each word at consecutive word addresses, fetched as the PC advances', () => {
        const sim = new Simulator(fetch())
        sim.load(PROGRAM)
        for (const word of PROGRAM) {
            expect(sim.get('imem.instr')).toBe(word)
            sim.step()
        }
        // past the end of the program, memory reads 0
        expect(sim.get('imem.instr')).toBe(0)
    })

    test('honours a word-aligned base address', () => {
        const sim = new Simulator(fetch())
        sim.load(PROGRAM, 8)
        expect(sim.get('imem.instr')).toBe(0)   // pc = 0
        sim.step(); sim.step()                  // pc = 8
        expect(sim.get('imem.instr')).toBe(PROGRAM[0])
    })

    test('throws on a misaligned base address', () => {
        const sim = new Simulator(fetch())
        expect(() => sim.load(PROGRAM, 2)).toThrow(/word-aligned/)
    })

    test('resets to cycle 0 with an empty history', () => {
        const sim = new Simulator(fetch())
        sim.step(); sim.step()
        sim.load(PROGRAM)
        expect(sim.cycle).toBe(0)
        expect(sim.get('pc.q')).toBe(0)
        expect(sim.canBack).toBe(false)
    })

    test('reset keeps the loaded program', () => {
        const sim = new Simulator(fetch())
        sim.load(PROGRAM)
        sim.step(); sim.step()
        sim.reset()
        expect(sim.cycle).toBe(0)
        expect(sim.get('imem.instr')).toBe(PROGRAM[0])
    })

    test('back works across a loaded program', () => {
        const sim = new Simulator(fetch())
        sim.load(PROGRAM)
        sim.step(); sim.step()
        sim.back()
        expect(sim.get('imem.instr')).toBe(PROGRAM[1])
    })

    test('loading again replaces the previous program entirely', () => {
        const sim = new Simulator(fetch())
        sim.load(PROGRAM)
        sim.load([0x12345678])
        expect(sim.get('imem.instr')).toBe(0x12345678)
        sim.step()
        expect(sim.get('imem.instr')).toBe(0)   // old PROGRAM[1] is gone
    })

    test('stores words as unsigned 32-bit values', () => {
        const sim = new Simulator(fetch())
        sim.load([-1])
        expect(sim.get('imem.instr')).toBe(0xFFFFFFFF)
    })

    test('throws when the circuit has no component that accepts a program', () => {
        const sim = new Simulator({
            version: 1,
            components: [{ id: 'pc', type: 'Register' }],
            wires: [],
        })
        expect(() => sim.load(PROGRAM)).toThrow(/no component that accepts a program/)
    })

    test('throws when more than one component accepts a program', () => {
        const sim = new Simulator({
            version: 1,
            components: [
                { id: 'zero', type: 'Constant', params: { value: 0 } },
                { id: 'imemA', type: 'InstrMem' },
                { id: 'imemB', type: 'InstrMem' },
            ],
            wires: [
                { from: 'zero.out', to: 'imemA.addr' },
                { from: 'zero.out', to: 'imemB.addr' },
            ],
        })
        expect(() => sim.load(PROGRAM)).toThrow(/more than one.*imemA, imemB/)
    })
})
