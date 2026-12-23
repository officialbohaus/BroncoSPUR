import type { ComponentDef } from "#src/sim/types.ts"

/**
 * A register: stores `d` on each clock edge, and outputs the stored value on `q`. Used as
 * the PC.
 *
 * @param [width=32] Width of `d` and `q`, in bits.
 * @param [initial=0] The value it holds at cycle 0, and again after Reset.
 * @port d The value stored on the next clock edge.
 * @port q The stored value.
 * @behavior On every clock edge the stored value becomes `d`; there's no write enable. `q`
 *    changes only then, so it doesn't depend on `d` within a cycle (`combInputs` is
 *    empty), which is what lets a loop like PC → adder → PC settle.
 * @example { id: 'pc', type: 'Register' }
 */
export default ({ width = 32, initial = 0 } = {}): ComponentDef<number> => ({
    inputs: [{ name: 'd', width }],
    outputs: [{ name: 'q', width }],
    combInputs: [],
    initState: () => initial,
    evaluate: (_in, state) => ({ q: state }),
    clock: ({ d }) => d,
    clockUses: () => ['d'],
})
