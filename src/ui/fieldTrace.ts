// Linking the instruction to the datapath (Decisions/UI, "Instruction tracing"): the
// paths instruction fields take this cycle, from their Slices forward along the active
// wires until they're combined with something that isn't traced.
//
// Several traces are computed together, each named by a key (its token's first field:
// `rs`, or `opcode` for the mnemonic, which also traces `funct` on R-type). Every port
// gets the set of keys that reach it. The rule: a trace enters every input its outputs
// drive that is used this cycle (prototype/activeWires.ts). An output is traced when it
// depends on a traced input this cycle and every *non-control* input it depends on is
// traced (by any key); it carries the keys of those non-control inputs, or of its
// traced control inputs if it has no others. So one trace stops where it meets an
// untraced value (the ALU's other operand), and two traces that meet go on together as
// a combination (`rs` + `rt` through the ALU). Control inputs (driven by Control or
// AluControl) don't count as combining and don't pass their keys on, so a mux passes
// data through its selected input, and the mnemonic's trace runs through Control to its
// signals and stops at the ports they drive. Where a key stops is an end for that key.
import { describe } from '#src/sim/library.ts'
import type { Simulator } from '#src/sim/simulator.ts'
import type { Field } from '#src/sim/tools/disassembler.ts'
import type { Circuit } from '#src/sim/types.ts'
import { activity, dependencies } from './prototype/activeWires.ts'
import { pcPort } from './program.ts'
import { isControlSource } from './registry.ts'

/** The instruction bits each field occupies, as P&H numbers them. */
export const FIELD_BITS: Record<Field, [hi: number, lo: number]> = {
    opcode: [31, 26], rs: [25, 21], rt: [20, 16], rd: [15, 11], imm: [15, 0], funct: [5, 0],
}

/** The order keys are listed in, so a combination's stripes are always in the same order. */
export const KEY_ORDER: readonly Field[] = ['opcode', 'rs', 'rt', 'rd', 'imm', 'funct']

/** One trace to compute: its key, and the fields it starts from. */
export type TraceGroup = { key: Field; fields: readonly Field[] }

/** Several traces at once. Each map gives the keys reaching that part, in KEY_ORDER. */
export type Traces = {
    /** The Slice nodes the traces start from. */
    slices: ReadonlyMap<string, readonly Field[]>
    /** Wires, by edge id (the input port each feeds). */
    wires: ReadonlyMap<string, readonly Field[]>
    /** Every traced port, inputs and outputs ("id.port"). */
    ports: ReadonlyMap<string, readonly Field[]>
    /** Input ports where a key stops (combined with something untraced, or consumed on the clock edge). */
    ends: ReadonlyMap<string, readonly Field[]>
}

/** A single trace as sets (the parts of `Traces` for one key). */
export type FieldTrace = {
    slices: ReadonlySet<string>
    wires: ReadonlySet<string>
    ports: ReadonlySet<string>
    ends: ReadonlySet<string>
}

/**
 * The Slice that cuts `field` out of the instruction: fed by the InstrMem's output, with
 * the field's bit range. Found by its bits, not its id.
 */
export function sliceFor(circuit: Circuit, field: Field): string | undefined {
    const imem = pcPort(circuit)?.imem
    if (!imem) return undefined
    const [hi, lo] = FIELD_BITS[field]
    return circuit.components.find(c => c.type === 'Slice' && c.params?.hi === hi && c.params?.lo === lo &&
        circuit.wires.some(w => w.to === `${c.id}.in` && w.from.startsWith(`${imem}.`)))?.id
}

const idOf = (port: string) => port.slice(0, port.indexOf('.'))
const nameOf = (port: string) => port.slice(port.indexOf('.') + 1)
const ordered = (keys: Iterable<Field>) => KEY_ORDER.filter(k => new Set(keys).has(k))

// Traces per sim version, shared by every wire and node that asks.
let cache: { sim: Simulator; version: number; traces: Map<string, Traces> } | undefined

