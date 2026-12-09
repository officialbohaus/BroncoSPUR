import { bits } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * A bit-field tap: passes bits `hi` down to `lo` of its input through, shifted down to bit
 * 0. P&H's "Instruction [25–21]".
 *
 * @param [width=32] Width of the input bus, in bits.
 * @param [hi=width - 1] Highest bit taken, inclusive.
 * @param [lo=0] Lowest bit taken, inclusive.
 * @port in The bus the field is taken from, usually the instruction.
 * @port out The field, `hi - lo + 1` bits wide.
 * @example { id: 'rs', type: 'Slice', params: { hi: 25, lo: 21 } }
 * @note Bounds are checked when the circuit is built: anything but `0 <= lo <= hi < width`
 *    throws.
 * @note Fields are taken by components rather than by slicing on the wire, so wires stay
 *    `{ from, to }` (Decisions/Datamodel).
 * @note The input is named `in`, a JavaScript keyword, so `evaluate` renames it while
 *    destructuring: `({ in: v }) => …`.
 */
export default ({ width = 32, hi = width - 1, lo = 0 }: { width?: number, hi?: number, lo?: number } = {}): ComponentDef => {
    if (![width, hi, lo].every(Number.isInteger) || lo < 0 || hi < lo || hi >= width)
        throw new Error(`Slice: need 0 <= lo <= hi < width, got [${hi}:${lo}] of a ${width}-bit input`)
    return {
        inputs: [{ name: 'in', width }],
        outputs: [{ name: 'out', width: hi - lo + 1 }],
        combInputs: ['in'],
        evaluate: ({ in: v }) => ({ out: bits(v, hi, lo) }),
    }
}
