import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, useStore, type EdgeProps } from '@xyflow/react'
import { formatStacked } from './format.ts'
import { useSim } from './SimContext.ts'
import type { WireEdge as WireEdgeType } from './toFlow.ts'
import { ValueText } from './ValueText.tsx'
import { midpoint, pathD } from './routing/geometry.ts'
import { useRoutes } from './routing/useWireRoutes.ts'
import { activeInputs } from './prototype/activeWires.ts'
import { ControlBreak } from './prototype/ControlBreak.tsx'

/**
 * A wire, drawn along its libavoid route (see routing/), jumping wires from other
 * outputs where it crosses them horizontally; or as a plain step edge until routing
 * is ready or if the wire couldn't be routed.
 * - Data wires: white when used this cycle, faint gray otherwise; value shown on hover;
 *   clicking pins the tooltip, and a pinned tooltip has the hex → bin → dec toggle
 *   (on wires wider than 1 bit).
 * - Control wires: drawn broken, as two amber stubs (prototype/ControlBreak.tsx).
 * - Hovering a port chip lights up its wires (thicker and brighter).
 * - Selecting a node makes its input and output wires glow green.
 */
export function WireEdge(props: EdgeProps<WireEdgeType>) {
    const { id, source, target, data, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition } = props
    const { sim, circuit, version, pinned, hovered, hoveredPort, changed, formatOf, cycleFormat } = useSim()
    const { routes, hops } = useRoutes()
    // Wires into or out of a selected node glow green.
    const selected = useStore(s => !!(s.nodeLookup.get(source)?.selected || s.nodeLookup.get(target)?.selected))
    const route = routes.get(id)
    const [path, labelX, labelY] = route
        ? [pathD(route, hops.get(id)), midpoint(route).x, midpoint(route).y]
        : getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 0 })
    if (!data) return null

    const { from, width, control } = data
    const value = sim.get(from)
    const format = formatOf(from, width)
    const text = formatStacked(value, width, format)
    const isPinned = pinned === id
    const hot = isPinned || hovered === id
    // Lit by hovering a port chip: the output driving this wire, or the input it feeds
    // (the edge id is the destination port). Only the stroke changes, no value label.
    const lit = hoveredPort !== null && (hoveredPort === from || hoveredPort === id)
    // Control wires are drawn broken: two stubs, and the driven port's chip names the
    // signal (prototype/ControlBreak.tsx). Lit while either end is hovered or selected,
    // amber while the signal is used and nonzero.
    if (control) return (
        <ControlBreak id={id}
            source={{ x: sourceX, y: sourceY }} sourcePosition={sourcePosition}
            target={{ x: targetX, y: targetY }} targetPosition={targetPosition}
            lit={lit || selected} active={activeInputs(circuit, sim, version).has(id) && value !== 0} />
    )
    const at = { transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }

    // A data wire is active (white) when the input it feeds, the edge id, is used this
    // cycle (prototype/activeWires.ts), and faint gray otherwise. Hovering, a pin or a
    // selected node wins.
    const stroke = hot || lit ? 'var(--wire-hot)'
        : activeInputs(circuit, sim, version).has(id) ? 'var(--wire-active)' : 'var(--wire-faint)'

    return (
        <>
            <BaseEdge id={id} path={path} interactionWidth={14}
                style={selected
                    ? { stroke: 'var(--lime)', strokeWidth: 2, filter: 'drop-shadow(0 0 2px var(--select-glow))' }
                    : { stroke, strokeWidth: lit ? 2.5 : hot ? 2 : 1.5 }} />
            {hot && (
                <EdgeLabelRenderer>
                    <div style={at} className={`wire-label${isPinned ? ' wire-label-pinned' : ''}`}>
                        <span className={`wire-label-value${changed.has(from) ? ' changed' : ''}`}><ValueText value={text} /></span>
                        {isPinned && width > 1 && (
                            <button className="format-toggle nodrag nopan" title="Change format (hex → bin → dec)"
                                onClick={e => { e.stopPropagation(); cycleFormat(from, width) }}>
                                {format}
                            </button>
                        )}
                    </div>
                </EdgeLabelRenderer>
            )}
        </>
    )
}
