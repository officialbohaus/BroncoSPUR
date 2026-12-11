// The editor's side of circuit files (Decisions/Sharing.md): dragged positions written
// into a circuit, and the names a downloaded or uploaded file goes by. Writing and
// checking the file itself is #sim/tools/circuitFile.ts.
import type { CircuitFile, ComponentPos, Layout, WirePoint } from '#src/sim/types.ts'

/** Wire bend points keyed by the wire's `to` port, as in `Layout.wires`. */
export type Bends = Record<string, WirePoint[]>

/**
 * `circuit` with its layout's node positions replaced by `positions` (rounded to whole
 * pixels), keeping each node's rotation and the wire bend points. Components missing
 * from `positions` keep their position, if they had one.
 */
export function withPositions(circuit: CircuitFile, positions: Record<string, { x: number; y: number }>): CircuitFile {
    const nodes: Record<string, ComponentPos> = {}
    for (const { id } of circuit.components) {
        const old = circuit.layout.nodes[id]
        const p = positions[id] ?? old
        if (!p) continue
        nodes[id] = { ...old, id, x: Math.round(p.x), y: Math.round(p.y) }
    }
    return { ...circuit, layout: { ...circuit.layout, nodes } }
}

/**
 * `circuit` with its layout's wire bend points replaced by `bends`, rounded to whole
 * pixels. Wires with no bend points, and keys that aren't a wire's `to` port, are left
 * out; with none left, the layout has no `wires` at all.
 */
export function withBends(circuit: CircuitFile, bends: Bends): CircuitFile {
    const wires: Bends = {}
    for (const { to } of circuit.wires) {
        const points = bends[to]
        if (points?.length) wires[to] = points.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) }))
    }
    const layout: Layout = { ...circuit.layout, wires }
    if (!Object.keys(wires).length) delete layout.wires
    return { ...circuit, layout }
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
