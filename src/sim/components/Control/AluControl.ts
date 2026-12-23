import { ALU_OP } from "#src/sim/shared/aluOps.ts"
import { MIPS_ALUOP, MIPS_FUNCT } from "#src/sim/shared/decodeTables.ts"
import { component } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @example { id: 'aluControl', type: 'AluControl' }
 * @note Decoders never throw: an `ALUOp` of `11`, or a `funct` that isn't in the table,
 *    gives add. InstrMem reads `0x00000000` before a program is loaded and past its end,
 *    and every settle evaluates the decoders, so an unknown code has to be harmless.
 *    `0x00000000` decodes as R-type with funct 0, which runs as `add $0, $0, $0`: a no-op,
 *    since `$0` ignores writes.
 * @note The tables are `MIPS_ALUOP` and `MIPS_FUNCT` in `src/sim/shared/decodeTables.ts`.
 */
export default component({
    summary: "ALU control: turns the 2-bit `ALUOp` from Control and the instruction's `funct` field into the ALU's " +
        "4-bit op code. The second level of P&H's two-level decode.",
    params: {},
    build: (): ComponentDef => ({
        inputs: [
            { name: 'ALUOp', width: 2, about: 'From Control: `00` add (`lw`, `sw`, `addi`), `01` subtract (`beq`), `10` decode `funct` ' +
                '(R-type).' },
            { name: 'funct', width: 6, about: "The instruction's funct field, bits 5–0. Used only when `ALUOp` is `10`: `100000` add, " +
                '`100010` sub, `100100` and, `100101` or, `101010` slt.' },
        ],
        outputs: [
            { name: 'op', width: 4, about: "The ALU's op code (`ALU_OP` in `src/sim/shared/aluOps.ts`)." },
        ],
        combInputs: ['ALUOp', 'funct'],
        controlOutputs: ['op'],
        outputUses: (_output, { ALUOp }) => ALUOp === 0b10 ? ['ALUOp', 'funct'] : ['ALUOp'],
        evaluate: ({ ALUOp, funct }) => {
            const name = ALUOp === 0b10
                ? MIPS_FUNCT[funct as keyof typeof MIPS_FUNCT]
                : MIPS_ALUOP[ALUOp as keyof typeof MIPS_ALUOP]
            return { op: ALU_OP[name ?? 'add'] }
        },
    }),
})
