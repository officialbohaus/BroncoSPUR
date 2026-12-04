import { bits, toSigned } from "#src/sim/bits.ts"
import { MIPS_FUNCT } from "#src/sim/components/decodeTables.ts"

// For display only: turns an instruction word into assembly text. Covers the
// Dec 2 subset (add sub and or slt lw sw beq addi) and never throws.

export const REG_NAMES = [
    '$zero', '$at', '$v0', '$v1', '$a0', '$a1', '$a2', '$a3',
    '$t0', '$t1', '$t2', '$t3', '$t4', '$t5', '$t6', '$t7',
    '$s0', '$s1', '$s2', '$s3', '$s4', '$s5', '$s6', '$s7',
    '$t8', '$t9', '$k0', '$k1', '$gp', '$sp', '$fp', '$ra',
] as const

const hex8 = (w: number) => `0x${(w >>> 0).toString(16).toUpperCase().padStart(8, '0')}`

/** An instruction field, named as P&H names it (and as the MIPS preset's Slice ids). */
export type Field = 'opcode' | 'rs' | 'rt' | 'rd' | 'imm' | 'funct'

/**
 * One piece of disassembled text, with the instruction fields it comes from.
 * Punctuation and spaces have no fields. The mnemonic comes from `opcode`, plus
 * `funct` for R-type.
 */
export type Token = { text: string; fields?: readonly Field[] }

/**
 * The disassembly as tokens, so the UI can tie each part of the text to a field:
 * `lw $t1, 4($t0)` is `lw` (opcode), `$t1` (rt), `4` (imm) and `$t0` (rs).
 * Joining the texts gives `disassemble(word)`.
 */
export function disassembleTokens(word: number): Token[] {
    const opcode = bits(word, 31, 26)
    const rs = { text: REG_NAMES[bits(word, 25, 21)], fields: ['rs'] } as const
    const rt = { text: REG_NAMES[bits(word, 20, 16)], fields: ['rt'] } as const
    const rd = { text: REG_NAMES[bits(word, 15, 11)], fields: ['rd'] } as const
    const imm = { text: String(toSigned(bits(word, 15, 0), 16)), fields: ['imm'] } as const
    const op = (text: string): Token => ({ text, fields: ['opcode'] })
    const t = (text: string): Token => ({ text })
    const unknown = [t(`unknown ${hex8(word)}`)]

    switch (opcode) {
        case 0x00: {
            const name = MIPS_FUNCT[bits(word, 5, 0) as keyof typeof MIPS_FUNCT]
            return name
                ? [{ text: name, fields: ['opcode', 'funct'] }, t(' '), rd, t(', '), rs, t(', '), rt]
                : unknown
        }
        case 0x23: return [op('lw'), t(' '), rt, t(', '), imm, t('('), rs, t(')')]
        case 0x2B: return [op('sw'), t(' '), rt, t(', '), imm, t('('), rs, t(')')]
        case 0x04: return [op('beq'), t(' '), rs, t(', '), rt, t(', '), imm]
        case 0x08: return [op('addi'), t(' '), rt, t(', '), rs, t(', '), imm]
        default: return unknown
    }
}

/**
 * e.g. `0x8D090004` → `"lw $t1, 4($t0)"`. Immediates are signed decimal, and
 * `beq` shows its raw word offset (`beq $t0, $t1, -2`), as the instruction holds it.
 * Anything outside the subset gives `"unknown 0x…"`.
 */
export const disassemble = (word: number): string =>
    disassembleTokens(word).map(t => t.text).join('')
