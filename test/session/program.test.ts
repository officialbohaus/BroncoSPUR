import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import { stub } from '#src/templates/stub.ts'
import { atProgramEnd, controlPorts, dataMemId, driverOf, pcPort, regFileId, touchesMemory } from '#src/session/program.ts'
import { mips } from '#src/templates/mips.ts'
import { demo } from '#src/templates/programs.ts'
import type { Circuit } from '#src/sim/types.ts'

const CYCLE_CAP = 1000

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
        let cycle = sim.start()
        for (let i = 0; i < 5; i++, cycle = sim.step(cycle)) expect(atProgramEnd(stub, cycle)).toBe(false)
    })

    test('ends once the PC passes the last loaded word', () => {
        const sim = new Simulator(fetch)
        let cycle = sim.start([0x11, 0x22, 0x33])            // words at 0, 4, 8
        for (let i = 0; i < 3; i++, cycle = sim.step(cycle)) expect(atProgramEnd(fetch, cycle)).toBe(false)
        expect(cycle.get('pc.q')).toBe(12)
        expect(atProgramEnd(fetch, cycle)).toBe(true)
    })

    test('an empty program is already at its end', () => {
        expect(atProgramEnd(fetch, new Simulator(fetch).start())).toBe(true)
    })
})

describe('circuit lookups', () => {
    test('find the RegFile, the DataMem and a wire driver', () => {
        expect(regFileId(mips)).toBe('regs')
        expect(dataMemId(mips)).toBe('dmem')
        expect(driverOf(mips, 'dmem.memRead')).toBe('control.MemRead')
        expect(driverOf(mips, 'nope.in')).toBeUndefined()
        expect(regFileId(stub)).toBeUndefined()
    })

    test('touchesMemory is true exactly while lw or sw is the current instruction', () => {
        const sim = new Simulator(mips)
        let cycle = sim.start(demo.words)
        const touched: boolean[] = []
        while (!atProgramEnd(mips, cycle)) {
            if (cycle.number >= CYCLE_CAP) throw new Error(`didn't finish in ${CYCLE_CAP} cycles`)
            touched.push(touchesMemory(mips, cycle))
            cycle = sim.step(cycle)
        }
        // addi addi add lw beq slt sub sw (the beq skips one)
        expect(touched).toEqual([false, false, false, true, false, false, false, true])
    })

    test('touchesMemory is false for a circuit without a DataMem', () => {
        expect(touchesMemory(stub, new Simulator(stub).start())).toBe(false)
    })
})

describe('controlPorts', () => {
    test('every output that is a control signal, and the same answer for the same circuit', () => {
        expect([...controlPorts(stub)]).toEqual(['control.sel'])
        expect(controlPorts(stub)).toBe(controlPorts(stub))
    })

    test('a component with wrong params has its type’s default ones, and an unknown type has none', () => {
        const portsOf = (type: string, params?: Record<string, unknown>) =>
            [...controlPorts({ version: 1, components: [{ id: 'c', type, params }], wires: [] })]
        expect(portsOf('Control', { tabel: {} })).toEqual(portsOf('Control'))
        expect(portsOf('Control')).toContain('c.RegWrite')
        expect(portsOf('AluControl', { nope: 1 })).toEqual(['c.op'])
        expect(portsOf('SwitchBank', { nope: 1 })).toEqual(['c.out'])
        expect(portsOf('Nope')).toEqual([])
        // every object has an inherited toString, which isn't a type
        expect(portsOf('toString')).toEqual([])
    })
})
