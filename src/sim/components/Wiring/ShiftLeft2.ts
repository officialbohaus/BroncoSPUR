import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * Shifts left by 2 (multiplies by 4), dropping the bits shifted off the top. In MIPS,
 * turns the branch offset, counted in words, into bytes for the branch adder.
 *
 * @param [width=32] Width of `in` and `out`, in bits.
 * @port in The value to shift.
 * @port out `in << 2`, keeping only the low `width` bits.
 * @example { id: 'shl2', type: 'ShiftLeft2' }
 */
export default ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'in', width }],
    outputs: [{ name: 'out', width }],
    combInputs: ['in'],
    evaluate: ({ in: v }) => ({ out: trunc(v << 2, width) }),
})
