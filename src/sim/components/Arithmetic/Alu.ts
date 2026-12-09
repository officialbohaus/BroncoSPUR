import { trunc, toSigned } from "#src/sim/bits.ts"
import { ALU_OP } from "#src/sim/shared/aluOps.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// op code -> operation. `width` is needed for slt, which compares as signed.
const ALU_FN: Record<number, (a: number, b: number, width: number) => number> = {
    [ALU_OP.and]: (a, b) => a & b,
    [ALU_OP.or]:  (a, b) => a | b,
    [ALU_OP.add]: (a, b) => a + b,
    [ALU_OP.sub]: (a, b) => a - b,
    [ALU_OP.slt]: (a, b, w) => toSigned(a, w) < toSigned(b, w) ? 1 : 0,
}

/** The ALU: performs the operation `op` selects (P&H 4-bit codes) on `a` and `b`, and flags a zero result. */
export default ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'a', width }, { name: 'b', width }, { name: 'op', width: 4 }],
    outputs: [{ name: 'out', width }, { name: 'zero', width: 1 }],
    combInputs: ['a', 'b', 'op'],
    evaluate: ({ a, b, op }) => {
        const fn = ALU_FN[op]
        if (!fn) throw new Error(`Alu: unknown op 0b${op.toString(2).padStart(4, '0')}`)
        const out = trunc(fn(a, b, width), width)
        return { out, zero: out === 0 ? 1 : 0 }
    },
})
