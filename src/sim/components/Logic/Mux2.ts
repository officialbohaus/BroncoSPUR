import { component, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @example { id: 'aluSrcMux', type: 'Mux2' }
 * @example { id: 'regDstMux', type: 'Mux2', params: { width: 5 } }
 */
export default component({
    summary: "A two-input multiplexer: passes `b` through when `sel` is 1, and `a` when it's 0.",
    params: {
        width: width('Width of `a`, `b` and `out`, in bits.'),
    },
    build: ({ width }): ComponentDef => ({
        inputs: [
            { name: 'a', width, about: 'Passed through when `sel` is 0.' },
            { name: 'b', width, about: 'Passed through when `sel` is 1.' },
            { name: 'sel', width: 1, about: 'The select signal, usually from Control.' },
        ],
        outputs: [
            { name: 'out', width, about: '`a` or `b`.' },
        ],
        combInputs: ['a', 'b', 'sel'],
        outputUses: (_output, { sel }) => ['sel', sel ? 'b' : 'a'],
        evaluate: ({ a, b, sel }) => ({ out: sel ? b : a }),
    }),
})
