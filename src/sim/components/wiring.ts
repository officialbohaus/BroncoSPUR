import { bits } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// Bit-field tap: P&H's "Instruction [25–21]". Fields are pulled out by components,
// not by slicing on the wire (see docs/BroncoSPUR/Decisions/Datamodel.md).
type SliceParams = { width?: number, hi?: number, lo?: number }

export const slice = ({ width = 32, hi = width - 1, lo = 0 }: SliceParams = {}): ComponentDef => {
    if (![width, hi, lo].every(Number.isInteger) || lo < 0 || hi < lo || hi >= width)
        throw new Error(`Slice: need 0 <= lo <= hi < width, got [${hi}:${lo}] of a ${width}-bit input`)
    return {
        inputs: [{ name: 'in', width }],
        outputs: [{ name: 'out', width: hi - lo + 1 }],
        combInputs: ['in'],
        // `in` is a keyword, so the input is renamed while destructuring.
        evaluate: ({ in: v }) => ({ out: bits(v, hi, lo) }),
    }
}
