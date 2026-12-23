import { gate2 } from "#src/sim/shared/gates.ts"

/**
 * @example { id: 'xnor1', type: 'Xnor', params: { width: 1 } }
 * @note The result is truncated to the output's width, so inverting stays inside it: a
 *    1-bit XNOR of 1 and 0 is 0, not a negative number.
 */
export default gate2({ name: 'XNOR', out: '~(a ^ b)', op: (a, b) => ~(a ^ b) })
