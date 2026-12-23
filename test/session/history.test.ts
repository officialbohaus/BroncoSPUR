import { describe, expect, test } from 'vitest'
import type { Circuit } from '#src/sim/types.ts'
import { mips } from '#src/templates/mips.ts'
import { demo, sumLoop } from '#src/templates/programs.ts'
import { documentOf } from '#src/session/document.ts'
import { loadProgram } from '#src/session/edits.ts'
import { Session } from '#src/session/session.ts'
import { currentCycle } from './currentCycle.ts'

// The Session's list of cycles: Step adds one, Back drops the last, and only so many are kept.

const pcCounter: Circuit = {
    version: 1,
    components: [
        { id: 'pc', type: 'Register' },
        { id: 'four', type: 'Constant', params: { value: 4 } },
        { id: 'add', type: 'Adder' },
    ],
    wires: [
        { from: 'pc.q', to: 'add.a' },
        { from: 'four.out', to: 'add.b' },
        { from: 'add.sum', to: 'pc.d' },
    ],
}

// Two registers that trade values on every clock edge.
const registerSwap: Circuit = {
    version: 1,
    components: [
        { id: 'a', type: 'Register', params: { initial: 1 } },
        { id: 'b', type: 'Register', params: { initial: 2 } },
    ],
    wires: [
        { from: 'a.q', to: 'b.d' },
        { from: 'b.q', to: 'a.d' },
    ],
}

// A 3-stage shift register fed by a constant.
const shiftChain: Circuit = {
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
}

const CYCLE_CAP = 1000

const open = (circuit: Circuit, backLimit?: number) => new Session(documentOf({ ...circuit, layout: { nodes: {} } }), backLimit)
const at = (s: Session) => currentCycle(s.view)
const stepN = (s: Session, n: number) => { for (let i = 0; i < n; i++) s.step() }
const outputs = (s: Session, ...ports: string[]) => ports.map(p => at(s).get(p))

// Backs once per cycle from the current cycle down to `to`, checking each one. pcCounter's
// PC is 4 * cycle, so every cycle has a distinct, predictable value.
const backTo = (s: Session, to: number) => {
    for (let c = at(s).number - 1; c >= to; c--) {
        expect(s.view.canBack).toBe(true)
        s.back()
        expect(at(s).number).toBe(c)
        expect(outputs(s, 'pc.q', 'add.sum')).toEqual([c * 4, (c + 1) * 4])
    }
}

describe('Read-only cycles', () => {
    test('Stepping leaves earlier cycles alone', () => {
        const s = new Session(documentOf(mips, demo))
        stepN(s, 7)                                  // the sw is next
        const kept = at(s)
        const values = new Map(kept.values), states = structuredClone(new Map(kept.states))
        s.step()
        expect(at(s)).not.toBe(kept)
        expect(at(s).inspect<Map<number, number>>('dmem')!.has(4)).toBe(true)
        expect(kept.number).toBe(7)
        expect(kept.values).toEqual(values)
        expect(kept.states).toEqual(states)
    })

    test('Back returns to the same cycle', () => {
        const s = new Session(documentOf(mips, demo))
        stepN(s, 3)
        const { cycle, changed, records } = s.view
        s.step()
        s.back()
        expect(at(s)).toBe(cycle)
        expect(s.view.changed).toEqual(changed)
        expect(s.view.records).toEqual(records)
    })

    test('A failed step adds no cycle', () => {
        // the PC addresses a DataMem that reads every cycle: fine at 0, misaligned at 1
        const s = open({
            version: 1,
            components: [
                { id: 'pc', type: 'Register' },
                { id: 'one', type: 'Constant', params: { value: 1 } },
                { id: 'rd', type: 'Constant', params: { value: 1, width: 1 } },
                { id: 'add', type: 'Adder' },
                { id: 'dmem', type: 'DataMem' },
            ],
            wires: [
                { from: 'pc.q', to: 'add.a' },
                { from: 'one.out', to: 'add.b' },
                { from: 'add.sum', to: 'pc.d' },
                { from: 'pc.q', to: 'dmem.addr' },
                { from: 'rd.out', to: 'dmem.memRead' },
            ],
        })
        const before = at(s)
        s.step()
        expect(s.view.error).toEqual({ action: 'step', message: expect.stringMatching(/misaligned/) })
        expect(at(s)).toBe(before)
        expect(s.view.canBack).toBe(false)
    })
})

