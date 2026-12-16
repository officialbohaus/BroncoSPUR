// Change highlighting (Decisions/UI, "Color"): a port is "changed" when its value
// differs between the previous cycle and this one. The UI keeps one snapshot of every
// output per cycle: step() pushes, back() pops, reset() starts over. Comparing the last
// two snapshots means a given cycle always looks the same, including after Back.

/** Every output port's value at one cycle, keyed "id.port". */
export type Snapshot = ReadonlyMap<string, number>

/**
 * Adds a new cycle's entry (a snapshot, or any per-cycle record) to a history, keeping at
 * most `cap + 1` entries (the sim can only step back `cap` cycles, so older ones are never used again).
 */
export const pushCapped = <T = Snapshot>(history: T[], snap: T, cap: number): T[] =>
    [...history.slice(Math.max(0, history.length - cap)), snap]

/** A per-cycle history after stepping back `n` cycles (one by default), always keeping cycle 0's entry. */
export const popCapped = <T = Snapshot>(history: T[], n = 1): T[] =>
    history.length > 1 ? history.slice(0, Math.max(1, history.length - n)) : history

/** Ports whose value differs between the last two snapshots (none at cycle 0). */
export function changedPorts(history: Snapshot[]): ReadonlySet<string> {
    if (history.length < 2) return new Set()
    const now = history[history.length - 1], before = history[history.length - 2]
    return new Set([...now].filter(([port, v]) => before.get(port) !== v).map(([port]) => port))
}

/**
 * Snapshot entries for a component's state, so registers and memory get change
 * highlighting too. An array (RegFile) gives `id[index]`, and a Map (DataMem) gives
 * `id[address]`, both in decimal. Anything else gives nothing: a Register's value
 * is already its `q` output.
 */
export function stateEntries(id: string, state: unknown): [string, number][] {
    if (Array.isArray(state)) return state.map((v, i) => [`${id}[${i}]`, v])
    if (state instanceof Map) return [...state].map(([k, v]) => [`${id}[${k}]`, v])
    return []
}

/** The snapshot key for one register or memory word: `stateKey('regs', 8)` → `'regs[8]'`. */
export const stateKey = (id: string, index: number) => `${id}[${index}]`
