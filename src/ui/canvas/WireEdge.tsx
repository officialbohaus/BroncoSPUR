import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, useReactFlow, useStore, type EdgeProps } from '@xyflow/react'
import { useRef } from 'react'
import { formatStacked, NO_VALUE } from '../shared/format.ts'
import { useCanvasHover, useCycle, useFormats } from '../workbench/SessionContext.ts'
import type { WireEdge as WireEdgeType } from './toFlow.ts'
import { ValueText } from '../shared/ValueText.tsx'
import { midpoint, pathD } from './routing/geometry.ts'
import { useRoutes } from './routing/useWireRoutes.ts'
import { activeInputs } from '#src/session/activity.ts'
import { ControlBreak } from './ControlBreak.tsx'
import { hue, stripes, useFieldLink, withSelected } from '../tracing/fieldLink.ts'
import { moveBend, nearPort, removeBend, snap, useBends } from './bends.ts'
import { useMode } from '../workbench/mode.ts'
import type { Pt } from './routing/geometry.ts'
import { cx } from '../shared/cx.ts'

/**
 * A wire, drawn along its libavoid route (see routing/), jumping wires from other
 * outputs where it crosses them horizontally; or as a plain step edge until routing
 * is ready or if the wire couldn't be routed.
 * - Data wires: white when used this cycle, faint gray otherwise; value shown on hover;
 *   clicking pins the tooltip, and a pinned tooltip has the hex → bin → dec toggle
 *   (on wires wider than 1 bit).
 * - Control wires: drawn broken, as two amber stubs (ControlBreak.tsx).
 * - Hovering a port chip lights up its wires (thicker and brighter).
 * - Selecting a node makes its input and output wires glow green.
 * - A wire on a shown field trace (fieldLink.ts) is drawn in its field's hue, or in
 *   alternating stripes where traces combine; on a pinned trace it also shows its value.
 *   A traced wire of the selected node adds a lime stripe to the combination.
 *   Precedence: hover or pin > trace (with selection) > selected > active.
 * - In Edit mode, the pinned data wire shows its bend points as handles (BendHandles).
 */
