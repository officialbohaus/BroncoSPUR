import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import { mips } from '#src/templates/mips.ts'
import { demo } from '#src/templates/programs.ts'
import { keyAction, ownsKeys, pressKey, type Clock, type KeyPress } from '#src/ui/session/mode.ts'

const key = (k: string, mods: Partial<KeyPress> = {}): KeyPress =>
    ({ key: k, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...mods })

const cmdZ = key('z', { metaKey: true })
const shiftCmdZ = key('Z', { metaKey: true, shiftKey: true })

/** A Clock over a real simulator, as the workbench's SimView is. */
const clockOf = (sim: Simulator): Clock => ({
    step: () => sim.step(),
    back: () => sim.back(),
    get canStep() { return true },
})

// Story #30, "Switch between simulating and editing". The UI scenarios ("Simulate mode
// locks the circuit", "Edit mode adds the editing tools and keeps the clock") need
// Playwright, which isn't set up yet.
describe('Switch between simulating and editing', () => {
    test('⌘Z never moves the clock', () => {
        const sim = new Simulator(mips)
        sim.load(demo.words)
        for (let i = 0; i < 4; i++) sim.step()
        const pc = sim.get('pc.q')
        const regs = [...sim.inspect<number[]>('regs')!]

        expect(pressKey(cmdZ, 'simulate', clockOf(sim))).toBe(true)
        expect(pressKey(shiftCmdZ, 'simulate', clockOf(sim))).toBe(true)

        expect(sim.cycle).toBe(4)
        expect(sim.get('pc.q')).toBe(pc)
        expect(sim.inspect<number[]>('regs')).toEqual(regs)
    })
})

describe('keyAction', () => {
    test('← and → are Back and Step in both modes', () => {
        for (const mode of ['simulate', 'edit'] as const) {
            expect(keyAction(key('ArrowLeft'), mode)).toBe('back')
            expect(keyAction(key('ArrowRight'), mode)).toBe('step')
        }
    })

    test('⌘Z and ⇧⌘Z are Undo and Redo in Edit mode, with Ctrl too', () => {
        expect(keyAction(cmdZ, 'edit')).toBe('undo')
        expect(keyAction(shiftCmdZ, 'edit')).toBe('redo')
        expect(keyAction(key('z', { ctrlKey: true }), 'edit')).toBe('undo')
    })

    test('⌘Z is swallowed in Simulate mode', () => {
        expect(keyAction(cmdZ, 'simulate')).toBe('swallow')
        expect(keyAction(shiftCmdZ, 'simulate')).toBe('swallow')
    })

    test('modified arrows and other keys are not ours', () => {
        expect(keyAction(key('ArrowLeft', { metaKey: true }), 'edit')).toBeNull()
        expect(keyAction(key('ArrowRight', { shiftKey: true }), 'edit')).toBeNull()
        expect(keyAction(key('z'), 'edit')).toBeNull()
        expect(keyAction(key('z', { metaKey: true, altKey: true }), 'edit')).toBeNull()
    })
})

describe('pressKey', () => {
    test('→ steps and ← steps back', () => {
        const sim = new Simulator(mips)
        sim.load(demo.words)
        pressKey(key('ArrowRight'), 'edit', clockOf(sim))
        expect(sim.cycle).toBe(1)
        pressKey(key('ArrowLeft'), 'edit', clockOf(sim))
        expect(sim.cycle).toBe(0)
    })

    test('→ does nothing when Step is disabled', () => {
        let steps = 0
        pressKey(key('ArrowRight'), 'simulate', { step: () => steps++, back: () => {}, canStep: false })
        expect(steps).toBe(0)
    })
})

describe('ownsKeys', () => {
    /** An element stand-in whose closest() matches when `inField` is true. */
    const element = (inField: boolean) => ({ closest: () => inField ? {} : null }) as unknown as EventTarget

    test('text fields, selects and editable text keep their keys', () => {
        expect(ownsKeys(element(true))).toBe(true)
    })

    test('anything else leaves them to the workbench', () => {
        expect(ownsKeys(element(false))).toBe(false)
        expect(ownsKeys(null)).toBe(false)
        expect(ownsKeys({} as EventTarget)).toBe(false)
    })
})
