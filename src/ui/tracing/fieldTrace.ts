// Linking the instruction to the datapath (Decisions/UI, "Instruction tracing"): the
// paths instruction fields take this cycle, from their Slices forward along the active
// wires, through every component, to where they're consumed on the clock edge.
//
// Several traces are computed together, each named by a key (its token's first field:
// `rs`, or `opcode` for the mnemonic, which also traces `funct` on R-type). Every port
// gets the set of keys that reach it. The rule: a trace enters every input its outputs
// drive that is used this cycle (tracing/activeWires.ts). An output is traced when it
// depends on a traced input this cycle. It carries the keys of its traced *non-control*
// inputs, plus `other` if some non-control input it depends on isn't traced: so `rs`
// meeting an untraced operand at the ALU goes on as `rs` + `other`, and two traces that
// meet go on together as a combination (`rs` + `rt` through the ALU). `other` has no
// hue: it's the part of the value that came from something not traced. Control inputs
// (driven by Control or AluControl) don't count as combining and don't pass their keys
// on, so a mux passes data through its selected input; an output with no non-control
// inputs carries its traced control inputs' keys, so the mnemonic's trace runs through
// Control to its signals and stops at the ports they drive. Where a key stops is an end
// for that key.
import { describe } from '#src/sim/library.ts'
import type { Simulator } from '#src/sim/simulator.ts'
import type { Field } from '#src/sim/tools/disassembler.ts'
import type { Circuit } from '#src/sim/types.ts'
import { activity, dependencies } from './activeWires.ts'
import { pcPort } from '../session/program.ts'
import { isControlSource } from '../canvas/registry.ts'

/** The instruction bits each field occupies, as P&H numbers them. */
export const FIELD_BITS: Record<Field, [hi: number, lo: number]> = {
    opcode: [31, 26], rs: [25, 21], rt: [20, 16], rd: [15, 11], imm: [15, 0], funct: [5, 0],
}

/**
 * What a trace is keyed by: a field, or `other`, the untraced part of a value a trace
 * was combined with. `other` is drawn in no hue.
 */
export type TraceKey = Field | 'other'

/** The order keys are listed in, so a combination's stripes are always in the same order. */
export const KEY_ORDER: readonly TraceKey[] = ['opcode', 'rs', 'rt', 'rd', 'imm', 'funct', 'other']

/** One trace to compute: its key, and the fields it starts from. */
export type TraceGroup = { key: Field; fields: readonly Field[] }

/** Several traces at once. Each map gives the keys reaching that part, in KEY_ORDER. */
export type Traces = {
    /** The Slice nodes the traces start from. */
    slices: ReadonlyMap<string, readonly Field[]>
    /** Wires, by edge id (the input port each feeds). */
    wires: ReadonlyMap<string, readonly TraceKey[]>
    /** Every traced port, inputs and outputs ("id.port"). */
    ports: ReadonlyMap<string, readonly TraceKey[]>
    /** Input ports where a key stops (consumed on the clock edge, or a control input). */
    ends: ReadonlyMap<string, readonly TraceKey[]>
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

/** "alu.out" → "alu". */
const idOf = (port: string) => port.slice(0, port.indexOf('.'))
/** "alu.out" → "out". */
const nameOf = (port: string) => port.slice(port.indexOf('.') + 1)
/** The distinct keys, in KEY_ORDER. */
const ordered = <K extends TraceKey>(keys: Iterable<K>): K[] => {
    const set = new Set<TraceKey>(keys)
    return KEY_ORDER.filter(k => set.has(k)) as K[]
}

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

/**
 * Walks the traces forward from their Slices (the rule is in the header comment): a
 * worklist of ports whose keys changed, re-evaluating a component's outputs whenever
 * one of its inputs changes, until nothing does. Then finds the ends.
 */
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

    // Keys per port, recomputed from a component's inputs whenever they change rather
    // than only added to, so a combination that completes later (rt reaching the ALU
    // after rs) replaces the `other` it was first given. The active combinational paths
    // form a DAG (a clocked component's outputs depend on none of its inputs), so this
    // settles.
    const keys = new Map<string, TraceKey[]>()
    const assign = (port: string, next: TraceKey[]) => {
        const prev = keys.get(port) ?? []
        if (prev.length === next.length && prev.every((k, i) => k === next[i])) return false
        if (next.length) keys.set(port, next)
        else keys.delete(port)
        return true
    }

    const slices = new Map<string, Field[]>()
    for (const g of groups) for (const f of g.fields) {
        const slice = sliceFor(circuit, f)
        if (slice) slices.set(slice, ordered([...slices.get(slice) ?? [], g.key]))
    }
    const seeded = new Set<string>()
    const work: string[] = []
    for (const [slice, ks] of slices) for (const out of outputsOf(slice)) {
        seeded.add(out)
        assign(out, ks)
        work.push(out)
    }

    const evaluate = (id: string) => {
        for (const out of outputsOf(id)) {
            if (seeded.has(out)) continue
            let next: TraceKey[] = []
            if (act.live.has(out)) {
                const deps = depsOf(out)
                const data = deps.filter(d => !isControl(d))
                const tracedData = data.filter(d => keys.has(d))
                const from = tracedData.length ? tracedData : data.length ? [] : deps.filter(d => keys.has(d))
                const carried: TraceKey[] = from.flatMap(d => keys.get(d)!)
                if (tracedData.length && tracedData.length < data.length) carried.push('other')
                next = ordered(carried)
            }
            if (assign(out, next)) work.push(out)
        }
    }
    while (work.length) {
        const out = work.pop()!
        for (const input of consumers.get(out) ?? []) {
            if (act.used.has(input) && assign(input, keys.get(out) ?? [])) evaluate(idOf(input))
        }
    }

    // An input is an end for each of its keys that no traced output depending on it carries on.
    const ends = new Map<string, TraceKey[]>()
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
