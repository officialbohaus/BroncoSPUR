import { beforeAll, describe, expect, test } from 'vitest'
import { AvoidLib, type Avoid } from 'libavoid-js'
import { routeWires, type NodeGeom } from '#src/ui/canvas/routing/route.ts'
import { junctions, type Pt } from '#src/ui/canvas/routing/geometry.ts'
import stubGeometry from './stub-geometry.json'

let A: Avoid
beforeAll(async () => { await AvoidLib.load(); A = AvoidLib.getInstance() })

// A box with chips sticking 8px out of it: handles sit 8px outside the body.
const node = (id: string, x: number, y: number, ports: NodeGeom['ports'] = []): NodeGeom =>
    ({ id, x, y, width: 80, height: 40, ports })
const outR = (name: string, n: { x: number; y: number }, dy = 20) => ({ name, side: 'right' as const, x: n.x + 88, y: n.y + dy })
const inL = (name: string, n: { x: number; y: number }, dy = 20) => ({ name, side: 'left' as const, x: n.x - 8, y: n.y + dy })

// Inset by 2px: a bare handle sits on the body edge, give or take ~1.5px of measurement.
const inside = (p: Pt, n: NodeGeom) => p.x > n.x + 2 && p.x < n.x + n.width - 2 && p.y > n.y + 2 && p.y < n.y + n.height - 2
const segmentsCross = (route: Pt[], n: NodeGeom) => route.slice(1).some((b, i) => {
    const a = route[i]
    for (let t = 0; t <= 1; t += 0.05) if (inside({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, n)) return true
    return false
})
const orthogonal = (r: Pt[]) => r.slice(1).every((b, i) => b.x === r[i].x || b.y === r[i].y)
// Measured geometry has sub-pixel handle positions: allow a jog of under a pixel.
const orthogonalish = (r: Pt[]) => r.slice(1).every((b, i) => Math.abs(b.x - r[i].x) < 1 || Math.abs(b.y - r[i].y) < 1)
// The direction a wire must travel to leave a port on each side.
const OUTWARD = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 } }
/** Whether the route's first real segment (longer than 1px) heads straight out of the port's side. */
const leaves = (r: Pt[], side: keyof typeof OUTWARD) => {
    for (let i = 1; i < r.length; i++) {
        const dx = r[i].x - r[0].x, dy = r[i].y - r[0].y
        if (Math.hypot(dx, dy) <= 1) continue
        const d = OUTWARD[side]
        return d.x ? Math.sign(dx) === d.x && Math.abs(dy) < 1 : Math.sign(dy) === d.y && Math.abs(dx) < 1
    }
    return false
}

