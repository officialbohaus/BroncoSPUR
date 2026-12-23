import { gate2 } from "#src/sim/shared/gates.ts"

/**
 * @example { id: 'nor1', type: 'Nor', params: { width: 1 } }
 * @note The result is truncated to the output's width, so inverting stays inside it: a
 *    1-bit NOR of 1 and 1 is 0, not a negative number.
 */
export default gate2({ name: 'NOR', out: '~(a | b)', op: (a, b) => ~(a | b) })
