import { describe, expect, test } from 'vitest'
import type { Cycle } from '#src/sim/cycle.ts'
import { Simulator } from '#src/sim/simulator.ts'
import type { CircuitFile } from '#src/sim/types.ts'
import { mips } from '#src/templates/mips.ts'
import { demo, sumLoop } from '#src/templates/programs.ts'
import { documentOf } from '#src/session/document.ts'
import { loadProgram } from '#src/session/edits.ts'
import { Session } from '#src/session/session.ts'
import { activeInputs, activity } from '#src/session/activity.ts'
import { traceFields } from '#src/session/fieldTrace.ts'
import { currentCycle } from './currentCycle.ts'

describe('activity', () => {
    test('is kept with its cycle: Back finds the same answer', () => {
        const s = new Session(documentOf(mips, demo))
        const before = activity(currentCycle(s.view))
        s.step()
        expect(activity(currentCycle(s.view))).not.toBe(before)
        s.back()
        expect(activity(currentCycle(s.view))).toBe(before)
    })

    test('two Sessions keep separate answers', () => {
        const a = new Session(documentOf(mips, demo)), b = new Session(documentOf(mips, sumLoop))
        const ofA = activity(currentCycle(a.view)), ofB = activity(currentCycle(b.view))
        expect(activity(currentCycle(a.view))).toBe(ofA)
        expect(activity(currentCycle(b.view))).toBe(ofB)
    })

    test('follows the current instruction: addi uses the immediate, add uses the second register', () => {
        const sim = new Simulator(mips)
        const addi = sim.start(demo.words)
        const add = sim.step(sim.step(addi))
        expect([activeInputs(addi).has('aluSrcMux.b'), activeInputs(addi).has('aluSrcMux.a')]).toEqual([true, false])
        expect([activeInputs(add).has('aluSrcMux.b'), activeInputs(add).has('aluSrcMux.a')]).toEqual([false, true])
    })
})

describe('used wires and field traces after Reset, load and set', () => {
    /** Both answers for a cycle: its used wires, and the traces of rt and imm. */
    const answers = (cycle: Cycle) => ({
        activity: activity(cycle),
        traces: traceFields(cycle, [{ key: 'rt', fields: ['rt'] }, { key: 'imm', fields: ['imm'] }]),
    })

    /** Steps to Demo's `add` (cycle 2), asks for both answers, acts, then compares with a fresh Simulator's cycle. */
    const check = (circuit: CircuitFile, act: (s: Session) => void, fresh: (sim: Simulator) => Cycle) => {
        const s = new Session(documentOf(circuit, demo))
        s.step()
        s.step()
        const before = answers(currentCycle(s.view))
        act(s)
        const expected = answers(fresh(new Simulator(circuit)))
        // each answer must have something to update, or a stale one would pass
        expect(expected.activity).not.toEqual(before.activity)
        expect(expected.traces).not.toEqual(before.traces)
        expect(answers(currentCycle(s.view))).toEqual(expected)
    }

    test('Reset', () => {
        check(mips, s => s.reset(), sim => sim.start(demo.words))
    })

    test('load', () => {
        check(mips, s => s.edit(loadProgram(sumLoop)), sim => sim.start(sumLoop.words))
    })

    test('set', () => {
        // the MIPS template with ALUSrc set by hand, so the switch picks the ALU's second operand
        const switched: CircuitFile = {
            ...mips,
            components: [...mips.components, { id: 'sw', type: 'SwitchBank', params: { signals: { sel: 1 } } }],
            wires: mips.wires.map(w => w.to === 'aluSrcMux.sel' ? { ...w, from: 'sw.sel' } : w),
        }
        check(switched, s => s.set('sw', 'sel', 1),
            sim => sim.set(sim.step(sim.step(sim.start(demo.words))), 'sw', 'sel', 1))
    })
})
