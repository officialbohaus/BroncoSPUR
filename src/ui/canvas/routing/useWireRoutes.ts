import { useStore, useStoreApi, type Edge } from '@xyflow/react'
import { AvoidLib, type Avoid } from 'libavoid-js'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { Side } from '../registry.ts'
import type { WireData } from '../toFlow.ts'
import type { Bends } from '#src/session/layout.ts'
import { findHops, junctions, type Hop, type Pt } from './geometry.ts'
import { routeWires, type NodeGeom } from './route.ts'

/** The routing result every wire reads. */
export type WireRoutes = {
    /** Routed points per edge id; edges missing here are drawn as plain step edges. */
    routes: Map<string, Pt[]>
    /** Junction dots where fan-out wires split: the driving port, and whether it's a control signal. */
    dots: { x: number; y: number; source: string; control: boolean }[]
    /** Wire jumps per edge id, where a horizontal run crosses another output's wire. */
    hops: Map<string, Hop[]>
}

const EMPTY: WireRoutes = { routes: new Map(), dots: [], hops: new Map() }
const NO_BENDS: Bends = {}
/** Provides the routes from `useWireRoutes`; Canvas wraps React Flow in it. Empty until routing is ready. */
export const RoutesContext = createContext<WireRoutes>(EMPTY)
/** The current routes, for a WireEdge to find its own. */
export const useRoutes = () => useContext(RoutesContext)

// The wasm module loads once per page. Until it's ready, wires are plain step edges.
let loading: Promise<Avoid> | undefined
const loadAvoid = () => (loading ??= AvoidLib.load().then(() => AvoidLib.getInstance()))

/**
 * Routes every wire around the nodes with libavoid, through its bend points in `bends`,
 * and recomputes whenever a node's position, size or handles change (dragging, a chip
 * expanding or changing format) or the bend points change.
 * Must be used inside a ReactFlowProvider. Falls back to no routes if libavoid fails.
 */
export function useWireRoutes(edges: Edge<WireData>[], bends: Bends = NO_BENDS): WireRoutes {
    const [avoid, setAvoid] = useState<Avoid | null>(null)
    useEffect(() => {
        let live = true
        loadAvoid().then(a => { if (live) setAvoid(a) }, err => console.error('libavoid failed to load; wires stay unrouted', err))
        return () => { live = false }
    }, [])

    // A string fingerprint of all routing-relevant geometry, so routing reruns only when
    // something actually moved or resized, not on every store update.
    const fingerprint = useStore(s => {
        let key = ''
        for (const n of s.nodeLookup.values()) {
            const { x, y } = n.internals.positionAbsolute
            const hb = n.internals.handleBounds
            key += `${n.id}:${x},${y},${n.measured.width},${n.measured.height};`
            for (const h of [...(hb?.source ?? []), ...(hb?.target ?? [])]) key += `${h.id}@${h.x},${h.y};`
        }
        return key
    })
    const store = useStoreApi()

    return useMemo(() => {
        if (!avoid || !fingerprint) return EMPTY
        const nodes: NodeGeom[] = []
        for (const n of store.getState().nodeLookup.values()) {
            const { x, y } = n.internals.positionAbsolute
            const hb = n.internals.handleBounds
            if (!n.measured.width || !n.measured.height || !hb) return EMPTY   // not measured yet
            nodes.push({
                id: n.id, x, y, width: n.measured.width, height: n.measured.height,
                ports: [...(hb.source ?? []), ...(hb.target ?? [])].map(h => ({
                    name: h.id ?? '', side: h.position as Side,
                    x: x + h.x + h.width / 2, y: y + h.y + h.height / 2,
                })),
            })
        }
        const wires = edges.map(e => ({ id: e.id, source: e.source, sourceHandle: e.sourceHandle ?? '', target: e.target, targetHandle: e.targetHandle ?? '', bends: bends[e.id] }))

        let routes: Map<string, Pt[]>
        try {
            routes = routeWires(avoid, nodes, wires)
        } catch (err) {
            console.error('Wire routing failed; drawing plain step edges', err)
            return EMPTY
        }

        // Fan-out: group routed wires by their driving port and find where they split.
        const bySource = new Map<string, { routes: Pt[][]; control: boolean }>()
        for (const e of edges) {
            const r = routes.get(e.id)
            if (!r || !e.data) continue
            const g = bySource.get(e.data.from) ?? { routes: [], control: e.data.control }
            g.routes.push(r)
            bySource.set(e.data.from, g)
        }
        const dots = [...bySource].flatMap(([source, g]) => junctions(g.routes).map(p => ({ ...p, source, control: g.control })))
        const hops = findHops(edges.flatMap(e => {
            const points = routes.get(e.id)
            return points && e.data ? [{ id: e.id, source: e.data.from, points }] : []
        }))
        return { routes, dots, hops }
    }, [avoid, fingerprint, edges, bends, store])
}
