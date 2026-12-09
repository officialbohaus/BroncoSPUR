import { toSigned, trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * Sign extension: widens a two's-complement value by copying its top bit into the new
 * upper bits. In MIPS, the 16-bit immediate to 32 bits.
 *
 * @param [from=16] Width of `in`, in bits.
 * @param [to=32] Width of `out`: at least `from`, and at most 32.
 * @port in The value to widen, e.g. the immediate (instruction bits 15–0).
 * @port out The same number in `to` bits: `0xFFFC` becomes `0xFFFF_FFFC` (−4), `0x0004`
 *    becomes `0x0000_0004`.
 * @example { id: 'signExt', type: 'SignExtend' }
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
