// The editor's side of circuit files (Decisions/Sharing.md): dragged positions written
// into a circuit, and the names a downloaded or uploaded file goes by. Writing and
// checking the file itself is #sim/tools/circuitFile.ts.
import type { CircuitFile, ComponentPos } from '#src/sim/types.ts'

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

/** A file name for `name`: lower case, words joined by `-`, ending in `.json`. */
export function fileName(name: string): string {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    return `${slug || 'circuit'}.json`
}

/** The name to show for a file: its name without the `.json`. */
export function circuitName(file: string): string {
    return file.replace(/\.json$/i, '') || 'Imported circuit'
}
