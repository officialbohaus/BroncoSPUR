// P&H 4-bit ALU-control codes (see docs/BroncoSPUR/Decisions/Abstraction Level.md),
// shared by Alu, AluControl, the templates and the UI's ALU drawing.

/** The operations the ALU performs. */
export type AluOpName = 'and' | 'or' | 'add' | 'sub' | 'slt'

/** Each operation's 4-bit code on the ALU's `op` input. */
export const ALU_OP: Record<AluOpName, number> = {
    and: 0b0000,
    or:  0b0001,
    add: 0b0010,
    sub: 0b0110,
    slt: 0b0111,
}
