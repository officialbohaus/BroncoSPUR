import { describe, expect, test } from 'vitest'
import shiftLeft2 from '#src/sim/components/Wiring/ShiftLeft2.ts'
import signExtend from '#src/sim/components/Wiring/SignExtend.ts'
import slice from '#src/sim/components/Wiring/Slice.ts'
import { describe as describePorts } from '#src/sim/library.ts'
import { Simulator } from '#src/sim/simulator.ts'

const tap = (word: number, hi: number, lo: number) => slice({ hi, lo }).evaluate({ in: word }, undefined).out

describe('Slice', () => {
    // lw $t1, 4($t0)  = 100011 01000 01001 0000000000000100
    test.each([
        ['opcode', 31, 26, 0x23],
        ['rs',     25, 21, 8],
        ['rt',     20, 16, 9],
        ['imm',    15,  0, 4],
    ] as const)('I-type %s of 0x8D090004', (_, hi, lo, field) => {
        expect(tap(0x8D090004, hi, lo)).toBe(field)
    })

    // add $t2, $t0, $t1 = 000000 01000 01001 01010 00000 100000
    test.each([
        ['rd',    15, 11, 10],
        ['shamt', 10,  6, 0],
        ['funct',  5,  0, 0x20],
    ] as const)('R-type %s of 0x01095020', (_, hi, lo, field) => {
        expect(tap(0x01095020, hi, lo)).toBe(field)
    })

    test('the output is hi - lo + 1 bits wide', () => {
        expect(describePorts('Slice', { hi: 25, lo: 21 })).toMatchObject({
            inputs: [{ name: 'in', width: 32 }],
            outputs: [{ name: 'out', width: 5 }],
        })
    })

    test('single bits and the full word, unsigned', () => {
        expect(tap(0x80000000, 31, 31)).toBe(1)
        expect(tap(0xFFFFFFFF, 31, 0)).toBe(0xFFFFFFFF)
    })

    test('defaults to the whole input', () => {
        expect(describePorts('Slice').outputs).toMatchObject([{ name: 'out', width: 32 }])
    })

    test('a narrower input width slices within it', () => {
        expect(describePorts('Slice', { width: 16, hi: 15, lo: 12 })).toMatchObject({
            inputs: [{ name: 'in', width: 16 }],
            outputs: [{ name: 'out', width: 4 }],
        })
        expect(slice({ width: 16, hi: 15, lo: 12 }).evaluate({ in: 0xA000 }, undefined).out).toBe(0xA)
    })

    test.each([
        [{ hi: 3, lo: 5 }], [{ hi: 32, lo: 0 }], [{ hi: 4, lo: -1 }], [{ hi: 2.5, lo: 0 }], [{ width: 8, hi: 8, lo: 0 }],
    ])('rejects bad bounds %o', params => {
        expect(() => slice(params)).toThrow(/Slice: need lo <= hi|must be a whole number from 0 to 31/)
    })

    test('works inside a circuit, with the narrow output wired onward', () => {
        const sim = new Simulator({
            version: 1,
            components: [
                { id: 'word', type: 'Constant', params: { value: 0x8D090004 } },
                { id: 'rt', type: 'Slice', params: { hi: 20, lo: 16 } },
            ],
            wires: [{ from: 'word.out', to: 'rt.in' }],
        })
        const cycle = sim.start()
        expect(cycle.get('rt.out')).toBe(9)
    })

    test('a bad slice fails when the simulator is built', () => {
        expect(() => new Simulator({
            version: 1,
            components: [{ id: 'bad', type: 'Slice', params: { hi: 1, lo: 2 } }],
            wires: [],
        })).toThrow(/Slice/)
    })
})

describe('SignExtend', () => {
    const ext = (v: number, params = {}) => signExtend(params).evaluate({ in: v }, undefined).out

    test.each([
        [0x0004, 0x00000004],
        [0xFFFC, 0xFFFFFFFC],
        [0x7FFF, 0x00007FFF],
        [0x8000, 0xFFFF8000],
        [0x0000, 0x00000000],
    ])('0x%s -> 0x%s', (input, output) => {
        expect(ext(input)).toBe(output)
    })

    test('defaults to 16 -> 32 bits', () => {
        expect(describePorts('SignExtend')).toMatchObject({
            inputs: [{ name: 'in', width: 16 }],
            outputs: [{ name: 'out', width: 32 }],
        })
    })

    test('other widths', () => {
        expect(ext(0b1010, { from: 4, to: 8 })).toBe(0b11111010)
        expect(ext(0b0101, { from: 4, to: 8 })).toBe(0b00000101)
    })

    test.each([[{ from: 0 }], [{ from: 16, to: 8 }], [{ to: 33 }]])('rejects bad widths %o', params => {
        expect(() => signExtend(params)).toThrow(/SignExtend: need from <= to|must be a whole number from 1 to 32/)
    })
})

describe('ShiftLeft2', () => {
    const shl = (v: number) => shiftLeft2().evaluate({ in: v }, undefined).out

    test('multiplies by 4', () => {
        expect(shl(1)).toBe(4)
        expect(shl(0x00000005)).toBe(0x14)
    })

    test('drops the bits shifted off the top, and stays unsigned', () => {
        expect(shl(0xFFFFFFFF)).toBe(0xFFFFFFFC)
        expect(shl(0xC0000001)).toBe(0x00000004)
        expect(shl(0x20000000)).toBe(0x80000000)
    })

    test('a sign-extended negative offset stays negative', () => {
        // beq offset -2 words -> -8 bytes
        expect(shl(0xFFFFFFFE)).toBe(0xFFFFFFF8)
    })
})
