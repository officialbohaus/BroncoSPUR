import type { Cycle } from '#src/sim/cycle.ts'

/**
 * Wraps something worked out from a cycle so it's computed once per cycle, on first use,
 * and shared by everything that asks. A cycle never changes, so its answer can't go out of
 * date, and it's dropped along with the cycle.
 */
export function perCycle<T>(compute: (cycle: Cycle) => T): (cycle: Cycle) => T {
    // each answer is boxed, so that an `undefined` one is remembered too
    const known = new WeakMap<Cycle, { answer: T }>()
    return cycle => {
        let k = known.get(cycle)
        if (!k) known.set(cycle, k = { answer: compute(cycle) })
        return k.answer
    }
}