export function WireEdge(props: EdgeProps<WireEdgeType>) {
    const { id, source, target, data, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition } = props
    const { cycle, changed } = useCycle()
    const { pinned, hovered, hoveredPort } = useCanvasHover()
    const { formatOf, cycleFormat } = useFormats()
    const { routes, hops } = useRoutes()
    const editing = useMode() === 'edit'
    const link = useFieldLink()
    // Wires into or out of a selected node glow green.
    const selected = useStore(s => !!(s.nodeLookup.get(source)?.selected || s.nodeLookup.get(target)?.selected))
    const route = routes.get(id)
    const [path, labelX, labelY] = route
        ? [pathD(route, hops.get(id)), midpoint(route).x, midpoint(route).y]
        : getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 0 })
    if (!data) return null

    const { from, width, control } = data
    // No value and nothing active when the circuit can't run.
    const value = cycle?.get(from)
    const active = cycle !== null && activeInputs(cycle).has(id)
    const format = formatOf(from, width)
    const text = value === undefined ? { lines: [NO_VALUE], size: 'normal' as const } : formatStacked(value, width, format)
    const isPinned = pinned === id
    const hot = isPinned || hovered === id
    // Lit by hovering a port chip: the output driving this wire, or the input it feeds
    // (the edge id is the destination port). Only the stroke changes, no value label.
    const lit = hoveredPort !== null && (hoveredPort === from || hoveredPort === id)
    const keys = link.shown?.wires.get(id) ?? []
    const traced = keys.length > 0
    const { base, overlays } = stripes(traced && selected ? withSelected(keys) : keys)
    // Control wires are drawn broken: two stubs, and the driven port's chip names the
    // signal (ControlBreak.tsx). Lit while either end is hovered or selected,
    // amber while the signal is used and nonzero.
    if (control) return (
        <ControlBreak id={id}
            source={{ x: sourceX, y: sourceY }} sourcePosition={sourcePosition}
            target={{ x: targetX, y: targetY }} targetPosition={targetPosition}
            lit={lit || selected} traceColor={traced ? hue(keys[0]) : undefined} active={active && value !== 0} />
    )
    const at = { transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }

    // A data wire is active (white) when the input it feeds, the edge id, is used this
    // cycle (src/session/activity.ts), and faint gray otherwise. Hovering, a pin or a
    // selected node wins.
    const stroke = hot || lit ? 'var(--wire-hot)'
        : active ? 'var(--wire-active)' : 'var(--wire-faint)'
    // A pinned field trace labels its wires with their values (no format toggle there).
    const label = hot || (traced && link.labelled(keys))

    return (
        <>
            <BaseEdge id={id} path={path} interactionWidth={14}
                style={hot || lit ? { stroke, strokeWidth: lit ? 2.5 : 2 }
                    : traced ? { stroke: base ?? stroke, strokeWidth: 2, filter: `drop-shadow(0 0 2px color-mix(in srgb, ${hue(keys[0])} 50%, transparent))` }
                    : selected ? { stroke: 'var(--lime)', strokeWidth: 2, filter: 'drop-shadow(0 0 2px var(--select-glow))' }
                    : { stroke, strokeWidth: 1.5 }} />
            {traced && !hot && !lit && overlays.map(s => (
                <path key={s.key} d={path} fill="none" stroke={s.color} strokeWidth={2}
                    strokeDasharray={s.dash} strokeDashoffset={s.offset} pointerEvents="none" />
            ))}
            {editing && isPinned && <BendHandles id={id} route={route} />}
            {label && (
                <EdgeLabelRenderer>
                    <div style={{ ...at, ...(!hot && { borderColor: hue(keys[0]) }) }} className={cx('wire-label', isPinned && 'wire-label-pinned')}>
                        <span className={cx('wire-label-value', changed.has(from) && 'changed')}><ValueText value={text} /></span>
                        {isPinned && width > 1 && value !== undefined && (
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

/**
 * The bend points of wire `id`, as handles: drag one to move it (snapped to the grid;
 * the wire reroutes as it moves; it stops short of a port), double-click one to remove
 * it. Edit mode only.
 * @param route the wire's route, if it has one, for finding its ports
 */
function BendHandles({ id, route }: { id: string; route: Pt[] | undefined }) {
    const { bends, change } = useBends()
    const { screenToFlowPosition } = useReactFlow()
    // Handles stay the same size on screen at any zoom, so they can be grabbed zoomed out.
    const zoom = useStore(s => s.transform[2])
    const points = bends[id] ?? []
    // The point being dragged, if any.
    const dragging = useRef<number | null>(null)
    const at = (e: React.PointerEvent): Pt => snap(screenToFlowPosition({ x: e.clientX, y: e.clientY }))
    // Saves point `i` where it is. A cancelled drag (the browser takes over a touch) does this
    // too, or the canvas would go on showing a place that was never saved.
    const letGo = (e: React.PointerEvent, i: number) => {
        if (dragging.current !== i) return
        dragging.current = null
        // Checked first, because releasing throws when a cancel has already ended the pointer.
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
        change(id, points, true)
    }

    return (
        <EdgeLabelRenderer>
            {points.map((p, i) => (
                <div key={i} className="bend-handle nodrag nopan"
                    title="Bend point: drag to move, double-click to remove"
                    style={{ transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${1 / zoom})` }}
                    onPointerDown={e => {
                        if (e.button !== 0) return
                        e.stopPropagation()
                        e.currentTarget.setPointerCapture(e.pointerId)
                        dragging.current = i
                    }}
                    onPointerMove={e => {
                        if (dragging.current !== i) return
                        const q = at(e)
                        if ((q.x !== p.x || q.y !== p.y) && !nearPort(route ?? [], q)) change(id, moveBend(points, i, q), false)
                    }}
                    onPointerUp={e => letGo(e, i)}
                    onPointerCancel={e => letGo(e, i)}
                    onClick={e => e.stopPropagation()}
                    onDoubleClick={e => { e.stopPropagation(); change(id, removeBend(points, i), true) }} />
            ))}
        </EdgeLabelRenderer>
    )
}
