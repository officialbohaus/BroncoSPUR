import { toSigned, trunc } from "#src/sim/bits.ts"
import { component, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @example { id: 'signExt', type: 'SignExtend' }
 */
export default component({
    summary: "Sign extension: widens a two's-complement value by copying its top bit into the new upper bits. In " +
        'MIPS, the 16-bit immediate to 32 bits.',
    params: {
        from: width('Width of `in`, in bits.', { default: 16 }),
        to: width('Width of `out`: at least `from`.'),
    },
    build: ({ from, to }): ComponentDef => {
        if (to < from) throw new Error(`SignExtend: need from <= to, got from ${from} to ${to}`)
        return {
            inputs: [
                { name: 'in', width: from, about: 'The value to widen, e.g. the immediate (instruction bits 15–0).' },
            ],
            outputs: [
                { name: 'out', width: to, about: 'The same number in `to` bits: `0xFFFC` becomes `0xFFFF_FFFC` (−4), `0x0004` becomes ' +
                    '`0x0000_0004`.' },
            ],
            combInputs: ['in'],
            evaluate: ({ in: v }) => ({ out: trunc(toSigned(trunc(v, from), from), to) }),
        }
    },
})
