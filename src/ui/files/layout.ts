// The editor's side of circuit files (Decisions/Sharing.md): a layout written into a
// circuit, and the names a downloaded or uploaded file goes by. Writing and
// checking the file itself is #sim/tools/circuitFile.ts.
import type { CircuitFile, ComponentPos, Layout, WirePoint } from '#src/sim/types.ts'

/** Wire bend points keyed by the wire's `to` port, as in `Layout.wires`. */
export type Bends = Record<string, WirePoint[]>

/**
 * `circuit` laid out by `layout`, rounded to whole pixels and kept to what's in the
 * circuit: node entries for ids that aren't a component, and bend points for wires that
 * aren't in it, are dropped.
 * - A component `layout` leaves out keeps the position it had, if it had one (a component
 *   added to a template's code after its layout was saved).
 * - Bend points are replaced as a whole: a wire `layout` gives none has none, and with
 *   none at all the layout has no `wires`.
 * - A node entry's own fields win over the old ones it doesn't give (a drag doesn't know
 *   a node's rotation, so it's kept).
 */
export function withLayout(circuit: CircuitFile, layout: Layout): CircuitFile {
    const nodes: Record<string, ComponentPos> = {}
    for (const { id } of circuit.components) {
        const old = circuit.layout.nodes[id]
        const p = layout.nodes[id] ?? old
        if (!p) continue
        nodes[id] = { ...old, ...p, id, x: Math.round(p.x), y: Math.round(p.y) }
    }
    const wires: Bends = {}
    for (const { to } of circuit.wires) {
        const points = layout.wires?.[to]
        if (points?.length) wires[to] = points.map(q => ({ x: Math.round(q.x), y: Math.round(q.y) }))
    }
    return { ...circuit, layout: layoutFrom(nodes, wires) }
}

/** A layout of `nodes` and the bend points `wires`, with no `wires` at all when no wire has bend points. */
export function layoutFrom(nodes: Record<string, ComponentPos>, wires: Bends): Layout {
    return Object.keys(wires).length ? { nodes, wires } : { nodes }
}

/** A file name for `name`: lower case, words joined by `-`, ending in `.json`. */
export function fileName(name: string): string {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    return `${slug || 'circuit'}.json`
}

/** The name to show for a file: its name without the `.json`. */
export function circuitName(file: string): string {
    return file.replace(/\.json$/i, '') || 'Imported circuit'
}
