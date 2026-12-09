import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * A fixed value: always outputs `value`, truncated to its width. In MIPS, the 4 added to
 * the PC.
 *
 * @param [value=0] The value. Bits above the width are dropped.
 * @param [width=32] Width of `out`, in bits.
 * @port out The value.
 * @example { id: 'four', type: 'Constant', params: { value: 4 } }
 * @note The canvas shows the value in the node's title, not on its port.
 */
export default ({ value = 0, width = 32 } = {}): ComponentDef => ({
    inputs: [],
    outputs: [{ name: 'out', width }],
    combInputs: [],
    evaluate: () => ({ out: trunc(value, width) }),
})
