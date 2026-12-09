import { CONTROL_SIGNALS, MIPS_CONTROL, type ControlRow } from "#src/sim/shared/decodeTables.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// Decoders never throw. InstrMem reads 0x00000000 before a program is loaded and
// past its last instruction, and settle() runs then too, so an unknown code has to
// decode to something harmless (see "Decide first" in docs/BroncoSPUR/Checkpoints.md).

const width = (signal: string) => signal === 'ALUOp' ? 2 : 1

// All-zero signals: no register write, no memory access, no branch.
const NO_OP = Object.fromEntries(CONTROL_SIGNALS.map(s => [s, 0]))

/** Main control: opcode -> the P&H control signals. Unknown opcodes give all zeros. */
export default ({ table = MIPS_CONTROL }: { table?: Record<number, ControlRow> } = {}): ComponentDef => ({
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
