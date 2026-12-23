import { bits } from "#src/sim/bits.ts"
import { component, number, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @example { id: 'rs', type: 'Slice', params: { hi: 25, lo: 21 } }
 * @note Bounds are checked when the circuit is built: anything but `lo <= hi < width` is
 *    an error.
 * @note Fields are taken by components rather than by slicing on the wire, so wires stay
 *    `{ from, to }` (Decisions/Datamodel).
 * @note The input is named `in`, a JavaScript keyword, so `evaluate` renames it while
 *    destructuring: `({ in: v }) => …`.
 */
export default component({
    summary: "A bit-field tap: passes bits `hi` down to `lo` of its input through, shifted down to bit 0. P&H's " +
        '"Instruction [25–21]".',
    params: {
        width: width('Width of the input bus, in bits.'),
        hi: number('Highest bit taken, inclusive.', { default: p => p.width - 1, defaultText: 'width - 1', min: 0, max: 31 }),
        lo: number('Lowest bit taken, inclusive.', { default: 0, min: 0, max: 31 }),
    },
    build: ({ width, hi, lo }): ComponentDef => {
        if (hi < lo || hi >= width)
            throw new Error(`Slice: need lo <= hi < width, got [${hi}:${lo}] of a ${width}-bit input`)
        return {
            inputs: [
                { name: 'in', width, about: 'The bus the field is taken from, usually the instruction.' },
            ],
            outputs: [
                { name: 'out', width: hi - lo + 1, about: 'The field, `hi - lo + 1` bits wide.' },
            ],
            combInputs: ['in'],
            evaluate: ({ in: v }) => ({ out: bits(v, hi, lo) }),
        }
    },
})
