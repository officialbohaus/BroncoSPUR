import { trunc } from "#src/sim/bits.ts"
import { component, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @example { id: 'not1', type: 'Not', params: { width: 1 } }
 */
export default component({
    summary: 'A bitwise NOT: inverts every bit of `a`, within its width.',
    params: {
        width: width('Width of `a` and `out`, in bits.'),
    },
    build: ({ width }): ComponentDef => ({
        inputs: [
            { name: 'a', width, about: 'The input.' },
        ],
        outputs: [
            { name: 'out', width, about: '`~a`, keeping only the low `width` bits.' },
        ],
        combInputs: ['a'],
        evaluate: ({ a }) => ({ out: trunc(~a, width) }),
    }),
})
