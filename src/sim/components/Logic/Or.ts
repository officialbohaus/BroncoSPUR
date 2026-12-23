import { gate2 } from "#src/sim/shared/gates.ts"

/**
 * @example { id: 'or1', type: 'Or', params: { width: 1 } }
 */
export default gate2({ name: 'OR', out: 'a | b', op: (a, b) => a | b })