describe('Back', () => {
    test('is off at cycle 0, and on after a step', () => {
        const s = open(pcCounter)
        expect(s.view.canBack).toBe(false)
        s.step()
        expect(s.view.canBack).toBe(true)
    })

    test('walks through every earlier cycle in order', () => {
        const s = open(pcCounter)
        stepN(s, 10)
        backTo(s, 0)
        expect(s.view.canBack).toBe(false)
    })

    test('does nothing at cycle 0', () => {
        const s = open(pcCounter)
        const view = s.view
        s.back()
        expect(s.view).toBe(view)
        s.step()
        expect(at(s).get('pc.q')).toBe(4)
    })

    test('stepping after Back recomputes the same future', () => {
        const s = open(shiftChain)
        stepN(s, 3)
        s.back(); s.back()
        expect(at(s).number).toBe(1)
        expect(outputs(s, 'r1.q', 'r2.q', 'r3.q')).toEqual([7, 0, 0])
        s.step()
        expect(at(s).number).toBe(2)
        expect(outputs(s, 'r1.q', 'r2.q', 'r3.q')).toEqual([7, 7, 0])
    })

    test('stays consistent after stepping back and forth', () => {
        const s = open(pcCounter)
        stepN(s, 3)
        s.back(); s.back()
        stepN(s, 2)
        backTo(s, 0)
        expect(s.view.canBack).toBe(false)
    })

    test('restores the state of every register together', () => {
        const s = open(registerSwap)
        s.step()
        s.back()
        expect(outputs(s, 'a.q', 'b.q')).toEqual([1, 2])
        s.step()                       // must swap again from the restored state
        expect(outputs(s, 'a.q', 'b.q')).toEqual([2, 1])
    })

    test('undoes a register write and a memory write', () => {
        const s = new Session(documentOf(mips, demo))
        while (s.canStep) {
            if (at(s).number >= CYCLE_CAP) throw new Error(`didn't finish in ${CYCLE_CAP} cycles`)
            s.step()
        }
        s.back()   // undo sw
        expect(at(s).inspect<Map<number, number>>('dmem')!.has(4)).toBe(false)
        s.back()   // undo sub
        expect(at(s).inspect<number[]>('regs')![14]).toBe(0)
    })

    test('restores a switch as it was on that cycle', () => {
        const s = open({ version: 1, wires: [], components: [{ id: 'sw', type: 'SwitchBank', params: { signals: { sel: 1 } } }] })
        s.step()
        s.set('sw', 'sel', 1)
        expect(at(s).number).toBe(1)        // setting a switch isn't a step
        s.step()
        s.back()
        expect(at(s).get('sw.sel')).toBe(1)   // set before that step
        s.back()
        expect(at(s).get('sw.sel')).toBe(0)
    })
})

describe('Back limit', () => {
    const LIMIT = 10

    test('is 1000 cycles unless given', () => {
        const s = open(pcCounter)
        stepN(s, 1005)
        backTo(s, 5)
        expect(s.view.canBack).toBe(false)
    })

    test('exactly LIMIT steps can all be undone back to cycle 0', () => {
        const s = open(pcCounter, LIMIT)
        stepN(s, LIMIT)
        backTo(s, 0)
        expect(s.view.canBack).toBe(false)
    })

    test('past the limit, only the last LIMIT cycles can be undone, and stepping still works', () => {
        const s = open(pcCounter, LIMIT)
        stepN(s, LIMIT + 5)
        backTo(s, 5)
        expect(s.view.canBack).toBe(false)
        s.back()
        expect(at(s).number).toBe(5)
        s.step()
        expect(at(s).number).toBe(6)
        expect(at(s).get('pc.q')).toBe(24)
    })

    test('a limit of 1 allows exactly one Back', () => {
        const s = open(pcCounter, 1)
        stepN(s, 5)
        backTo(s, 4)
        expect(s.view.canBack).toBe(false)
    })

    test('a limit of 0 leaves nothing to go back to', () => {
        const s = open(pcCounter, 0)
        stepN(s, 2)
        expect(s.view.canBack).toBe(false)
        s.back()
        expect(at(s).number).toBe(2)
    })

    test('stepping forward after some Backs earns them back, up to the limit', () => {
        const s = open(pcCounter, LIMIT)
        stepN(s, 25)            // can undo down to cycle 15
        backTo(s, 23)
        stepN(s, 1)
        backTo(s, 15)
        expect(s.view.canBack).toBe(false)
        stepN(s, 2 * LIMIT)
        backTo(s, at(s).number - LIMIT)
        expect(s.view.canBack).toBe(false)
    })
})

