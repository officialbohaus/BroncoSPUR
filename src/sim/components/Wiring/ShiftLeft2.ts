import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * Shift left by 2 (multiply by 4), dropping the bits shifted off the top.
 * Turns a word offset into a byte offset for the branch adder.
 */
export default ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'in', width }],
    outputs: [{ name: 'out', width }],
    combInputs: ['in'],
    evaluate: ({ in: v }) => ({ out: trunc(v << 2, width) }),
})
