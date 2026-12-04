import { describe, expect, test } from 'vitest'
import { disassemble, disassembleTokens } from '#src/sim/tools/disassembler.ts'

describe('disassemble', () => {
    test.each([
        [0x01095020, 'add $t2, $t0, $t1'],
        [0x01487022, 'sub $t6, $t2, $t0'],
        [0x01095024, 'and $t2, $t0, $t1'],
        [0x01095025, 'or $t2, $t0, $t1'],
        [0x0128682A, 'slt $t5, $t1, $t0'],
        [0x8D090004, 'lw $t1, 4($t0)'],
        [0xAD0A0004, 'sw $t2, 4($t0)'],
        [0x114B0001, 'beq $t2, $t3, 1'],
        [0x20080005, 'addi $t0, $zero, 5'],
    ])('0x%s -> %s', (word, text) => {
        expect(disassemble(word)).toBe(text)
    })

    test('negative immediates are signed decimal', () => {
        expect(disassemble(0x1109FFFE)).toBe('beq $t0, $t1, -2')
        expect(disassemble(0x2008FFFF)).toBe('addi $t0, $zero, -1')
        expect(disassemble(0x8FBFFFFC)).toBe('lw $ra, -4($sp)')
    })

    test('anything else is unknown, and never throws', () => {
        expect(disassemble(0x00000000)).toBe('unknown 0x00000000')   // sll $0, $0, 0
        expect(disassemble(0x08000000)).toBe('unknown 0x08000000')   // j
        expect(disassemble(0xFFFFFFFF)).toBe('unknown 0xFFFFFFFF')
    })
})

describe('disassembleTokens', () => {
    const fields = (word: number) => disassembleTokens(word).filter(t => t.fields).map(t => [t.text, t.fields])

    test('each operand comes from its field, and lw/sw split the address', () => {
        expect(fields(0x8D090004)).toEqual([['lw', ['opcode']], ['$t1', ['rt']], ['4', ['imm']], ['$t0', ['rs']]])
        expect(fields(0x114B0001)).toEqual([['beq', ['opcode']], ['$t2', ['rs']], ['$t3', ['rt']], ['1', ['imm']]])
        expect(fields(0x20080005)).toEqual([['addi', ['opcode']], ['$t0', ['rt']], ['$zero', ['rs']], ['5', ['imm']]])
    })

    test('an R-type mnemonic comes from opcode and funct', () => {
        expect(fields(0x01095020)).toEqual([['add', ['opcode', 'funct']], ['$t2', ['rd']], ['$t0', ['rs']], ['$t1', ['rt']]])
    })

    test('unknown words have no fields', () => {
        expect(fields(0xFFFFFFFF)).toEqual([])
    })
})
