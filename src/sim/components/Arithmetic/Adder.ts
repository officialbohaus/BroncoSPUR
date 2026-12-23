import { trunc } from "#src/sim/bits.ts"
import { component, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @example { id: 'pcAdd', type: 'Adder' }
 */
export default component({
    summary: 'Adds `a` and `b`, wrapping around at the width like a hardware adder with no carry out. In MIPS: the ' +
        'PC + 4 adder and the branch-target adder.',
    params: {
        width: width('Width of both inputs and the sum, in bits.'),
    },
    build: ({ width }): ComponentDef => ({
        inputs: [
            { name: 'a', width, about: 'The first operand.' },
            { name: 'b', width, about: 'The second operand.' },
        ],
        outputs: [
            { name: 'sum', width, about: '`a + b`, keeping only the low `width` bits.' },
        ],
        combInputs: ['a', 'b'],
        evaluate: ({ a, b }) => ({ sum: trunc(a + b, width) }),
    }),
})
