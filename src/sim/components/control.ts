import { trunc } from "#src/sim/bits.ts"
import { ALU_OP } from "#src/sim/components/basic.ts"
import { CONTROL_SIGNALS, MIPS_ALUOP, MIPS_CONTROL, MIPS_FUNCT, type ControlRow } from "#src/sim/components/decodeTables.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// Decoders never throw. InstrMem reads 0x00000000 before a program is loaded and
// past its last instruction, and settle() runs then too, so an unknown code has to
// decode to something harmless (see "Decide first" in docs/BroncoSPUR/Checkpoints.md).

const width = (signal: string) => signal === 'ALUOp' ? 2 : 1

// All-zero signals: no register write, no memory access, no branch.
const NO_OP = Object.fromEntries(CONTROL_SIGNALS.map(s => [s, 0]))

// Main control: opcode -> the P&H control signals. Unknown opcodes give all zeros.
export const control = ({ table = MIPS_CONTROL }: { table?: Record<number, ControlRow> } = {}): ComponentDef => ({
    inputs: [{ name: 'opcode', width: 6 }],
    outputs: CONTROL_SIGNALS.map(name => ({ name, width: width(name) })),
    combInputs: ['opcode'],
    evaluate: ({ opcode }) => {
        const row = table[opcode]
        if (!row) return NO_OP
        // don't-cares (null) simulate as 0
        return Object.fromEntries(CONTROL_SIGNALS.map(s => [s, row[s] ?? 0]))
    },
})

// ALU control: ALUOp + funct -> the 4-bit ALU code. 00 -> add, 01 -> sub,
// 10 -> decoded from funct. Anything unknown -> add.
export const aluControl = (): ComponentDef => ({
    inputs: [{ name: 'ALUOp', width: 2 }, { name: 'funct', width: 6 }],
    outputs: [{ name: 'op', width: 4 }],
    combInputs: ['ALUOp', 'funct'],
    evaluate: ({ ALUOp, funct }) => {
        const name = ALUOp === 0b10
            ? MIPS_FUNCT[funct as keyof typeof MIPS_FUNCT]
            : MIPS_ALUOP[ALUOp as keyof typeof MIPS_ALUOP]
        return { op: ALU_OP[name ?? 'add'] }
    },
})

// Manual control: control signals set by hand instead of decoded from an instruction
// (the switch bank in docs/BroncoSPUR/Decisions/Control Signals.md). One output per
// signal, named after it, holding its value until it's set again: clock edges don't
// change it. `signals` maps each name to its width, in port order; `initial` gives
// starting values (missing ones start at 0).
export const switchBank = ({ signals = { out: 1 }, initial = {} }: {
    signals?: Record<string, number>
    initial?: Record<string, number>
} = {}): ComponentDef<Record<string, number>> => {
    const names = Object.keys(signals)
    return {
        inputs: [],
        outputs: names.map(name => ({ name, width: signals[name] })),
        combInputs: [],
        initState: () => Object.fromEntries(names.map(n => [n, trunc(initial[n] ?? 0, signals[n])])),
        evaluate: (_in, state) => ({ ...state }),
        set: (state, key, value) => {
            if (!(key in signals)) throw new Error(`SwitchBank: no signal "${key}" (has ${names.join(", ")})`)
            return { ...state, [key]: trunc(value, signals[key]) }
        },
    }
}
