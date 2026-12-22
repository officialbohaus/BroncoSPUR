// Change highlighting (Decisions/UI, "Color"): a port is "changed" when its value differs
// between the previous cycle and this one. Cycles are read-only, so comparing the two always
// gives the same answer: a given cycle looks the same whenever it's shown, including after Back.
import type { Cycle } from '#src/sim/cycle.ts'

/**
 * What differs between `before` and `now`: output ports ("id.port"), and registers and
 * memory words (`stateKey(id, index)`). Nothing when there's no cycle before.
 */
export function changedSince(before: Cycle | undefined, now: Cycle): ReadonlySet<string> {
    const changed = new Set<string>()
    if (!before) return changed
    for (const [port, v] of now.values)
        if (before.values.get(port) !== v) changed.add(port)
    for (const [id, state] of now.states) {
        const old = before.states.get(id)
        // a component that didn't change keeps the same state object, so most stop here
        if (state === old) continue
        const was = new Map(stateEntries(id, old))
        for (const [key, v] of stateEntries(id, state))
            if (was.get(key) !== v) changed.add(key)
    }
    return changed
}

/**
 * The entries of a component's state that get change highlighting too: registers and
 * memory words. An array (RegFile) gives `id[index]`, and a Map (DataMem) gives
 * `id[address]`, both in decimal. Anything else gives nothing: a Register's value
 * is already its `q` output.
 */
export function stateEntries(id: string, state: unknown): [string, number][] {
    if (Array.isArray(state)) return state.map((v, i) => [stateKey(id, i), v])
    if (state instanceof Map) return [...state].map(([k, v]) => [stateKey(id, k), v])
    return []
}

/** The key for one register or memory word: `stateKey('regs', 8)` → `'regs[8]'`. */
export const stateKey = (id: string, index: number) => `${id}[${index}]`
