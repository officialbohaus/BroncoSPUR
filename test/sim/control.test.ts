import { describe, expect, test } from 'vitest'
import { aluControl, control } from '#src/sim/components/control.ts'
import { ALU_OP } from '#src/sim/components/basic.ts'
import { describe as describePorts } from '#src/sim/library.ts'

const decode = (opcode: number) => control().evaluate({ opcode }, undefined)
const aluOp = (ALUOp: number, funct = 0) => aluControl().evaluate({ ALUOp, funct }, undefined).op

describe('Control', () => {
    // P&H Figure 4.18, plus addi. Don't-cares (X) simulate as 0.
    test.each([
        ['R-format', 0x00, { RegDst: 1, ALUSrc: 0, MemtoReg: 0, RegWrite: 1, MemRead: 0, MemWrite: 0, Branch: 0, ALUOp: 0b10 }],
        ['lw',       0x23, { RegDst: 0, ALUSrc: 1, MemtoReg: 1, RegWrite: 1, MemRead: 1, MemWrite: 0, Branch: 0, ALUOp: 0b00 }],
        ['sw',       0x2B, { RegDst: 0, ALUSrc: 1, MemtoReg: 0, RegWrite: 0, MemRead: 0, MemWrite: 1, Branch: 0, ALUOp: 0b00 }],
        ['beq',      0x04, { RegDst: 0, ALUSrc: 0, MemtoReg: 0, RegWrite: 0, MemRead: 0, MemWrite: 0, Branch: 1, ALUOp: 0b01 }],
        ['addi',     0x08, { RegDst: 0, ALUSrc: 1, MemtoReg: 0, RegWrite: 1, MemRead: 0, MemWrite: 0, Branch: 0, ALUOp: 0b00 }],
    ])('%s (opcode 0x%s)', (_, opcode, signals) => {
        expect(decode(opcode)).toEqual(signals)
    })

    test('an unknown opcode decodes to all zeros (a no-op), without throwing', () => {
        expect(Object.values(decode(0x02)).every(v => v === 0)).toBe(true)  // j
        expect(Object.values(decode(0x3F)).every(v => v === 0)).toBe(true)
    })

    test('outputs use the P&H names; ALUOp is 2 bits, the rest 1', () => {
        expect(describePorts('Control')).toEqual({
            inputs: [{ name: 'opcode', width: 6 }],
            outputs: [
                { name: 'RegDst', width: 1 }, { name: 'ALUSrc', width: 1 }, { name: 'MemtoReg', width: 1 },
                { name: 'RegWrite', width: 1 }, { name: 'MemRead', width: 1 }, { name: 'MemWrite', width: 1 },
                { name: 'Branch', width: 1 }, { name: 'ALUOp', width: 2 },
            ],
        })
    })
})

describe('AluControl', () => {
    test('ALUOp 00 -> add (lw, sw, addi), 01 -> sub (beq)', () => {
        expect(aluOp(0b00, 0x2A)).toBe(ALU_OP.add)   // funct ignored
        expect(aluOp(0b01, 0x20)).toBe(ALU_OP.sub)
    })

    test.each([
        [0x20, 'add'], [0x22, 'sub'], [0x24, 'and'], [0x25, 'or'], [0x2A, 'slt'],
    ] as const)('ALUOp 10 with funct 0x%s -> %s', (funct, name) => {
        expect(aluOp(0b10, funct)).toBe(ALU_OP[name])
    })

    test('an unknown funct or ALUOp gives add, without throwing', () => {
        expect(aluOp(0b10, 0x00)).toBe(ALU_OP.add)   // sll, the all-zero word
        expect(aluOp(0b11, 0x20)).toBe(ALU_OP.add)
    })
})
