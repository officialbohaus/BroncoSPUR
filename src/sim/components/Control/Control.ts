import { CONTROL_SIGNALS, MIPS_CONTROL, type ControlRow } from "#src/sim/shared/decodeTables.ts"
import { component, table } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// Decoders never throw. InstrMem reads 0x00000000 before a program is loaded and
// past its last instruction, and settle() runs then too, so an unknown code has to
// decode to something harmless (see "Decide first" in site/src/content/docs/History/Checkpoints.md).

const width = (signal: string) => signal === 'ALUOp' ? 2 : 1

const ABOUT: Record<(typeof CONTROL_SIGNALS)[number], string> = {
    RegDst: '1 writes the register named by `rd` (R-type), 0 the one named by `rt`.',
    ALUSrc: "1 takes the ALU's second operand from the sign-extended immediate, 0 from the `rt` register.",
    MemtoReg: '1 writes the word loaded from memory back to the register file, 0 the ALU result.',
    RegWrite: '1 writes a register on the clock edge.',
    MemRead: '1 reads data memory.',
    MemWrite: '1 writes data memory on the clock edge.',
    Branch: "1 for `beq`: the PC takes the branch target if the ALU's `zero` is also 1.",
    ALUOp: '2 bits, to AluControl: `00` add, `01` subtract, `10` decide from `funct`.',
}

// All-zero signals: no register write, no memory access, no branch.
const NO_OP = Object.fromEntries(CONTROL_SIGNALS.map(s => [s, 0]))

/**
 * @example { id: 'control', type: 'Control' }
 * @note Don't-cares (`null`, P&H's X) simulate as 0, and the canvas shows them as X.
 * @note Decoders never throw: an opcode that isn't in the table gives all zeros, which
 *    writes nothing and doesn't branch. See AluControl for why.
 */
export default component({
    summary: "Main control: decodes the instruction's opcode into P&H's control signals (Figure 4.18, plus " +
        '`addi`), from a decode table stored as data.',
    params: {
        table: table<Record<number, ControlRow>>("The decode table: opcode → one value per signal, with `null` for a don't-care. The " +
            'default is the MIPS table in `src/sim/shared/decodeTables.ts`.', {
            default: MIPS_CONTROL, defaultText: 'MIPS_CONTROL',
        }),
    },
    build: ({ table }): ComponentDef => ({
        inputs: [
            { name: 'opcode', width: 6, about: "The instruction's opcode field, bits 31–26." },
        ],
        outputs: CONTROL_SIGNALS.map(name => ({ name, width: width(name), about: ABOUT[name] })),
        combInputs: ['opcode'],
        controlOutputs: [...CONTROL_SIGNALS],
        evaluate: ({ opcode }) => {
            const row = table[opcode]
            if (!row) return NO_OP
            // don't-cares (null) simulate as 0
            return Object.fromEntries(CONTROL_SIGNALS.map(s => [s, row[s] ?? 0]))
        },
    }),
})
