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

/**
 * e.g. `0x8D090004` → `"lw $t1, 4($t0)"`. Immediates are signed decimal, and
 * `beq` shows its raw word offset (`beq $t0, $t1, -2`), as the instruction holds it.
 * Anything outside the subset gives `"unknown 0x…"`.
 */
export function disassemble(word: number): string {
    const opcode = bits(word, 31, 26)
    const rs = REG_NAMES[bits(word, 25, 21)]
    const rt = REG_NAMES[bits(word, 20, 16)]
    const rd = REG_NAMES[bits(word, 15, 11)]
    const imm = toSigned(bits(word, 15, 0), 16)

    switch (opcode) {
        case 0x00: {
            const name = MIPS_FUNCT[bits(word, 5, 0) as keyof typeof MIPS_FUNCT]
            return name ? `${name} ${rd}, ${rs}, ${rt}` : `unknown ${hex8(word)}`
        }
        case 0x23: return `lw ${rt}, ${imm}(${rs})`
        case 0x2B: return `sw ${rt}, ${imm}(${rs})`
        case 0x04: return `beq ${rs}, ${rt}, ${imm}`
        case 0x08: return `addi ${rt}, ${rs}, ${imm}`
        default: return `unknown ${hex8(word)}`
    }
}
