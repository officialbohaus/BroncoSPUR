import { gate2 } from "#src/sim/shared/gates.ts"

/**
 * @example { id: 'nand1', type: 'Nand', params: { width: 1 } }
 * @note The result is truncated to the output's width, so inverting stays inside it: a
 *    1-bit NAND of 1 and 1 is 0, not a negative number.
 */
export default gate2({ name: 'NAND', out: '~(a & b)', op: (a, b) => ~(a & b) })
