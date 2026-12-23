import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import regFile from '#src/sim/components/State/RegFile.ts'
import dataMem from '#src/sim/components/State/DataMem.ts'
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
        const cycle = sim.start()
        expect(cycle.get('imem.instr')).toBe(0)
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
        expect(() => new Simulator(misaligned).start()).toThrow(/misaligned/)
    })
})

describe('load', () => {
    test('puts each word at consecutive word addresses, fetched as the PC advances', () => {
        const sim = new Simulator(fetch())
        let cycle = sim.start(PROGRAM)
        for (const word of PROGRAM) {
            expect(cycle.get('imem.instr')).toBe(word)
            cycle = sim.step(cycle)
        }
        // past the end of the program, memory reads 0
        expect(cycle.get('imem.instr')).toBe(0)
    })

    test('honours a word-aligned base address', () => {
        const sim = new Simulator(fetch())
        let cycle = sim.start(PROGRAM, 8)
        expect(cycle.get('imem.instr')).toBe(0)   // pc = 0
        cycle = sim.step(cycle); cycle = sim.step(cycle)                  // pc = 8
        expect(cycle.get('imem.instr')).toBe(PROGRAM[0])
    })

    test('throws on a misaligned base address', () => {
        const sim = new Simulator(fetch())
        expect(() => sim.start(PROGRAM, 2)).toThrow(/word-aligned/)
    })

    test('reset keeps the loaded program', () => {
        const sim = new Simulator(fetch())
        let cycle = sim.start(PROGRAM)
        cycle = sim.step(cycle); cycle = sim.step(cycle)
        cycle = sim.reset(sim.start(PROGRAM), cycle)
        expect(cycle.number).toBe(0)
        expect(cycle.get('imem.instr')).toBe(PROGRAM[0])
    })

    test('loading again replaces the previous program entirely', () => {
        const sim = new Simulator(fetch())
        sim.start(PROGRAM)
        let cycle = sim.start([0x12345678])
        expect(cycle.get('imem.instr')).toBe(0x12345678)
        cycle = sim.step(cycle)
        expect(cycle.get('imem.instr')).toBe(0)   // old PROGRAM[1] is gone
    })

    test('stores words as unsigned 32-bit values', () => {
        const sim = new Simulator(fetch())
        const cycle = sim.start([-1])
        expect(cycle.get('imem.instr')).toBe(0xFFFFFFFF)
    })

    test('throws when the circuit has no component that accepts a program', () => {
        const sim = new Simulator({
            version: 1,
            components: [{ id: 'pc', type: 'Register' }],
            wires: [],
        })
        expect(() => sim.start(PROGRAM)).toThrow(/no component that accepts a program/)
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
        expect(() => sim.start(PROGRAM)).toThrow(/more than one.*imemA, imemB/)
    })
})

// Drives every input of one component from Constants, so a test sets the inputs
// with params and steps the clock.
const harness = (type: string, inputs: Record<string, [number, number]>, params?: Record<string, any>): Circuit => ({
    version: 1,
    components: [
        { id: 'dut', type, params },
        ...Object.entries(inputs).map(([name, [value, width]]) =>
            ({ id: name, type: 'Constant', params: { value, width } })),
    ],
    wires: Object.keys(inputs).map(name => ({ from: `${name}.out`, to: `dut.${name}` })),
})

const regInputs = (r: { r1?: number, r2?: number, w?: number, data?: number, we?: number }) => ({
    readReg1: [r.r1 ?? 0, 5], readReg2: [r.r2 ?? 0, 5],
    writeReg: [r.w ?? 0, 5], writeData: [r.data ?? 0, 32], regWrite: [r.we ?? 0, 1],
}) as Record<string, [number, number]>

