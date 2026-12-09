import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/** Adds `a` and `b`, wrapping at the width. */
export default ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'a', width }, { name: 'b', width }],
    outputs: [{ name: 'sum', width }],
    combInputs: ['a', 'b'],
    evaluate: ({ a, b }) => ({ sum: trunc(a + b, width) }),
})
