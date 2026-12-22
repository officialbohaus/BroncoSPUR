import { describe, expect, test } from 'vitest'
import { circuitRegisters, hiddenLook, SPECIAL_REGISTERS, splitRegisters, writtenRegisters } from '#src/ui/panels/registers.ts'
import { mips } from '#src/templates/mips.ts'
import { stub } from '#src/templates/stub.ts'
import type { CycleRecord } from '#src/session/cycleRecord.ts'

const zeros = () => Array<number>(32).fill(0)
const row = (effect: CycleRecord['effect']): CycleRecord => ({ cycle: 0, pc: 0, word: 0, tokens: [], effect })

describe('splitRegisters', () => {
    test('at the start only the special registers are listed', () => {
        const { listed, hidden } = splitRegisters(zeros(), {}, new Set())
        expect(listed).toEqual(SPECIAL_REGISTERS)
        expect(hidden).toHaveLength(27)
    })

    test('a register away from its starting value is listed, in register order', () => {
        const regs = zeros()
        regs[9] = 3
        regs[8] = 5
        expect(splitRegisters(regs, {}, new Set()).listed).toEqual([0, 8, 9, 28, 29, 30, 31])
    })

    test('the starting value comes from init, so a template value is not "changed"', () => {
        const regs = zeros()
        regs[16] = 0xFFFFFFFF
        expect(splitRegisters(regs, { 16: -1 }, new Set()).listed).not.toContain(16)
        expect(splitRegisters(zeros(), { 16: 7 }, new Set()).listed).toContain(16)   // back at 0: changed
    })

    test('a register that was written is listed even if its value is back to the start', () => {
        expect(splitRegisters(zeros(), {}, new Set([12])).listed).toContain(12)
    })
})

describe('overrides', () => {
    test('clicking moves a register either way, whatever the automatic choice', () => {
        const regs = zeros()
        regs[8] = 5
        const { listed, hidden } = splitRegisters(regs, {}, new Set(), new Map([[8, 'hidden'], [29, 'hidden'], [12, 'shown']]))
        expect(listed).toEqual([0, 12, 28, 30, 31])
        expect(hidden).toContain(8)
        expect(hidden).toContain(29)
    })
})

describe('hiddenLook', () => {
    test('lime if it changed on the last step, before anything else', () => {
        expect(hiddenLook(5, 0, true)).toBe('changed')
        expect(hiddenLook(0, 0, true)).toBe('changed')
    })

    test('white for a nonzero value other than its start, gray otherwise', () => {
        expect(hiddenLook(5, 0, false)).toBe('set')
        expect(hiddenLook(0xFFFFFFFF, 0, false)).toBe('set')
        expect(hiddenLook(7, 7, false)).toBe('plain')   // at its start
        expect(hiddenLook(0, 7, false)).toBe('plain')   // zero
        expect(hiddenLook(0, 0, false)).toBe('plain')
    })
})

describe('writtenRegisters', () => {
    test('every past register write, but not the pending one', () => {
        const rows = [
            row({ kind: 'reg', reg: 8, value: 5 }),
            row({ kind: 'mem', addr: 4, value: 3 }),
            row({ kind: 'reg', reg: 12, value: 0 }),
            row({ kind: 'reg', reg: 13, value: 1 }),   // current row: not yet
        ]
        expect([...writtenRegisters(rows)].sort((a, b) => a - b)).toEqual([8, 12])
    })
})

describe('circuitRegisters', () => {
    test("every template's PC is listed, with its width", () => {
        expect(circuitRegisters(stub)).toEqual([{ id: 'pc', width: 32 }])
        expect(circuitRegisters(mips)).toEqual([{ id: 'pc', width: 32 }])
    })

    test('lists Register components only, in circuit order, with a width param honoured', () => {
        const circuit = {
            version: 1 as const,
            components: [
                { id: 'b', type: 'Register', params: { width: 8 } },
                { id: 'regs', type: 'RegFile' },
                { id: 'a', type: 'Register' },
            ],
            wires: [],
        }
        expect(circuitRegisters(circuit)).toEqual([{ id: 'b', width: 8 }, { id: 'a', width: 32 }])
    })

    test('leaves out a Register that can’t be read', () => {
        const components = [{ id: 'a', type: 'Register', params: { widht: 8 } }, { id: 'b', type: 'Register' }]
        expect(circuitRegisters({ version: 1, components, wires: [] })).toEqual([{ id: 'b', width: 32 }])
    })
})