/** Several traces together, combining where they meet. Cached per sim version. */
export function traceFields(circuit: Circuit, sim: Simulator, version: number, groups: readonly TraceGroup[]): Traces {
    if (cache?.sim !== sim || cache.version !== version) cache = { sim, version, traces: new Map() }
    const key = groups.map(g => `${g.key}:${g.fields.join('+')}`).join(',')
    let t = cache.traces.get(key)
    if (!t) cache.traces.set(key, t = compute(circuit, sim, version, groups))
    return t
}

/** One trace on its own (a mnemonic is opcode, plus funct for R-type), as sets. */
export function fieldTrace(circuit: Circuit, sim: Simulator, version: number, fields: readonly Field[]): FieldTrace {
    const t = traceFields(circuit, sim, version, [{ key: fields[0], fields }])
    return { slices: new Set(t.slices.keys()), wires: new Set(t.wires.keys()), ports: new Set(t.ports.keys()), ends: new Set(t.ends.keys()) }
}

function compute(circuit: Circuit, sim: Simulator, version: number, groups: readonly TraceGroup[]): Traces {
    const act = activity(circuit, sim, version)
    const comps = new Map(circuit.components.map(c => [c.id, c]))
    const driver = new Map(circuit.wires.map(w => [w.to, w.from]))
    const consumers = new Map<string, string[]>()
    for (const w of circuit.wires) consumers.set(w.from, [...consumers.get(w.from) ?? [], w.to])
    const isControl = (input: string) => {
        const src = driver.get(input)
        return src !== undefined && isControlSource(comps.get(idOf(src))?.type ?? '')
    }
    const outputsOf = (id: string) => {
        const c = comps.get(id)!
        return describe(c.type, c.params).outputs.map(p => `${id}.${p.name}`)
    }
    const depsOf = (out: string) => dependencies(circuit, sim, idOf(out), nameOf(out)).map(d => `${idOf(out)}.${d}`)

    // Keys per port. They only ever grow, so the loop below settles.
    const keys = new Map<string, Set<Field>>()
    const add = (port: string, more: Iterable<Field>) => {
        const set = keys.get(port) ?? new Set<Field>()
        const before = set.size
        for (const k of more) set.add(k)
        keys.set(port, set)
        return set.size > before
    }

    const slices = new Map<string, Field[]>()
    const work: string[] = []
    for (const g of groups) for (const f of g.fields) {
        const slice = sliceFor(circuit, f)
        if (!slice) continue
        slices.set(slice, ordered([...slices.get(slice) ?? [], g.key]))
        for (const out of outputsOf(slice)) if (add(out, [g.key])) work.push(out)
    }

    // Re-evaluate a component's outputs whenever one of its inputs gains keys: an output
    // may have been waiting for its other operand.
    const evaluate = (id: string) => {
        for (const out of outputsOf(id)) {
            if (!act.live.has(out)) continue
            const deps = depsOf(out)
            const traced = deps.filter(d => keys.has(d))
            const data = deps.filter(d => !isControl(d))
            if (traced.length === 0 || !data.every(d => keys.has(d))) continue
            if (add(out, (data.length ? data : traced).flatMap(d => [...keys.get(d)!]))) work.push(out)
        }
    }
    while (work.length) {
        const out = work.pop()!
        for (const input of consumers.get(out) ?? []) {
            if (act.used.has(input) && add(input, keys.get(out)!)) evaluate(idOf(input))
        }
    }

    // An input is an end for each of its keys that no traced output depending on it carries on.
    const ends = new Map<string, Field[]>()
    const inputs = [...keys.keys()].filter(p => !outputsOf(idOf(p)).includes(p))
    for (const input of inputs) {
        const onward = new Set(outputsOf(idOf(input))
            .filter(out => keys.has(out) && depsOf(out).includes(input))
            .flatMap(out => [...keys.get(out)!]))
        const stop = [...keys.get(input)!].filter(k => !onward.has(k))
        if (stop.length) ends.set(input, ordered(stop))
    }
    const toMap = (ports: string[]) => new Map(ports.map(p => [p, ordered(keys.get(p)!)]))
    return { slices, wires: toMap(inputs), ports: toMap([...keys.keys()]), ends }
}