describe('RegFile', () => {
    test('starts all zero, and inspect returns 32 registers', () => {
        const sim = new Simulator(harness('RegFile', regInputs({})))
        const cycle = sim.start()
        expect(cycle.inspect<number[]>('dut')).toEqual(Array(32).fill(0))
    })

    test('init sets starting values, but $0 stays 0', () => {
        const sim = new Simulator(harness('RegFile', regInputs({ r1: 8, r2: 0 }), { init: { 0: 99, 8: 5 } }))
        const cycle = sim.start()
        expect(cycle.get('dut.readData1')).toBe(5)
        expect(cycle.get('dut.readData2')).toBe(0)
    })

    test('writes on the clock edge when regWrite is 1; a same-cycle read sees the old value', () => {
        const sim = new Simulator(harness('RegFile', regInputs({ r1: 9, w: 9, data: 42, we: 1 })))
        let cycle = sim.start()
        expect(cycle.get('dut.readData1')).toBe(0)       // before the edge: old value
        cycle = sim.step(cycle)
        expect(cycle.get('dut.readData1')).toBe(42)
        expect(cycle.inspect<number[]>('dut')![9]).toBe(42)
    })

    test("doesn't write when regWrite is 0", () => {
        const sim = new Simulator(harness('RegFile', regInputs({ r1: 9, w: 9, data: 42, we: 0 })))
        let cycle = sim.start()
        cycle = sim.step(cycle)
        expect(cycle.get('dut.readData1')).toBe(0)
    })

    test('writes to $0 are ignored', () => {
        const sim = new Simulator(harness('RegFile', regInputs({ r1: 0, w: 0, data: 42, we: 1 })))
        let cycle = sim.start()
        cycle = sim.step(cycle)
        expect(cycle.get('dut.readData1')).toBe(0)
    })

    test('two independent read ports', () => {
        const sim = new Simulator(harness('RegFile', regInputs({ r1: 1, r2: 2 }), { init: { 1: 11, 2: 22 } }))
        const cycle = sim.start()
        expect([cycle.get('dut.readData1'), cycle.get('dut.readData2')]).toEqual([11, 22])
    })

    test('a write leaves the cycle before it alone', () => {
        const sim = new Simulator(harness('RegFile', regInputs({ r1: 3, w: 3, data: 7, we: 1 })))
        const before = sim.start()
        sim.step(before)
        expect(before.get('dut.readData1')).toBe(0)
    })

    test('rejects an init register outside 0–31', () => {
        expect(() => regFile({ init: { 32: 1 } })).toThrow('"init" has an entry for "32", but each must be for a whole number from 0 to 31.')
    })
})

const memInputs = (m: { addr?: number, data?: number, rd?: number, wr?: number }) => ({
    addr: [m.addr ?? 0, 32], writeData: [m.data ?? 0, 32], memRead: [m.rd ?? 0, 1], memWrite: [m.wr ?? 0, 1],
}) as Record<string, [number, number]>

describe('DataMem', () => {
    test('reads init contents when memRead is 1, and 0 at untouched addresses', () => {
        const sim = new Simulator(harness('DataMem', memInputs({ addr: 8, rd: 1 }), { init: { 8: 0xCAFE } }))
        const cycle = sim.start()
        expect(cycle.get('dut.readData')).toBe(0xCAFE)
        const empty = new Simulator(harness('DataMem', memInputs({ addr: 12, rd: 1 }))).start()
        expect(empty.get('dut.readData')).toBe(0)
    })

    test('readData is 0 while memRead is 0', () => {
        const sim = new Simulator(harness('DataMem', memInputs({ addr: 8, rd: 0 }), { init: { 8: 0xCAFE } }))
        const cycle = sim.start()
        expect(cycle.get('dut.readData')).toBe(0)
    })

    test('writes on the clock edge when memWrite is 1', () => {
        const sim = new Simulator(harness('DataMem', memInputs({ addr: 4, data: 0xFFFFFFFF, rd: 1, wr: 1 })))
        let cycle = sim.start()
        expect(cycle.get('dut.readData')).toBe(0)
        cycle = sim.step(cycle)
        expect(cycle.get('dut.readData')).toBe(0xFFFFFFFF)
        expect(cycle.inspect<Map<number, number>>('dut')).toEqual(new Map([[4, 0xFFFFFFFF]]))
    })

    test('a misaligned address is fine while neither reading nor writing', () => {
        const sim = new Simulator(harness('DataMem', memInputs({ addr: 3 })))
        const cycle = sim.start()
        expect(() => sim.step(cycle)).not.toThrow()
    })

    test('throws on a misaligned read', () => {
        expect(() => new Simulator(harness('DataMem', memInputs({ addr: 3, rd: 1 }))).start()).toThrow(/misaligned read/)
    })

    test('throws on a misaligned write', () => {
        const sim = new Simulator(harness('DataMem', memInputs({ addr: 6, wr: 1 })))
        const cycle = sim.start()
        expect(() => sim.step(cycle)).toThrow(/misaligned write/)
    })

    test('a write leaves the cycle before it alone', () => {
        const sim = new Simulator(harness('DataMem', memInputs({ addr: 0, data: 5, rd: 1, wr: 1 })))
        const before = sim.start()
        sim.step(before)
        expect(before.get('dut.readData')).toBe(0)
    })

    test('rejects a misaligned init address', () => {
        expect(() => dataMem({ init: { 2: 1 } })).toThrow(/entry for "2".*in steps of 4/)
    })
})
