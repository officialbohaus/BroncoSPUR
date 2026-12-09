import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/** Always outputs `value`, truncated to the width. */
export default ({ value = 0, width = 32 } = {}): ComponentDef => ({
    inputs: [],
    outputs: [{ name: 'out', width }],
    combInputs: [],
    evaluate: () => ({ out: trunc(value, width) }),
})
