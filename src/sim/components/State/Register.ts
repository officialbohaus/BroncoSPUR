import { trunc } from "#src/sim/bits.ts"
import { component, number, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @behavior On every clock edge the stored value becomes `d`; there's no write enable. `q`
 *    changes only then, so it doesn't depend on `d` within a cycle (`combInputs` is
 *    empty), which is what lets a loop like PC → adder → PC settle.
 * @example { id: 'pc', type: 'Register' }
 */
export default component({
    summary: 'A register: stores `d` on each clock edge, and outputs the stored value on `q`. Used as the PC.',
    params: {
        width: width('Width of `d` and `q`, in bits.'),
        initial: number('The value it holds at cycle 0, and again after Reset.', { default: 0 }),
    },
    build: ({ width, initial }): ComponentDef<number> => ({
        inputs: [
            { name: 'd', width, about: 'The value stored on the next clock edge.' },
        ],
        outputs: [
            { name: 'q', width, about: 'The stored value.' },
        ],
        combInputs: [],
        initState: () => trunc(initial, width),
        evaluate: (_in, state) => ({ q: state }),
        clock: ({ d }) => d,
        clockUses: () => ['d'],
    }),
})
