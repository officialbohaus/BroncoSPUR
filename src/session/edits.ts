// The edits: every way the open circuit can change (Decisions/Circuit Document.md). Each makes
// an Edit, for the Session's `edit`: `session.edit(move({ alu: { x: 160, y: 80 } }))`.
import type { ComponentPos, Layout, WirePoint } from '#src/sim/types.ts'
import type { CircuitDocument, LoadedProgram } from './document.ts'
import { layoutFrom, rounded } from './layout.ts'

/**
 * One change to the open circuit: takes a document and returns the one after it. It never
 * changes the document it's given, and returns that same document when there's nothing to change.
 */
export type Edit = (document: CircuitDocument) => CircuitDocument

/**
 * Moves components to `positions` (top-left corners, by id), rounded to whole pixels. Ids that
 * aren't in the circuit are ignored, and a component's rotation is kept.
 */
export const move = (positions: Readonly<Record<string, WirePoint>>): Edit => document => {
    const nodes: Record<string, ComponentPos> = {}
    for (const { id } of document.circuit.components) {
        if (!Object.hasOwn(positions, id)) continue
        const old = document.layout.nodes[id]
        const p = rounded(positions[id])
        if (old?.x !== p.x || old.y !== p.y) nodes[id] = { ...old, id, ...p }
    }
    if (Object.keys(nodes).length === 0) return document
    return { ...document, layout: { ...document.layout, nodes: { ...document.layout.nodes, ...nodes } } }
}

/**
 * Gives the wire into port `to` the bend points `points`, in order from its driver, replacing
 * the ones it had; an empty list takes them away. Ignored when there's no such wire.
 */
export const bend = (to: string, points: readonly WirePoint[]): Edit => document => {
    const old = document.layout.wires?.[to] ?? []
    const next = points.map(rounded)
    const same = next.length === old.length && next.every((p, i) => p.x === old[i].x && p.y === old[i].y)
    if (same || !document.circuit.wires.some(w => w.to === to)) return document
    const wires = { ...document.layout.wires, [to]: next }
    if (next.length === 0) delete wires[to]
    return { ...document, layout: layoutFrom(document.layout.nodes, wires) }
}

/**
 * Replaces the whole layout, for Reset layout. The document gets `layout` itself, not a copy,
 * so the autosave can tell that a template is back to the layout in its code (ui/files/autosave.ts).
 */
export const setLayout = (layout: Layout): Edit => document =>
    document.layout === layout ? document : { ...document, layout }

/**
 * Names component `id`, for the screen to show instead of its id. A blank name takes the name
 * away. Its wires, place and state stay, since they go by the id. Ignored when there's no such component.
 */
export const rename = (id: string, name: string): Edit => document => {
    const next = name.trim() || undefined
    const old = document.circuit.components.find(c => c.id === id)
    if (!old || old.name === next) return document
    const { type, params } = old
    const renamed = { id, type, ...(next && { name: next }), ...(params && { params }) }
    const components = document.circuit.components.map(c => c === old ? renamed : c)
    return { ...document, circuit: { ...document.circuit, components } }
}

/** Loads `program`: the Session goes back to cycle 0 with it. */
export const loadProgram = (program: LoadedProgram): Edit => document =>
    document.program === program ? document : { ...document, program }
