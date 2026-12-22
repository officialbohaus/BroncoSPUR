import type { ComponentDef } from "#src/sim/types.ts"

/**
 * A two-input multiplexer: passes `b` through when `sel` is 1, and `a` when it's 0.
 *
 * @param [width=32] Width of `a`, `b` and `out`, in bits.
 * @port a Passed through when `sel` is 0.
 * @port b Passed through when `sel` is 1.
 * @port sel The select signal, usually from Control.
 * @port out `a` or `b`.
 * @example { id: 'aluSrcMux', type: 'Mux2' }
 * @example { id: 'regDstMux', type: 'Mux2', params: { width: 5 } }
 */
export default ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'a', width }, { name: 'b', width }, { name: 'sel', width: 1 }],
    outputs: [{ name: 'out', width }],
    combInputs: ['a', 'b', 'sel'],
    outputUses: (_output, { sel }) => ['sel', sel ? 'b' : 'a'],
    evaluate: ({ a, b, sel }) => ({ out: sel ? b : a }),
})
