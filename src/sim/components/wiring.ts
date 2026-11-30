import { bits, toSigned, trunc } from "#src/sim/bits.ts"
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

// Sign extension: copies bit `from - 1` into the upper bits, e.g. a 16-bit
// immediate to 32 bits. 0xFFFC -> 0xFFFFFFFC, 0x0004 -> 0x00000004.
export const signExtend = ({ from = 16, to = 32 } = {}): ComponentDef => {
    if (![from, to].every(Number.isInteger) || from < 1 || to < from || to > 32)
        throw new Error(`SignExtend: need 1 <= from <= to <= 32, got from ${from} to ${to}`)
    return {
        inputs: [{ name: 'in', width: from }],
        outputs: [{ name: 'out', width: to }],
        combInputs: ['in'],
        evaluate: ({ in: v }) => ({ out: trunc(toSigned(trunc(v, from), from), to) }),
    }
}

// Shift left by 2 (multiply by 4), dropping the bits shifted off the top.
// Turns a word offset into a byte offset for the branch adder.
export const shiftLeft2 = ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'in', width }],
    outputs: [{ name: 'out', width }],
    combInputs: ['in'],
    evaluate: ({ in: v }) => ({ out: trunc(v << 2, width) }),
})
