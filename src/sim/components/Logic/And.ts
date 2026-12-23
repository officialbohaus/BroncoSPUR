import { gate2 } from "#src/sim/shared/gates.ts"

/**
 * @example { id: 'branchAnd', type: 'And', params: { width: 1 } }
 */
export default gate2({
    name: 'AND',
    out: 'a & b',
    op: (a, b) => a & b,
    // A 0 input decides the result on its own (Branch = 0 makes zero irrelevant). If both
    // are 0, `a` gets the credit: in MIPS that's Branch, the control signal.
    outputUses: (_output, { a, b }) => a === 0 ? ['a'] : b === 0 ? ['b'] : ['a', 'b'],
})
