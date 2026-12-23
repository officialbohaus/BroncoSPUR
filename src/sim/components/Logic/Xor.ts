import { gate2 } from "#src/sim/shared/gates.ts"

/**
 * @example { id: 'xor1', type: 'Xor', params: { width: 1 } }
 */
export default gate2({ name: 'XOR', out: 'a ^ b', op: (a, b) => a ^ b })
