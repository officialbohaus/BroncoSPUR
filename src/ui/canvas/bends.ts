// Hand-placed wire bend points (Layout.wires), edited on the canvas in Edit mode: the
// pure steps (snapping, where a new point goes along the wire) and the context that
// hands each wire its points and a way to change them. Routing passes the points to
// libavoid as its routing checkpoints (routing/route.ts), so a wire goes through each in
// order and still routes around nodes between them.
import { createContext, useContext } from 'react'
import type { Bends } from '#src/session/layout.ts'
import { GRID } from './dotGrid.ts'
import type { Pt } from './routing/geometry.ts'

/** `p` on the nearest snap point, the same grid nodes snap to. */
export const snap = (p: Pt): Pt => ({ x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID })

/**
 * How far along the polyline `line` the point closest to `p` is, in canvas px from its
 * start. A line of one point is 0 long.
 */
export function along(line: readonly Pt[], p: Pt): number {
    let best = Infinity, at = 0, walked = 0
    for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i]
        const len = Math.hypot(b.x - a.x, b.y - a.y)
        const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len ** 2)) : 0
        const d = Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y)
        if (d < best) { best = d; at = walked + t * len }
        walked += len
    }
    return at
}

/**
 * `points` with `p` added where it falls along the wire: before the first existing
 * point that's further along `line` than `p`. `line` is the wire as drawn (its route),
 * which passes through the existing points.
 */
export function insertBend(points: readonly Pt[], line: readonly Pt[], p: Pt): Pt[] {
    const here = along(line, p)
    const i = points.findIndex(q => along(line, q) > here)
    return i < 0 ? [...points, p] : [...points.slice(0, i), p, ...points.slice(i)]
}

/** `points` with the `i`th replaced by `p`. */
export const moveBend = (points: readonly Pt[], i: number, p: Pt): Pt[] => points.map((q, j) => j === i ? p : q)

/** `points` without the `i`th. */
export const removeBend = (points: readonly Pt[], i: number): Pt[] => points.filter((_, j) => j !== i)

/**
 * `points` without any point on the same spot as the one before it. libavoid ignores all
 * of a wire's bend points when two in a row are the same, so a point added onto or
 * dragged onto its neighbour merges with it.
 */
export const tidy = (points: readonly Pt[]): Pt[] =>
    points.filter((p, i) => i === 0 || p.x !== points[i - 1].x || p.y !== points[i - 1].y)

/**
 * Whether `p` is within one grid cell of either end of `line`, the wire's route: libavoid
 * ignores a bend point that close to a port, so none is added or dragged there.
 */
export function nearPort(line: readonly Pt[], p: Pt): boolean {
    if (!line.length) return false
    const near = (q: Pt) => Math.hypot(q.x - p.x, q.y - p.y) < GRID
    return near(line[0]) || near(line[line.length - 1])
}

/** What a wire needs to show and edit its bend points. */
export type BendEditor = {
    bends: Bends
    /**
     * Sets wire `id`'s points. `save` is false while a point is being dragged (the wire
     * reroutes live) and true once the edit is done (it becomes one edit to the document).
     */
    change(id: string, points: readonly Pt[], save: boolean): void
}

/** Provided by Canvas; the default has no bend points and ignores changes. */
export const BendsContext = createContext<BendEditor>({ bends: {}, change() {} })
export const useBends = () => useContext(BendsContext)
