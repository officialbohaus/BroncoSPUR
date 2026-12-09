import type { ComponentDef } from "#src/sim/types.ts"

/** A two-input multiplexer: `out` is `b` when `sel` is 1, `a` otherwise. */
export default ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'a', width }, { name: 'b', width }, { name: 'sel', width: 1 }],
    outputs: [{ name: 'out', width }],
    combInputs: ['a', 'b', 'sel'],
    evaluate: ({ a, b, sel }) => ({ out: sel ? b : a }),
})
