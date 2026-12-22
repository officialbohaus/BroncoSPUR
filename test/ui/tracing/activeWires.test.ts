import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import type { CircuitFile } from '#src/sim/types.ts'
import { mips } from '#src/templates/mips.ts'
import { demo, sumLoop } from '#src/templates/programs.ts'
import { Session } from '#src/ui/session/session.ts'
import { activeInputs, activity, dependencies } from '#src/ui/tracing/activeWires.ts'

describe('activity', () => {
    test('is kept with its cycle: Back finds the same answer', () => {
        const s = new Session(mips, demo.words)
        const before = activity(s.view.cycle)
        s.step()
        expect(activity(s.view.cycle)).not.toBe(before)
        s.back()
        expect(activity(s.view.cycle)).toBe(before)
    })

    test('two Sessions keep separate answers', () => {
        const a = new Session(mips, demo.words), b = new Session(mips, sumLoop.words)
        const ofA = activity(a.view.cycle), ofB = activity(b.view.cycle)
        expect(activity(a.view.cycle)).toBe(ofA)
        expect(activity(b.view.cycle)).toBe(ofB)
    })

    test('follows the current instruction: addi uses the immediate, add uses the second register', () => {
        const sim = new Simulator(mips)
        const addi = sim.start(demo.words)
        const add = sim.step(sim.step(addi))
        expect([activeInputs(addi).has('aluSrcMux.b'), activeInputs(addi).has('aluSrcMux.a')]).toEqual([true, false])
        expect([activeInputs(add).has('aluSrcMux.b'), activeInputs(add).has('aluSrcMux.a')]).toEqual([false, true])
    })
})

describe('dependencies', () => {
    test('a mux with nothing wired to sel reads 0, so its output depends on a', () => {
        const mux: CircuitFile = { version: 1, components: [{ id: 'm', type: 'Mux2' }], wires: [], layout: { nodes: {} } }
        expect(dependencies(new Simulator(mux).start(), 'm', 'out')).toEqual(['sel', 'a'])
    })
})
