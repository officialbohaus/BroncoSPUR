import { describe, expect, test } from 'vitest'
import { mips } from '#src/templates/mips.ts'
import { demo, sumLoop } from '#src/templates/programs.ts'
import { Session } from '#src/ui/session/session.ts'

const circuit = mips
const text = (s: Session) => s.cycle.records.at(-1)?.tokens?.map(t => t.text).join('') ?? null

describe('Session', () => {
    test('starts at cycle 0 with one record and nothing changed', () => {
        const s = new Session(circuit, demo.words)
        expect(s.cycle.cycle.number).toBe(0)
        expect(s.cycle.records).toHaveLength(1)
        expect(s.cycle.changed.size).toBe(0)
        expect(s.canStep).toBe(true)
    })

    test('Step pushes a record and lights what changed; Back pops both', () => {
        const s = new Session(circuit, demo.words)
        s.step()
        expect(s.cycle.cycle.number).toBe(1)
        expect(s.cycle.records.map(r => r.cycle)).toEqual([0, 1])
        expect(s.cycle.changed.has('regs[8]')).toBe(true)   // addi $t0, $zero, 5
        s.back()
        expect(s.cycle.cycle.number).toBe(0)
        expect(s.cycle.records.map(r => r.cycle)).toEqual([0])
        expect(s.cycle.changed.size).toBe(0)
    })

    test('the view is a new object after a change and the same one until then', () => {
        const s = new Session(circuit, demo.words)
        const before = s.cycle
        expect(s.cycle).toBe(before)
        s.step()
        expect(s.cycle).not.toBe(before)
        expect(s.cycle.version).toBe(before.version + 1)
    })

    test('subscribers hear every change until they unsubscribe', () => {
        const s = new Session(circuit, demo.words)
        let heard = 0
        const stop = s.subscribe(() => heard++)
        s.step()
        s.back()
        stop()
        s.step()
        expect(heard).toBe(2)
    })

    test('a failed set keeps the cycle, shows the error and blocks Step until dismissed', () => {
        const s = new Session(circuit, demo.words)
        const version = s.cycle.version
        s.set('nope', 'x', 1)
        expect(s.cycle.error).toMatch(/no such component/)
        expect(s.cycle.version).toBe(version)
        expect(s.canStep).toBe(false)
        s.dismissError()
        expect(s.cycle.error).toBeNull()
        expect(s.canStep).toBe(true)
    })

    test('Reset and load go back to cycle 0 and move the epoch on', () => {
        const s = new Session(circuit, demo.words)
        s.step()
        s.step()
        s.reset()
        expect(s.cycle.cycle.number).toBe(0)
        expect(s.cycle.records).toHaveLength(1)
        expect(s.epoch).toBe(1)
        s.load(sumLoop.words)
        expect(s.epoch).toBe(2)
        expect(text(s)).toBe(text(new Session(circuit, sumLoop.words)))
    })

    test('runs to the end of the program, then Step is off', () => {
        const s = new Session(circuit, demo.words)
        for (let i = 0; i < 100 && s.canStep; i++) s.step()
        expect(s.canStep).toBe(false)
        expect(text(s)).toBeNull()
    })
})
