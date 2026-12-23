import { trunc, toSigned } from "#src/sim/bits.ts"
import { ALU_OP } from "#src/sim/shared/aluOps.ts"
import { component, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// op code -> operation. `width` is needed for slt, which compares as signed.
const ALU_FN: Record<number, (a: number, b: number, width: number) => number> = {
    [ALU_OP.and]: (a, b) => a & b,
    [ALU_OP.or]:  (a, b) => a | b,
    [ALU_OP.add]: (a, b) => a + b,
    [ALU_OP.sub]: (a, b) => a - b,
    [ALU_OP.slt]: (a, b, w) => toSigned(a, w) < toSigned(b, w) ? 1 : 0,
}

/**
 * @example { id: 'alu', type: 'Alu' }
 * @note An `op` that isn't one of the five codes throws `Alu: unknown op 0b…`. AluControl
 *    never produces one.
 * @note Set-on-less-than compares signed values, so the operation table is given the
 *    width, to know where the sign bit is.
 */
export default component({
    summary: 'The ALU: performs the operation `op` selects on `a` and `b`, and sets `zero` when the result is 0. ' +
        "The op codes are P&H's 4-bit ALU control codes.",
    params: {
        width: width('Width of `a`, `b` and `out`, in bits.'),
    },
    build: ({ width }): ComponentDef => ({
        inputs: [
            { name: 'a', width, about: 'The first operand. In MIPS, the `rs` register.' },
            { name: 'b', width, about: 'The second operand: the `rt` register, or the sign-extended immediate (chosen by `ALUSrc`).' },
            { name: 'op', width: 4, about: 'The operation: `0000` and, `0001` or, `0010` add, `0110` subtract, `0111` set-on-less-than. ' +
                'Usually from AluControl; the codes are `ALU_OP` in `src/sim/shared/aluOps.ts`.' },
        ],
        outputs: [
            { name: 'out', width, about: 'The result, keeping only the low `width` bits. Set-on-less-than gives 1 when `a < b` as ' +
                'signed numbers, and 0 otherwise.' },
            { name: 'zero', width: 1, about: '1 when `out` is 0. `beq` uses it to test equality, by subtracting.' },
        ],
        combInputs: ['a', 'b', 'op'],
        evaluate: ({ a, b, op }) => {
            const fn = ALU_FN[op]
            if (!fn) throw new Error(`Alu: unknown op 0b${op.toString(2).padStart(4, '0')}`)
            const out = trunc(fn(a, b, width), width)
            return { out, zero: out === 0 ? 1 : 0 }
        },
    }),
})
