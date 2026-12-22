import type { Avoid, ShapeRef } from 'libavoid-js'
import type { Side } from '../registry.ts'
import type { Pt } from './geometry.ts'

// Wire routing with libavoid: one router per circuit, node boxes as obstacles,
// one pin per port and one connector per wire. Parallel wires are nudged apart,
// except wires leaving the same output port, which may share a trunk and split
// (see "Fan-out" in site/src/content/docs/Decisions/UI.md).

/** A node as the router sees it: its box and the canvas position of each port's handle. */
export type NodeGeom = {
    id: string
    x: number; y: number; width: number; height: number
    ports: { name: string; side: Side; x: number; y: number }[]
}

/**
 * A wire between two ports, keyed like the React Flow edge (the `to` port), with any
 * hand-placed bend points (`Layout.wires`) the route must pass through, in order.
 */
type WireGeom = { id: string; source: string; sourceHandle: string; target: string; targetHandle: string; bends?: readonly Pt[] }

/** The router's spacing settings, in canvas px (why each is what it is: site/src/content/docs/Code/Wire Routing.md). */
const ROUTING = {
    /** How far the obstacle box reaches past the node's body: the port chips stick out this far. */
    margin: 8,
    /** Space kept between wires and node boxes. */
    buffer: 8,
    /** Preferred gap between parallel wires once nudged apart. */
    nudge: 8,
    /** Cost of each bend, so routes prefer fewer corners. Must be > 0: libavoid aborts the whole wasm module on 0. */
    bendPenalty: 50,
}

/**
 * Routes every wire. Returns each routed wire's points from source handle to
 * target handle; wires libavoid can't route are left out, so the caller can
 * fall back to a plain step edge for them.
 */
export function routeWires(A: Avoid, nodes: NodeGeom[], wires: WireGeom[]): Map<string, Pt[]> {
    const router = new A.Router(A.RouterFlag.OrthogonalRouting)
    try {
        router.setRoutingParameter(A.RoutingParameter.shapeBufferDistance, ROUTING.buffer)
        router.setRoutingParameter(A.RoutingParameter.idealNudgingDistance, ROUTING.nudge)
        router.setRoutingParameter(A.RoutingParameter.segmentPenalty, Math.max(1, ROUTING.bendPenalty))
        // This optional pre-pass dominates the cost (about 900ms vs 50ms for 25 nodes and
        // 60 wires), and nudging is global, so it would make every drag frame that slow.
        router.setRoutingOption(A.RoutingOption.performUnifyingNudgingPreprocessingStep, false)
        // Ports are fixed points: never slide a wire's end along the node's edge.
        router.setRoutingOption(A.RoutingOption.nudgeOrthogonalSegmentsConnectedToShapes, false)
        // Wires from one output carry the same value: let them overlap and branch.
        router.setRoutingOption(A.RoutingOption.nudgeSharedPathsWithCommonEndPoint, false)

        const DIR: Record<Side, number> = {
            left: A.ConnDirFlag.ConnDirLeft, right: A.ConnDirFlag.ConnDirRight,
            top: A.ConnDirFlag.ConnDirUp, bottom: A.ConnDirFlag.ConnDirDown,
        }

        // Per port: the shape and pin class to attach to, the real handle point, and the
        // pin point on the obstacle box (the handle pushed out to the box's edge, for
        // handles that sit on the node's body instead of at a chip's tip).
        const pins = new Map<string, { shape: ShapeRef; pin: number; handle: Pt; pinPt: Pt }>()
        for (const n of nodes) {
            const m = ROUTING.margin
            const box = { x: n.x - m, y: n.y - m, width: n.width + 2 * m, height: n.height + 2 * m }
            const shape = router.addShape(box)
            n.ports.forEach((p, i) => {
                const pinPt = {
                    x: p.side === 'left' ? box.x : p.side === 'right' ? box.x + box.width : p.x,
                    y: p.side === 'top' ? box.y : p.side === 'bottom' ? box.y + box.height : p.y,
                }
                const pin = shape.addPin({
                    classId: i + 1, proportional: false, directions: DIR[p.side],
                    x: pinPt.x - box.x, y: pinPt.y - box.y,
                })
                pin.setExclusive(false)   // an output can drive several wires
                pins.set(`${n.id}.${p.name}`, { shape, pin: i + 1, handle: { x: p.x, y: p.y }, pinPt })
            })
        }

        const conns = wires.flatMap(w => {
            const from = pins.get(`${w.source}.${w.sourceHandle}`)
            const to = pins.get(`${w.target}.${w.targetHandle}`)
            if (!from || !to) return []
            const conn = router.addConnector({ shape: from.shape, pin: from.pin }, { shape: to.shape, pin: to.pin })
            // Bend points become libavoid's routing checkpoints: the wire still routes around nodes between them.
            if (w.bends?.length) conn.setRoutingCheckpoints([...w.bends])
            return [{ w, from, to, conn }]
        })

        router.processTransaction()

        const routes = new Map<string, Pt[]>()
        for (const { w, from, to, conn } of conns) {
            if (!conn.hasValidRoute()) continue
            const pts: Pt[] = conn.displayRoute().map(p => ({ x: p.x, y: p.y }))
            // Join the route to the real handles where the pin was pushed out to the box.
            if (!near(from.handle, from.pinPt)) pts.unshift(from.handle)
            if (!near(to.handle, to.pinPt)) pts.push(to.handle)
            routes.set(w.id, pts)
        }
        return routes
    } finally {
        router.delete()
    }
}

const near = (a: Pt, b: Pt) => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5
