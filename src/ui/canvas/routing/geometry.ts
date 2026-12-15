// Pure helpers for routed wires: polylines of { x, y } points in canvas px.

/** A point in canvas px. */
export type Pt = { x: number; y: number }

const EPS = 0.5
const same = (a: Pt, b: Pt) => Math.abs(a.x - b.x) < EPS && Math.abs(a.y - b.y) < EPS

/**
 * A wire jump: the stretch of a horizontal segment at height `y`, from `from` to `to`
 * (from < to), drawn as an arc over the vertical wire(s) it crosses.
 */
export type Hop = { y: number; from: number; to: number }

/** Radius of a wire jump, in canvas px. */
export const HOP_RADIUS = 5

/**
 * An SVG path through the points. Horizontal segments jump over the given hops
 * with a half-ellipse bulging upward, whichever way the segment runs.
 */
export function pathD(points: Pt[], hops: Hop[] = []): string {
    let d = `M ${points[0].x} ${points[0].y}`
    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i]
        if (Math.abs(a.y - b.y) < EPS && hops.length) {
            const dir = Math.sign(b.x - a.x)
            const lo = Math.min(a.x, b.x), hi = Math.max(a.x, b.x)
            const here = hops
                .filter(h => Math.abs(h.y - a.y) < EPS && h.from > lo && h.to < hi)
                .sort((p, q) => dir * (p.from - q.from))
            for (const h of here) {
                const [start, end] = dir > 0 ? [h.from, h.to] : [h.to, h.from]
                // Clockwise on screen (sweep 1) goes over the top when travelling right.
                d += ` L ${start} ${a.y} A ${(h.to - h.from) / 2} ${HOP_RADIUS} 0 0 ${dir > 0 ? 1 : 0} ${end} ${a.y}`
            }
        }
        d += ` L ${b.x} ${b.y}`
    }
    return d
}

type Seg = { a: Pt; b: Pt }
const segments = (points: Pt[]) => points.slice(1).map((b, i) => ({ a: points[i], b }))
const isH = (s: Seg) => Math.abs(s.a.y - s.b.y) < EPS && Math.abs(s.a.x - s.b.x) >= 1
const isV = (s: Seg) => Math.abs(s.a.x - s.b.x) < EPS && Math.abs(s.a.y - s.b.y) >= 1

/**
 * Where wires jump each other: every point where a horizontal segment crosses a
 * vertical segment of a wire from a different output (wires from the same output
 * are connected, so they meet at a junction dot instead). The horizontal wire
 * jumps. Crossings closer together than a jump's width merge into one wider jump,
 * so a wire bridges a bundle of parallel wires in one arc. Jumps that would reach
 * within 2px of a bend or a port are left out, as are touches at a segment's end.
 *
 * @returns the jumps per wire id, for wires that have any
 */
export function findHops(wires: { id: string; source: string; points: Pt[] }[], r = HOP_RADIUS): Map<string, Hop[]> {
    const verticals = wires.flatMap(w => segments(w.points).filter(isV).map(s => ({ source: w.source, s })))
    const out = new Map<string, Hop[]>()
    for (const w of wires) {
        const hops: Hop[] = []
        for (const h of segments(w.points).filter(isH)) {
            const y = h.a.y, lo = Math.min(h.a.x, h.b.x), hi = Math.max(h.a.x, h.b.x)
            const xs = verticals
                .filter(({ source, s }) => {
                    if (source === w.source) return false
                    const top = Math.min(s.a.y, s.b.y), bottom = Math.max(s.a.y, s.b.y)
                    return s.a.x > lo && s.a.x < hi && y > top + 2 && y < bottom - 2
                })
                .map(({ s }) => s.a.x)
                .sort((p, q) => p - q)
            // Cluster crossings that are too close for separate jumps.
            const spans: { from: number; to: number }[] = []
            for (const x of xs) {
                const last = spans[spans.length - 1]
                if (last && x - r <= last.to + 2) last.to = x + r
                else spans.push({ from: x - r, to: x + r })
            }
            for (const sp of spans)
                if (sp.from >= lo + 2 && sp.to <= hi - 2) hops.push({ y, ...sp })
        }
        if (hops.length) out.set(w.id, hops)
    }
    return out
}

const segLengths = (points: Pt[]) =>
    points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y))

/** Total length of the polyline. */
export const lengthOf = (points: Pt[]) => segLengths(points).reduce((a, b) => a + b, 0)

/** The point `d` px along the polyline (clamped to its ends). */
export function pointAt(points: Pt[], d: number): Pt {
    const lens = segLengths(points)
    let left = Math.max(0, d)
    for (let i = 0; i < lens.length; i++) {
        if (left <= lens[i] || i === lens.length - 1) {
            const t = lens[i] === 0 ? 0 : Math.min(1, left / lens[i])
            const a = points[i], b = points[i + 1]
            return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
        }
        left -= lens[i]
    }
    return points[0]
}

/** Midpoint by length: where a wire's value label goes. */
export const midpoint = (points: Pt[]): Pt => pointAt(points, lengthOf(points) / 2)

/**
 * How far two routes from the same start run together before splitting, in px.
 * Both are walked by distance; they share a prefix while their points coincide.
 */
export function sharedLength(a: Pt[], b: Pt[]): number {
    if (a.length < 2 || b.length < 2 || !same(a[0], b[0])) return 0
    const cum = (pts: Pt[]) => segLengths(pts).reduce<number[]>((acc, l) => [...acc, acc[acc.length - 1] + l], [0])
    const max = Math.min(lengthOf(a), lengthOf(b))
    // Between consecutive vertices of either route both are straight, so checking
    // each piece's midpoint and end is enough to know whether the piece is shared.
    const stops = [...new Set([...cum(a), ...cum(b)].filter(d => d <= max))].sort((x, y) => x - y)
    let shared = 0
    for (let i = 1; i < stops.length; i++) {
        const mid = (stops[i - 1] + stops[i]) / 2
        if (!same(pointAt(a, mid), pointAt(b, mid)) || !same(pointAt(a, stops[i]), pointAt(b, stops[i]))) break
        shared = stops[i]
    }
    return shared
}

/**
 * Junction dots for fan-out: given the routes of every wire leaving one output,
 * the points where any two of them split apart. Routes that split right at the
 * port, or where one is entirely a prefix of another, get no dot.
 */
export function junctions(routes: Pt[][]): Pt[] {
    const dots: Pt[] = []
    for (let i = 0; i < routes.length; i++)
        for (let j = i + 1; j < routes.length; j++) {
            const d = sharedLength(routes[i], routes[j])
            if (d <= 0 || d >= lengthOf(routes[i]) - EPS || d >= lengthOf(routes[j]) - EPS) continue
            const p = pointAt(routes[i], d)
            if (!dots.some(q => same(p, q))) dots.push(p)
        }
    return dots
}
