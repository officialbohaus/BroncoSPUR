import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/** A NOT gate: inverts every bit of `a`. */
export default ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'a', width }],
    outputs: [{ name: 'out', width }],
    combInputs: ['a'],
    evaluate: ({ a }) => ({ out: trunc(~a, width) }),
})
