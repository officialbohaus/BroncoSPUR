import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * Adds `a` and `b`, wrapping around at the width like a hardware adder with no carry out.
 * In MIPS: the PC + 4 adder and the branch-target adder.
 *
 * @param [width=32] Width of both inputs and the sum, in bits.
 * @port a The first operand.
 * @port b The second operand.
 * @port sum `a + b`, keeping only the low `width` bits.
 * @example { id: 'pcAdd', type: 'Adder' }
 */
export default ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'a', width }, { name: 'b', width }],
    outputs: [{ name: 'sum', width }],
    combInputs: ['a', 'b'],
    evaluate: ({ a, b }) => ({ sum: trunc(a + b, width) }),
})