describe('routeWires', () => {
    test('routes around a node in the way, orthogonally, from handle to handle', () => {
        const a = node('a', 0, 100), b = node('b', 400, 100), block = node('block', 200, 90)
        a.ports.push(outR('out', a)); b.ports.push(inL('in', b))
        const routes = routeWires(A, [a, b, block], [{ id: 'b.in', source: 'a', sourceHandle: 'out', target: 'b', targetHandle: 'in' }])
        const r = routes.get('b.in')!
        expect(r[0]).toEqual({ x: 88, y: 120 })
        expect(r[r.length - 1]).toEqual({ x: 392, y: 120 })
        expect(orthogonal(r)).toBe(true)
        expect(segmentsCross(r, block)).toBe(false)
    })

    test('wires from different outputs running side by side are nudged apart', () => {
        const a = node('a', 0, 0), b = node('b', 400, 0)
        a.ports.push(outR('x', a, 10), outR('y', a, 30))
        b.ports.push(inL('x', b, 30), inL('y', b, 10))      // crossed, so the wires must run in parallel
        const routes = routeWires(A, [a, b], [
            { id: 'b.x', source: 'a', sourceHandle: 'x', target: 'b', targetHandle: 'x' },
            { id: 'b.y', source: 'a', sourceHandle: 'y', target: 'b', targetHandle: 'y' },
        ])
        const vx = routes.get('b.x')!.find((p, i, r) => i > 0 && p.x === r[i - 1].x)!
        const vy = routes.get('b.y')!.find((p, i, r) => i > 0 && p.x === r[i - 1].x)!
        expect(Math.abs(vx.x - vy.x)).toBeGreaterThanOrEqual(4)
    })

    test('fan-out from one output shares a trunk and gets a junction dot', () => {
        const s = node('s', 0, 100), t1 = node('t1', 400, 0), t2 = node('t2', 400, 200)
        s.ports.push(outR('q', s)); t1.ports.push(inL('d', t1)); t2.ports.push(inL('d', t2))
        const routes = routeWires(A, [s, t1, t2], [
            { id: 't1.d', source: 's', sourceHandle: 'q', target: 't1', targetHandle: 'd' },
            { id: 't2.d', source: 's', sourceHandle: 'q', target: 't2', targetHandle: 'd' },
        ])
        const dots = junctions([routes.get('t1.d')!, routes.get('t2.d')!])
        expect(dots).toHaveLength(1)
        expect(dots[0].y).toBe(120)
        expect(dots[0].x).toBeGreaterThan(88)
    })

    test('a wire passes through its bend points, in order, and stays orthogonal', () => {
        const a = node('a', 0, 100), b = node('b', 400, 100)
        a.ports.push(outR('out', a)); b.ports.push(inL('in', b))
        const bends = [{ x: 160, y: 32 }, { x: 304, y: 240 }]
        const routes = routeWires(A, [a, b], [{ id: 'b.in', source: 'a', sourceHandle: 'out', target: 'b', targetHandle: 'in', bends }])
        const r = routes.get('b.in')!
        expect(orthogonal(r)).toBe(true)
        // Each bend point lies on the route (on a segment), the first one before the second.
        const at = (p: Pt) => r.slice(1).findIndex((q, i) => {
            const o = r[i]
            return (o.x === q.x && o.x === p.x && p.y >= Math.min(o.y, q.y) && p.y <= Math.max(o.y, q.y))
                || (o.y === q.y && o.y === p.y && p.x >= Math.min(o.x, q.x) && p.x <= Math.max(o.x, q.x))
        })
        expect(at(bends[0])).toBeGreaterThanOrEqual(0)
        expect(at(bends[1])).toBeGreaterThanOrEqual(at(bends[0]))
    })

    // Geometry of the stub template as measured in Chrome (node boxes, chip-tip handles).
    // Its tight gaps made libavoid slide wire ends along node edges (the
    // nudgeOrthogonalSegmentsConnectedToShapes option), so wires left ports sideways.
    test('on the stub, every wire runs orthogonally from handle to handle without crossing a node', () => {
        type Wire = { id: string; source: string; sourceHandle: string; target: string; targetHandle: string }
        const { nodes, wires } = stubGeometry as unknown as { nodes: NodeGeom[]; wires: Wire[] }
        const routes = routeWires(A, nodes, wires)
        const handle = (id: string, port: string) => nodes.find(n => n.id === id)!.ports.find(p => p.name === port)!
        expect(routes.size).toBe(wires.length)
        for (const w of wires) {
            const r = routes.get(w.id)!
            const from = handle(w.source, w.sourceHandle), to = handle(w.target, w.targetHandle)
            expect(r[0], w.id).toEqual({ x: from.x, y: from.y })
            expect(r[r.length - 1], w.id).toEqual({ x: to.x, y: to.y })
            expect(orthogonalish(r), w.id).toBe(true)
            expect(leaves(r, from.side), `${w.id} leaves ${w.source}.${w.sourceHandle} outward`).toBe(true)
            expect(leaves([...r].reverse(), to.side), `${w.id} enters ${w.target}.${w.targetHandle} from outside`).toBe(true)
            for (const n of nodes) expect(segmentsCross(r, n), `${w.id} crosses ${n.id}`).toBe(false)
        }
    })

    test('a handle on the node body (no chip) joins the route at the real handle', () => {
        const a = node('a', 0, 0), b = node('b', 300, 0)
        a.ports.push({ name: 'out', side: 'right', x: 80, y: 20 })   // bare handle on the body edge
        b.ports.push(inL('in', b))
        const r = routeWires(A, [a, b], [{ id: 'b.in', source: 'a', sourceHandle: 'out', target: 'b', targetHandle: 'in' }]).get('b.in')!
        expect(r[0]).toEqual({ x: 80, y: 20 })
        expect(r[1]).toEqual({ x: 88, y: 20 })
    })

    test('wires to unknown ports are skipped', () => {
        const a = node('a', 0, 0)
        expect(routeWires(A, [a], [{ id: 'x.y', source: 'a', sourceHandle: 'nope', target: 'x', targetHandle: 'y' }]).size).toBe(0)
    })
})

describe('routeWires speed', () => {
    // About the size of the MIPS template. With libavoid's unifying nudging pre-pass on, this
    // takes ~900ms, every reroute, including each drag frame; with it off, ~50ms.
    test('25 nodes and 60 wires route in well under half a second', () => {
        let seed = 7
        const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 2 ** 32 * n) }
        const nodes: NodeGeom[] = []
        for (let i = 0; i < 25; i++) {
            const x = (i % 5) * 260, y = Math.floor(i / 5) * 200
            nodes.push({ id: `n${i}`, x, y, width: 150, height: 110, ports: [
                ...[0, 1, 2, 3].map(k => ({ name: `i${k}`, side: 'left' as const, x: x - 8, y: y + 22 * (k + 1) })),
                ...[0, 1].map(k => ({ name: `o${k}`, side: 'right' as const, x: x + 158, y: y + 37 * (k + 1) })),
            ] })
        }
        const used = new Set<string>()
        const wires: { id: string; source: string; sourceHandle: string; target: string; targetHandle: string }[] = []
        for (let tries = 0; wires.length < 60; tries++) {
            if (tries > 10_000) throw new Error('wire generator stuck')
            const s = rnd(25), t = rnd(25), o = rnd(2), k = rnd(4)
            if (s === t || used.has(`n${t}.i${k}`)) continue
            used.add(`n${t}.i${k}`)
            wires.push({ id: `n${t}.i${k}`, source: `n${s}`, sourceHandle: `o${o}`, target: `n${t}`, targetHandle: `i${k}` })
        }
        const t0 = performance.now()
        const routes = routeWires(A, nodes, wires)
        expect(performance.now() - t0).toBeLessThan(400)
        expect(routes.size).toBe(60)
    })
})
