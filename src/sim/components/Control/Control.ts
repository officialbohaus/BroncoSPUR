import { CONTROL_SIGNALS, MIPS_CONTROL, type ControlRow } from "#src/sim/shared/decodeTables.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// Decoders never throw. InstrMem reads 0x00000000 before a program is loaded and
// past its last instruction, and settle() runs then too, so an unknown code has to
// decode to something harmless (see "Decide first" in site/src/content/docs/History/Checkpoints.md).

const width = (signal: string) => signal === 'ALUOp' ? 2 : 1

// All-zero signals: no register write, no memory access, no branch.
const NO_OP = Object.fromEntries(CONTROL_SIGNALS.map(s => [s, 0]))

/**
 * Main control: decodes the instruction's opcode into P&H's control signals (Figure 4.18,
 * plus `addi`), from a decode table stored as data.
 *
 * @param [table=MIPS_CONTROL] The decode table: opcode → one value per signal, with `null`
 *    for a don't-care. The default is the MIPS table in `src/sim/shared/decodeTables.ts`.
 * @port opcode The instruction's opcode field, bits 31–26.
 * @port RegDst 1 writes the register named by `rd` (R-type), 0 the one named by `rt`.
 * @port ALUSrc 1 takes the ALU's second operand from the sign-extended immediate, 0 from
 *    the `rt` register.
 * @port MemtoReg 1 writes the word loaded from memory back to the register file, 0 the ALU
 *    result.
 * @port RegWrite 1 writes a register on the clock edge.
 * @port MemRead 1 reads data memory.
 * @port MemWrite 1 writes data memory on the clock edge.
 * @port Branch 1 for `beq`: the PC takes the branch target if the ALU's `zero` is also 1.
 * @port ALUOp 2 bits, to AluControl: `00` add, `01` subtract, `10` decide from `funct`.
 * @example { id: 'control', type: 'Control' }
 * @note Don't-cares (`null`, P&H's X) simulate as 0, and the canvas shows them as X.
 * @note Decoders never throw: an opcode that isn't in the table gives all zeros, which
 *    writes nothing and doesn't branch. See AluControl for why.
 */
export default ({ table = MIPS_CONTROL }: { table?: Record<number, ControlRow> } = {}): ComponentDef => ({
    inputs: [{ name: 'opcode', width: 6 }],
    outputs: CONTROL_SIGNALS.map(name => ({ name, width: width(name) })),
    combInputs: ['opcode'],
    controlOutputs: [...CONTROL_SIGNALS],
    evaluate: ({ opcode }) => {
        const row = table[opcode]
        if (!row) return NO_OP
        // don't-cares (null) simulate as 0
        return Object.fromEntries(CONTROL_SIGNALS.map(s => [s, row[s] ?? 0]))
    },
})
