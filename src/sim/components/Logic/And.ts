import { gate2 } from "#src/sim/shared/gates.ts"

/**
 * A bitwise AND of `a` and `b`. Helper logic for small glue such as `Branch AND Zero`, not
 * for building datapaths out of gates.
 *
 * @param [width=32] Width of both inputs and the output, in bits.
 * @param [widthA=width] Width of `a` alone, when it differs from `b`'s.
 * @param [widthB=width] Width of `b` alone, when it differs from `a`'s.
 * @port a The first input. Zero-extended if it's narrower than `b`.
 * @port b The second input. Zero-extended if it's narrower than `a`.
 * @port out `a & b`, as wide as the wider input.
 * @example { id: 'branchAnd', type: 'And', params: { width: 1 } }
 */
export default gate2((a, b) => a & b, {
    // A 0 input decides the result on its own (Branch = 0 makes zero irrelevant). If both
    // are 0, `a` gets the credit: in MIPS that's Branch, the control signal.
    outputUses: (_output, { a, b }) => a === 0 ? ['a'] : b === 0 ? ['b'] : ['a', 'b'],
})
