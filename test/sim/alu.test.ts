import { describe, expect, test } from 'vitest'
import alu from '#src/sim/components/Arithmetic/Alu.ts'
import { ALU_OP } from '#src/sim/shared/aluOps.ts'
import { describe as describePorts } from '#src/sim/library.ts'

const run = (a: number, b: number, op: number, width = 32) => alu({ width }).evaluate({ a, b, op }, undefined)

describe('Alu', () => {
    test('uses the P&H 4-bit ALU-control codes', () => {
        expect(ALU_OP).toEqual({ and: 0b0000, or: 0b0001, add: 0b0010, sub: 0b0110, slt: 0b0111 })
    })

    test('has a 4-bit op input and a 1-bit zero output', () => {
        expect(describePorts('Alu')).toMatchObject({
            inputs: [{ name: 'a', width: 32 }, { name: 'b', width: 32 }, { name: 'op', width: 4 }],
            outputs: [{ name: 'out', width: 32 }, { name: 'zero', width: 1 }],
        })
    })

    test.each([
        ['and', 0b1100, 0b1010, 0b1000],
        ['or',  0b1100, 0b1010, 0b1110],
        ['add', 7, 5, 12],
        ['sub', 7, 5, 2],
    ] as const)('%s', (name, a, b, out) => {
        expect(run(a, b, ALU_OP[name]).out).toBe(out)
    })

    test('add wraps at the width', () => {
        expect(run(0xFFFFFFFF, 1, ALU_OP.add).out).toBe(0)
    })

    test('sub below zero gives the unsigned two\'s-complement result', () => {
        expect(run(0, 1, ALU_OP.sub).out).toBe(0xFFFFFFFF)
    })

    test('slt compares as signed numbers', () => {
        expect(run(1, 2, ALU_OP.slt).out).toBe(1)
        expect(run(2, 1, ALU_OP.slt).out).toBe(0)
        expect(run(2, 2, ALU_OP.slt).out).toBe(0)
        // -1 < 1 when signed (an unsigned compare would say 0xFFFFFFFF > 1)
        expect(run(0xFFFFFFFF, 1, ALU_OP.slt).out).toBe(1)
        expect(run(1, 0xFFFFFFFF, ALU_OP.slt).out).toBe(0)
    })

    test('slt respects a narrower width', () => {
        // 0b1000 is -8 as a 4-bit signed value
        expect(run(0b1000, 0b0001, ALU_OP.slt, 4).out).toBe(1)
    })

    test('zero is 1 exactly when the result is 0 (as beq uses it)', () => {
        expect(run(5, 5, ALU_OP.sub).zero).toBe(1)
        expect(run(5, 4, ALU_OP.sub).zero).toBe(0)
        expect(run(0xFFFFFFFF, 1, ALU_OP.add).zero).toBe(1)   // zero after wrapping
        expect(run(0, 0, ALU_OP.and).zero).toBe(1)
    })

    test('throws on an unknown op code', () => {
        expect(() => run(1, 2, 0b0011)).toThrow(/unknown op 0b0011/)
        expect(() => run(1, 2, 0b1100)).toThrow(/unknown op 0b1100/)
    })
})
