// Decode tables for Control and AluControl, as plain data (see
// docs/BroncoSPUR/Decisions/Control Signals.md). `null` is a don't-care (P&H's X):
// displayed as X, simulated as 0.

export const CONTROL_SIGNALS = [
    'RegDst', 'ALUSrc', 'MemtoReg', 'RegWrite', 'MemRead', 'MemWrite', 'Branch', 'ALUOp',
] as const
export type ControlSignal = typeof CONTROL_SIGNALS[number]
export type ControlRow = Record<ControlSignal, number | null>

/** Main control, keyed by opcode: P&H Figure 4.18 plus `addi`. */
export const MIPS_CONTROL: Record<number, ControlRow> = {
    // R-format
    0x00: { RegDst: 1,    ALUSrc: 0, MemtoReg: 0,    RegWrite: 1, MemRead: 0, MemWrite: 0, Branch: 0, ALUOp: 0b10 },
    // lw
    0x23: { RegDst: 0,    ALUSrc: 1, MemtoReg: 1,    RegWrite: 1, MemRead: 1, MemWrite: 0, Branch: 0, ALUOp: 0b00 },
    // sw
    0x2B: { RegDst: null, ALUSrc: 1, MemtoReg: null, RegWrite: 0, MemRead: 0, MemWrite: 1, Branch: 0, ALUOp: 0b00 },
    // beq
    0x04: { RegDst: null, ALUSrc: 0, MemtoReg: null, RegWrite: 0, MemRead: 0, MemWrite: 0, Branch: 1, ALUOp: 0b01 },
    // addi
    0x08: { RegDst: 0,    ALUSrc: 1, MemtoReg: 0,    RegWrite: 1, MemRead: 0, MemWrite: 0, Branch: 0, ALUOp: 0b00 },
}

/** ALU control for ALUOp = 10 (R-type), keyed by funct. Values are ALU_OP names. */
export const MIPS_FUNCT = {
    0x20: 'add',
    0x22: 'sub',
    0x24: 'and',
    0x25: 'or',
    0x2A: 'slt',
} as const

/** ALU control for the other ALUOp values. */
export const MIPS_ALUOP = {
    0b00: 'add',   // lw, sw, addi: address / immediate add
    0b01: 'sub',   // beq: compare
} as const