describe('Reset', () => {
    test('goes to cycle 0 with nothing to go back to', () => {
        const s = open(pcCounter)
        stepN(s, 2)
        s.reset()
        expect(at(s).number).toBe(0)
        expect(outputs(s, 'pc.q', 'add.sum')).toEqual([0, 4])
        expect(s.view.canBack).toBe(false)
    })

    test('works after more steps than the Back limit, when cycle 0 is no longer kept', () => {
        const s = open(registerSwap, 10)
        stepN(s, 21)            // a=2, b=1
        s.reset()
        expect(at(s).number).toBe(0)
        expect(outputs(s, 'a.q', 'b.q')).toEqual([1, 2])
        s.step()
        expect(outputs(s, 'a.q', 'b.q')).toEqual([2, 1])
    })

    test('in the middle of going back leaves no old cycles behind', () => {
        const s = open(pcCounter, 10)
        stepN(s, 15)
        backTo(s, 12)
        s.reset()
        stepN(s, 3)
        backTo(s, 0)
        expect(s.view.canBack).toBe(false)
    })

    test('keeps the program that was loaded last, and the switches as they are', () => {
        const s = new Session(documentOf(mips, demo))
        const word = at(s).get('imem.instr')
        stepN(s, 4)
        s.reset()
        expect(at(s).get('imem.instr')).toBe(word)
        const sw = open({ version: 1, wires: [], components: [{ id: 'sw', type: 'SwitchBank', params: { signals: { sel: 1 } } }] })
        sw.step()
        sw.set('sw', 'sel', 1)
        sw.reset()
        expect(at(sw).get('sw.sel')).toBe(1)
    })

    test('shows the error and keeps the cycle when cycle 0 can’t settle with the switches as they are', () => {
        // the PC starts at 2, misaligned for the DataMem it addresses once memRead is on
        const s = open({
            version: 1,
            components: [
                { id: 'pc', type: 'Register', params: { initial: 2 } },
                { id: 'two', type: 'Constant', params: { value: 2 } },
                { id: 'add', type: 'Adder' },
                { id: 'sw', type: 'SwitchBank', params: { signals: { memRead: 1 } } },
                { id: 'dmem', type: 'DataMem' },
            ],
            wires: [
                { from: 'pc.q', to: 'add.a' },
                { from: 'two.out', to: 'add.b' },
                { from: 'add.sum', to: 'pc.d' },
                { from: 'pc.q', to: 'dmem.addr' },
                { from: 'sw.memRead', to: 'dmem.memRead' },
            ],
        })
        s.step()
        s.set('sw', 'memRead', 1)
        const before = at(s), epoch = s.epoch
        s.reset()
        expect(s.view.error).toEqual({ action: 'reset', message: expect.stringMatching(/misaligned/) })
        expect(at(s)).toBe(before)
        expect(s.view.canBack).toBe(true)
        expect(s.epoch).toBe(epoch)
        s.set('sw', 'memRead', 0)
        s.reset()
        expect(s.view.error).toBeNull()
        expect(at(s).number).toBe(0)
    })
})

describe('Loading a program', () => {
    test('after stepping gives cycle 0 with nothing to go back to', () => {
        const s = new Session(documentOf(mips, demo))
        stepN(s, 3)
        expect(s.view.canBack).toBe(true)
        s.edit(loadProgram(sumLoop))
        expect(at(s).number).toBe(0)
        expect(s.view.canBack).toBe(false)
    })
})
