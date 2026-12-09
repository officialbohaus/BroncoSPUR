import { gate2 } from "#src/sim/shared/gates.ts"

/** A two-input AND gate (see shared/gates.ts for the width params). */
export default gate2((a, b) => a & b)
