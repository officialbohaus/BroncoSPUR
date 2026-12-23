import type { Cycle, ReadonlyCircuit } from '#src/sim/cycle.ts'

/** Wraps a function of an object so each object's answer is worked out on first use and kept as long as the object is. */
function remembered<K extends object, T>(compute: (key: K) => T): (key: K) => T {
    // each answer is boxed, so that an `undefined` one is remembered too
    const known = new WeakMap<K, { answer: T }>()
    return key => {
        let k = known.get(key)
        if (!k) known.set(key, k = { answer: compute(key) })
        return k.answer
    }
}

/**
 * Wraps something worked out from a cycle so it's computed once per cycle, on first use,
 * and shared by everything that asks. A cycle never changes, so its answer can't go out of
 * date, and it's dropped along with the cycle.
 */
export function perCycle<T>(compute: (cycle: Cycle) => T): (cycle: Cycle) => T {
    return remembered(compute)
}

/**
 * The same for something worked out from a circuit: computed once per circuit, on first use.
 * A circuit is never changed (an edit makes a new one), so its answer can't go out of date.
 */
export function perCircuit<T>(compute: (circuit: ReadonlyCircuit) => T): (circuit: ReadonlyCircuit) => T {
    return remembered(compute)
}
