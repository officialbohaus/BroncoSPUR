import { ALU_OP } from "#src/sim/shared/aluOps.ts"
import { MIPS_ALUOP, MIPS_FUNCT } from "#src/sim/shared/decodeTables.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * ALU control: ALUOp + funct -> the 4-bit ALU code. 00 -> add, 01 -> sub,
 * 10 -> decoded from funct. Anything unknown -> add (decoders never throw).
 */
export default (): ComponentDef => ({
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
