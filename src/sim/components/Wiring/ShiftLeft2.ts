import { trunc } from "#src/sim/bits.ts"
import { component, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @example { id: 'shl2', type: 'ShiftLeft2' }
 */
export default component({
    summary: 'Shifts left by 2 (multiplies by 4), dropping the bits shifted off the top. In MIPS, turns the branch ' +
        'offset, counted in words, into bytes for the branch adder.',
    params: {
        width: width('Width of `in` and `out`, in bits.'),
    },
    build: ({ width }): ComponentDef => ({
        inputs: [
            { name: 'in', width, about: 'The value to shift.' },
        ],
        outputs: [
            { name: 'out', width, about: '`in << 2`, keeping only the low `width` bits.' },
        ],
        combInputs: ['in'],
        evaluate: ({ in: v }) => ({ out: trunc(v << 2, width) }),
    }),
})
