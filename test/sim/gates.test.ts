import { describe, expect, test } from "vitest"
import { Simulator } from "#src/sim/simulator.ts"
import type { Circuit } from '#src/sim/types.ts'
import and from '#src/sim/components/Logic/And.ts'
import nand from '#src/sim/components/Logic/Nand.ts'
import nor from '#src/sim/components/Logic/Nor.ts'
import not from '#src/sim/components/Logic/Not.ts'
import or from '#src/sim/components/Logic/Or.ts'
import xnor from '#src/sim/components/Logic/Xnor.ts'
import xor from '#src/sim/components/Logic/Xor.ts'

const g = { and, or, xor, nand, nor, xnor, not }

const ev = (def: ReturnType<typeof g.and>, a: number, b = 0) => def.evaluate({ a, b }, undefined).out

describe('two-input gates (1-bit truth tables)', () => {
    const cases: [string, ReturnType<typeof g.and>, number[]][] = [
        //                             a,b = 00 01 10 11
        ['and',  g.and({ width: 1 }),  [0, 0, 0, 1]],
        ['or',   g.or({ width: 1 }),   [0, 1, 1, 1]],
        ['xor',  g.xor({ width: 1 }),  [0, 1, 1, 0]],
        ['nand', g.nand({ width: 1 }), [1, 1, 1, 0]],
        ['nor',  g.nor({ width: 1 }),  [1, 0, 0, 0]],
        ['xnor', g.xnor({ width: 1 }), [1, 0, 0, 1]],
    ]
    for (const [name, def, expected] of cases) {
        test(name, () => {
            expect([ev(def, 0, 0), ev(def, 0, 1), ev(def, 1, 0), ev(def, 1, 1)]).toEqual(expected)
        })
    }
})

describe('gate widths', () => {
    test('bitwise across a full 32-bit word, never negative', () => {
        expect(ev(g.and(), 0xF0F0F0F0, 0xFFFF0000)).toBe(0xF0F00000)
        expect(ev(g.nor(), 0, 0)).toBe(0xFFFFFFFF)
    })

    test('inverting gates only set bits inside the output width', () => {
        expect(ev(g.nand({ width: 4 }), 0b1010, 0b1100)).toBe(0b0111)
    })

    test('mixed widths: narrower input is zero-extended, output is the wider width', () => {
        const def = g.or({ widthA: 8, widthB: 1 })
        expect(def.outputs[0].width).toBe(8)
        expect(ev(def, 0b1000_0000, 1)).toBe(0b1000_0001)
    })

    test('not inverts within its width', () => {
        expect(g.not({ width: 1 }).evaluate({ a: 0 }, undefined).out).toBe(1)
        expect(g.not({ width: 1 }).evaluate({ a: 1 }, undefined).out).toBe(0)
        expect(g.not({ width: 8 }).evaluate({ a: 0x0F }, undefined).out).toBe(0xF0)
    })
})

describe('gates in a circuit', () => {
    test('Branch AND Zero drives PCSrc', () => {
        const circuit = (branch: number, zero: number): Circuit => ({
            version: 1,
            components: [
                { id: 'branch', type: 'Constant', params: { value: branch, width: 1 } },
                { id: 'zero', type: 'Constant', params: { value: zero, width: 1 } },
                { id: 'pcsrc', type: 'And', params: { width: 1 } },
            ],
            wires: [
                { from: 'branch.out', to: 'pcsrc.a' },
                { from: 'zero.out', to: 'pcsrc.b' },
            ],
        })
        expect(new Simulator(circuit(1, 1)).start().get('pcsrc.out')).toBe(1)
        expect(new Simulator(circuit(1, 0)).start().get('pcsrc.out')).toBe(0)
        expect(new Simulator(circuit(0, 1)).start().get('pcsrc.out')).toBe(0)
    })

    test('every gate is registered in the library', () => {
        for (const type of ['And', 'Or', 'Xor', 'Nand', 'Nor', 'Xnor', 'Not']) {
            const c: Circuit = { version: 1, components: [{ id: 'g', type }], wires: [] }
            expect(() => new Simulator(c)).not.toThrow()
        }
    })
})
