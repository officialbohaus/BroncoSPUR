import type { ComponentDef } from "#src/sim/types.ts"

/** Stores `d` on each clock edge; `q` is the stored value. Used as the PC. */
export default ({ width = 32, initial = 0 } = {}): ComponentDef<number> => ({
    inputs: [{ name: 'd', width }],
    outputs: [{ name: 'q', width }],
    combInputs: [],
    initState: () => initial,
    evaluate: (_in, state) => ({ q: state }),
    clock: ({ d }) => d,
})
