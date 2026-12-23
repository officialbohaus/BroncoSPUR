import { trunc } from "#src/sim/bits.ts"
import { component, number, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @example { id: 'four', type: 'Constant', params: { value: 4 } }
 * @note The canvas shows the value in the node's title, not on its port.
 */
export default component({
    summary: 'A fixed value: always outputs `value`, truncated to its width. In MIPS, the 4 added to the PC.',
    params: {
        value: number('The value. Bits above the width are dropped.', { default: 0 }),
        width: width('Width of `out`, in bits.'),
    },
    build: ({ value, width }): ComponentDef => ({
        inputs: [],
        outputs: [
            { name: 'out', width, about: 'The value.' },
        ],
        combInputs: [],
        evaluate: () => ({ out: trunc(value, width) }),
    }),
})
