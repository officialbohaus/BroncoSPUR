// A starting layout for components the circuit file gives no position, so a circuit can
// be written with an empty `layout: { nodes: {} }`, arranged on the canvas, and saved
// with Copy layout. Components are placed in circuit order, left to right, in rows of a
// near-square grid. Cells are big enough for the largest nodes (Control, the memories),
// so nothing overlaps; the result is meant to be rearranged, not kept.
import type { ReadonlyCircuit } from '#src/sim/cycle.ts'
import type { Layout } from '#src/sim/types.ts'
import { GRID } from './portGrid.ts'

/** Distance between neighbouring grid cells, in canvas px (whole grid units). */
export const CELL = { x: 24 * GRID, y: 16 * GRID }

/**
 * A top-left position for every component missing from `layout.nodes`, keyed by
 * id. They form a grid in circuit order, starting at the origin, or one row below the
 * lowest positioned component (aligned with the leftmost) when some already have one.
 */
export function placeUnpositioned(circuit: ReadonlyCircuit, layout: Layout): Record<string, { x: number; y: number }> {
    const known = layout.nodes
    const missing = circuit.components.filter(c => !known[c.id]).map(c => c.id)
    if (missing.length === 0) return {}
    const placed = Object.values(known)
    const x0 = placed.length ? Math.min(...placed.map(p => p.x)) : 0
    const y0 = placed.length ? Math.max(...placed.map(p => p.y)) + CELL.y : 0
    const columns = Math.ceil(Math.sqrt(missing.length))
    return Object.fromEntries(missing.map((id, i) => [id, {
        x: x0 + (i % columns) * CELL.x,
        y: y0 + Math.floor(i / columns) * CELL.y,
    }]))
}
