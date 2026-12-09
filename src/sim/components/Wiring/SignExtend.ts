import { toSigned, trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * Sign extension: copies bit `from - 1` into the upper bits, e.g. a 16-bit
 * immediate to 32 bits. 0xFFFC -> 0xFFFFFFFC, 0x0004 -> 0x00000004.
 */
export default ({ from = 16, to = 32 } = {}): ComponentDef => {
    if (![from, to].every(Number.isInteger) || from < 1 || to < from || to > 32)
        throw new Error(`SignExtend: need 1 <= from <= to <= 32, got from ${from} to ${to}`)
    return {
        inputs: [{ name: 'in', width: from }],
        outputs: [{ name: 'out', width: to }],
        combInputs: ['in'],
        evaluate: ({ in: v }) => ({ out: trunc(toSigned(trunc(v, from), from), to) }),
    }
}
