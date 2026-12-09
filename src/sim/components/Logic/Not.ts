import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * A bitwise NOT: inverts every bit of `a`, within its width.
 *
 * @param [width=32] Width of `a` and `out`, in bits.
 * @port a The input.
 * @port out `~a`, keeping only the low `width` bits.
 * @example { id: 'not1', type: 'Not', params: { width: 1 } }
 */
export default ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'a', width }],
    outputs: [{ name: 'out', width }],
    combInputs: ['a'],
    evaluate: ({ a }) => ({ out: trunc(~a, width) }),
})
