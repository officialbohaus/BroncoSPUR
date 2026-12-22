// Circuit files (Decisions/Sharing.md): a circuit written as, and read back from, the
// versioned `CircuitFile` JSON of Decisions/Datamodel.md, `{ version, components, wires,
// layout }`. The format is the contract between the sim and the editor (API Contract), so
// the code that writes and checks it lives here. The editor's Import and Export use it,
// and so does its autosave (src/ui/files/autosave.ts), so a file and a saved circuit are read by
// the same checks.
import { CircuitError, errorsIn } from '#src/sim/checkCircuit.ts'
import type { ReadonlyCircuit } from '#src/sim/cycle.ts'
import { Simulator } from '#src/sim/simulator.ts'
import type { CircuitFile, ComponentInstance, ComponentPos, Layout, Wire, WirePoint } from '#src/sim/types.ts'

/** The circuit as the text of a `.json` file: pretty-printed, ending in a newline. */
export function circuitJson(circuit: ReadonlyCircuit & { readonly layout: Layout }): string {
    const { version, components, wires, layout } = circuit
    return JSON.stringify({ version, components, wires, layout }, null, 2) + '\n'
}

/**
 * Reads a circuit file's text. Throws an `Error` with a message a person can act on when
 * the text isn't JSON, isn't shaped like a circuit file, is from a newer version, or
 * describes a circuit the Simulator can't build (an unknown type, a width mismatch, …), in
 * which case the message lists every error, one to a line.
 *
 * The layout is forgiving, since it's only where things are drawn: it may be missing or
 * leave components out (they're placed by defaultLayout.ts), entries for ids that aren't
 * in the circuit are dropped, and each entry's `id` is taken from its key.
 */
export function parseCircuit(text: string): CircuitFile {
    let data: unknown
    try {
        data = JSON.parse(text)
    } catch {
        throw new Error('This file isn’t valid JSON.')
    }
    if (!isObject(data)) throw new Error('This file isn’t a circuit: expected a JSON object.')
    if (data.version !== 1) {
        throw new Error(typeof data.version === 'number' && data.version > 1
            ? `This circuit is file version ${data.version}; this app reads version 1. It may be from a newer BroncoSPUR.`
            : 'This file isn’t a circuit: it has no "version": 1.')
    }
    /** Parses the data members and converts them to arrays of specified type */
    const components = list(data.components, 'components').map(component)
    const wires = list(data.wires, 'wires').map(wire)
    const ids = new Set(components.map(c => c.id))
    const circuit: CircuitFile = { version: 1, components, wires, layout: layout(data.layout, ids) }
    try {
        // start() too: some faults (a misaligned address) only show once the values settle
        new Simulator(circuit).start()
    } catch (e) {
        throw new Error(cannotSimulate(e), { cause: e })
    }
    return circuit
}

/** Why a circuit was refused: the one reason in a sentence, or several as a list. */
function cannotSimulate(e: unknown): string {
    const errors = e instanceof CircuitError ? errorsIn(e.problems) : []
    if (errors.length < 2) return `This circuit can’t be simulated: ${e instanceof Error ? e.message : String(e)}`
    return [`This circuit can’t be simulated. ${errors.length} problems:`, ...errors.map(p => `• ${p.message}`)].join('\n')
}

/** True for a plain JSON object: not null, and not an array (`typeof` says "object" for both). */
export const isObject = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v)

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function list(v: unknown, key: string): unknown[] {
    if (!Array.isArray(v)) throw new Error(`This file isn’t a circuit: "${key}" should be a list.`)
    return v
}

function component(v: unknown, i: number): ComponentInstance {
    if (!isObject(v) || typeof v.id !== 'string' || typeof v.type !== 'string') {
        throw new Error(`Component ${i + 1} needs a text "id" and "type".`)
    }
    if (v.params !== undefined && !isObject(v.params)) {
        throw new Error(`Component "${v.id}": "params" should be an object.`)
    }
    return v.params === undefined ? { id: v.id, type: v.type } : { id: v.id, type: v.type, params: v.params }
}

function wire(v: unknown, i: number): Wire {
    if (!isObject(v) || typeof v.from !== 'string' || typeof v.to !== 'string') {
        throw new Error(`Wire ${i + 1} needs a text "from" and "to", like "alu.out".`)
    }
    return { from: v.from, to: v.to }
}

const ROTATIONS = [0, 90, 180, 270]

function layout(v: unknown, ids: Set<string>): Layout {
    if (v === undefined) return { nodes: {} }
    if (!isObject(v) || (v.nodes !== undefined && !isObject(v.nodes))) {
        throw new Error('The circuit’s "layout" should be an object with "nodes" keyed by component id.')
    }
    const nodes: Record<string, ComponentPos> = {}
    for (const [id, p] of Object.entries(v.nodes ?? {})) {
        if (!ids.has(id)) continue
        if (!isObject(p) || !isNumber(p.x) || !isNumber(p.y)) {
            throw new Error(`The layout of "${id}" needs a numeric "x" and "y".`)
        }
        nodes[id] = { id, x: p.x, y: p.y }
        if (p.rotation !== undefined) {
            if (!ROTATIONS.includes(p.rotation as number)) throw new Error(`The layout of "${id}" has a rotation other than 0, 90, 180 or 270.`)
            nodes[id].rotation = p.rotation as ComponentPos['rotation']
        }
    }
    if (isObject(v.wires)) {
        const wires: Record<string, WirePoint[]> = {}
        for (const [to, points] of Object.entries(v.wires)) {
            if (Array.isArray(points) && points.every(q => isObject(q) && isNumber(q.x) && isNumber(q.y))) {
                wires[to] = points.map(q => ({ x: (q as WirePoint).x, y: (q as WirePoint).y }))
            }
        }
        return { nodes, wires }
    }
    return { nodes }
}
