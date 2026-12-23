import { describe, expect, test } from 'vitest'
import { mips } from '#src/templates/mips.ts'
import { demo, sumLoop } from '#src/templates/programs.ts'
import { documentOf } from '#src/session/document.ts'
import { loadProgram, move } from '#src/session/edits.ts'
import { Session } from '#src/session/session.ts'
import type { CircuitFile } from '#src/sim/types.ts'
import { currentCycle } from './currentCycle.ts'

const circuit = mips
const text = (s: Session) => s.view.records.at(-1)?.tokens?.map(t => t.text).join('') ?? null

describe('Session', () => {
    test('starts at cycle 0 with one record and nothing changed', () => {
        const s = new Session(documentOf(circuit, demo))
        expect(currentCycle(s.view).number).toBe(0)
        expect(s.view.records).toHaveLength(1)
        expect(s.view.changed.size).toBe(0)
        expect(s.canStep).toBe(true)
    })

    test('Step pushes a record and lights what changed; Back pops both', () => {
        const s = new Session(documentOf(circuit, demo))
        s.step()
        expect(currentCycle(s.view).number).toBe(1)
        expect(s.view.records.map(r => r.cycle)).toEqual([0, 1])
        expect(s.view.changed.has('regs[8]')).toBe(true)   // addi $t0, $zero, 5
        s.back()
        expect(currentCycle(s.view).number).toBe(0)
        expect(s.view.records.map(r => r.cycle)).toEqual([0])
        expect(s.view.changed.size).toBe(0)
    })

    test('the view is a new object after a change and the same one until then', () => {
        const s = new Session(documentOf(circuit, demo))
        const before = s.view
        expect(s.view).toBe(before)
        s.step()
        expect(s.view).not.toBe(before)
        expect(s.view.version).toBe(before.version + 1)
    })

    test('subscribers hear every change until they unsubscribe', () => {
        const s = new Session(documentOf(circuit, demo))
        let heard = 0
        const stop = s.subscribe(() => heard++)
        s.step()
        s.back()
        stop()
        s.step()
        expect(heard).toBe(2)
    })

    test('a failed set keeps the cycle, shows the error and blocks Step until dismissed', () => {
        const s = new Session(documentOf(circuit, demo))
        const version = s.view.version
        s.set('nope', 'x', 1)
        expect(s.view.error).toEqual({ action: 'set', message: expect.stringMatching(/no such component/) })
        expect(s.view.version).toBe(version)
        expect(s.canStep).toBe(false)
        s.dismissError()
        expect(s.view.error).toBeNull()
        expect(s.canStep).toBe(true)
    })

    test('Reset and load go back to cycle 0 and move the epoch on', () => {
        const s = new Session(documentOf(circuit, demo))
        s.step()
        s.step()
        s.reset()
        expect(currentCycle(s.view).number).toBe(0)
        expect(s.view.records).toHaveLength(1)
        expect(s.epoch).toBe(1)
        s.edit(loadProgram(sumLoop))
        expect(s.epoch).toBe(2)
        expect(text(s)).toBe(text(new Session(documentOf(circuit, sumLoop))))
    })

    test('runs to the end of the program, then Step is off', () => {
        const s = new Session(documentOf(circuit, demo))
        for (let i = 0; i < 100 && s.canStep; i++) s.step()
        expect(s.canStep).toBe(false)
        expect(text(s)).toBeNull()
    })
})

describe('a Session on a circuit that can’t run', () => {
    const narrow: CircuitFile = {
        ...mips, components: mips.components.map(c => c.id === 'pc' ? { ...c, params: { width: 8 } } : c),
    }
    /** Reads memory at address 2, which isn't word-aligned. That shows only once the values settle. */
    const misaligned: CircuitFile = {
        version: 1,
        components: [{ id: 'addr', type: 'Constant', params: { value: 2 } }, { id: 'imem', type: 'InstrMem' }],
        wires: [{ from: 'addr.out', to: 'imem.addr' }],
        layout: { nodes: {} },
    }

    test('has no cycle, lists the problems, and every action does nothing', () => {
        const s = new Session(documentOf(narrow, demo))
        expect(s.view).toMatchObject({ cycle: null, records: [], canStep: false, canBack: false, error: null })
        expect(s.view.problems.map(p => p.code)).toContain('width-mismatch')
        const { view } = s
        s.step()
        s.back()
        s.reset()
        s.set('pc', 'd', 1)
        expect(s.view).toBe(view)
    })

    test('still takes edits', () => {
        const s = new Session(documentOf(narrow, demo))
        s.edit(move({ pc: { x: 16, y: 32 } }))
        s.edit(loadProgram(sumLoop))
        expect(s.document.layout.nodes.pc).toMatchObject({ x: 16, y: 32 })
        expect(s.document.program).toBe(sumLoop)
        expect(s.view.cycle).toBeNull()
    })

    test('a fault as cycle 0 settles is a problem too', () => {
        const s = new Session(documentOf(misaligned))
        expect(s.view.cycle).toBeNull()
        expect(s.view.problems).toEqual([expect.objectContaining({ severity: 'error', code: 'cannot-start', message: expect.stringMatching(/can’t start.*aligned/) })])
    })

    test('takes another program that can’t start either, and lists the new reason', () => {
        // The instruction at address 0 is itself used as a memory address.
        const s = new Session(documentOf({
            version: 1,
            components: [
                { id: 'zero', type: 'Constant', params: { value: 0 } }, { id: 'one', type: 'Constant', params: { value: 1, width: 1 } },
                { id: 'imem', type: 'InstrMem' }, { id: 'dmem', type: 'DataMem' },
            ],
            wires: [{ from: 'zero.out', to: 'imem.addr' }, { from: 'imem.instr', to: 'dmem.addr' }, { from: 'one.out', to: 'dmem.memRead' }],
            layout: { nodes: {} },
        }, { name: 'One', words: [1] }))
        const reasons = () => s.view.problems.filter(p => p.severity === 'error').map(p => [p.code, p.message])
        expect(reasons()).toEqual([['cannot-start', expect.stringMatching(/0x1$/)]])

        const two = { name: 'Two', words: [2] }
        s.edit(loadProgram(two))
        expect(s.document.program).toBe(two)
        expect(s.view.cycle).toBeNull()
        expect(reasons()).toEqual([['cannot-start', expect.stringMatching(/0x2$/)]])

        // one that starts clears the problem, and from then on one that can't is refused
        const four = { name: 'Four', words: [4] }
        s.edit(loadProgram(four))
        expect(reasons()).toEqual([])
        const { view } = s
        expect(currentCycle(view).number).toBe(0)
        expect(() => s.edit(loadProgram(two))).toThrow(/misaligned/)
        expect(s.document.program).toBe(four)
        expect(s.view).toBe(view)
    })

    test('a misaligned InstrMem takes another program, with the problem still listed', () => {
        const s = new Session(documentOf(misaligned, demo))
        s.edit(loadProgram(sumLoop))
        expect(s.document.program).toBe(sumLoop)
        expect(s.view.cycle).toBeNull()
        expect(s.view.problems.map(p => p.code)).toEqual(['cannot-start'])
    })

    test('a circuit with only warnings runs, with the warnings listed', () => {
        const s = new Session(documentOf({ ...misaligned, wires: [] }))
        expect(currentCycle(s.view).number).toBe(0)
        expect(s.view.problems.map(p => p.severity)).toEqual(['warning'])
    })
})
