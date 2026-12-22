import { Background, BackgroundVariant, Controls, Panel, ReactFlow, useNodesState, useReactFlow, useStore, ViewportPortal } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useMemo, useState, type MouseEvent } from 'react'
import { ComponentNode } from './ComponentNode.tsx'
import { layoutSource } from '../files/layoutSource.ts'
import { useCanvasHover, useHoverActions, useSession } from '../workbench/SessionContext.ts'
import { toFlow, type ComponentNode as ComponentNodeType } from './toFlow.ts'
import { WireEdge } from './WireEdge.tsx'
import { useFieldTraces } from '../tracing/fieldLink.ts'
import { useTheme } from '../shared/theme.ts'
import { RoutesContext, useWireRoutes, type WireRoutes } from './routing/useWireRoutes.ts'
import { Icon } from '../shared/Icon.tsx'
import { useMode } from '../workbench/mode.ts'
import { dotGrid, GRID } from './dotGrid.ts'
import type { CircuitFile, Layout } from '#src/sim/types.ts'
import type { Bends } from '../files/layout.ts'
import { BendsContext, insertBend, nearPort, snap, tidy, type BendEditor } from './bends.ts'
import type { WireEdge as WireEdgeType } from './toFlow.ts'
import { cx } from '../shared/cx.ts'

const nodeTypes = { component: ComponentNode }
const edgeTypes = { wire: WireEdge }

/**
 * The datapath canvas. Wires are routed around nodes by libavoid (see routing/).
 * In Simulate mode the circuit is locked: nothing moves. In Edit mode the canvas shows a
 * dot grid and the edit toolbar, and nodes can be dragged to rearrange the layout (snapped
 * to the grid). Data wires take hand-placed bend points (bends.ts): double-click a wire to
 * add one; the clicked (pinned) wire shows its points, to drag (snapped to the grid) or
 * double-click away. Nothing can be connected or deleted yet. Clicking a node selects it (for the
 * Inspector); clicking a wire pins its value; clicking empty canvas clears both, and
 * unpins every field trace.
 * @param home the circuit whose layout Reset layout goes back to
 * @param onLayout gets the whole layout after a node is dragged or a bend point is added,
 * moved or removed, for the autosave
 * @param onReset is told when Reset layout puts the canvas back to `home`
 */
export function Canvas({ onSelect, home, onLayout, onReset }: {
    onSelect(id: string | null): void
    home: CircuitFile
    onLayout(layout: Layout): void
    onReset(): void
}) {
    const { circuit } = useSession()
    const { setPinned, setHovered, setHoveredNode, clearPins } = useHoverActions()
    const shown = useFieldTraces()
    const flow = useMemo(() => toFlow(circuit), [circuit])
    const [nodes, setNodes, onNodesChange] = useNodesState(flow.nodes)
    // Edges draw in array order, so the selected node's wires go last: where wires share
    // a path, the highlighted one is on top instead of under the others.
    // A shown field trace goes above those, since it wins over the selection.
    const selectedKey = nodes.filter(n => n.selected).map(n => n.id).join(',')
    const tracedKey = shown ? [...shown.wires.keys()].sort().join(',') : ''
    const edges = useMemo(() => selectedLast(flow.edges, selectedKey, tracedKey), [flow, selectedKey, tracedKey])
    // Control wires are drawn broken, not routed, so data wires get the room (ControlBreak.tsx).
    const routed = useMemo(() => flow.edges.filter(e => !e.data?.control), [flow])
    // Bend points as edited here; saved through onLayout once an edit is done.
    const [bends, setBends] = useState<Bends>(() => circuit.layout.wires ?? {})
    const routing = useWireRoutes(routed, bends)
    const theme = useTheme()
    const editing = useMode() === 'edit'
    const { screenToFlowPosition } = useReactFlow()

    const bendEditor = useMemo<BendEditor>(() => ({
        bends,
        change(id, points, save) {
            const next = { ...bends, [id]: tidy(points) }
            if (!next[id].length) delete next[id]
            setBends(next)
            if (save) onLayout(layoutOf(nodes, next))
        },
    }), [bends, nodes, onLayout])

    // Double-clicking a data wire in Edit mode adds a bend point there, in order along it.
    const addBend = (e: MouseEvent, edge: WireEdgeType) => {
        if (!editing || edge.data?.control) return
        const p = snap(screenToFlowPosition({ x: e.clientX, y: e.clientY }))
        const points = bends[edge.id] ?? []
        const line = routing.routes.get(edge.id) ?? points
        if (nearPort(line, p)) return
        bendEditor.change(edge.id, insertBend(points, line, p), true)
        setPinned(edge.id)
    }

    const resetLayout = () => {
        setNodes(toFlow(home).nodes)
        setBends(home.layout.wires ?? {})
        onReset()
    }

    return (
        <RoutesContext value={routing}>
        <BendsContext value={bendEditor}>
        <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onNodeDragStop={(_, __, dragged) => onLayout(layoutOf(moved(nodes, dragged), bends))}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            colorMode={theme}
            fitView
            // In Edit mode a double-click adds a bend point instead of zooming in.
            zoomOnDoubleClick={!editing}
            fitViewOptions={{ padding: 0.15 }}
            minZoom={0.2}
            snapToGrid
            snapGrid={[GRID, GRID]}
            nodeDragThreshold={4}
            nodesDraggable={editing}
            // ← and → are Back and Step (App), so they never nudge a selected node.
            disableKeyboardA11y
            nodesConnectable={false}
            edgesFocusable={false}
            deleteKeyCode={null}
            selectionKeyCode={null}
            multiSelectionKeyCode={null}
            onSelectionChange={({ nodes }) => onSelect(nodes[0]?.id ?? null)}
            onEdgeClick={(_, edge) => setPinned(edge.id)}
            onEdgeDoubleClick={addBend}
            // In Edit mode the second press of a double-click starts no text selection (it adds a bend point).
            onMouseDownCapture={e => { if (editing && e.detail > 1) e.preventDefault() }}
            onEdgeMouseEnter={(_, edge) => setHovered(edge.id)}
            onEdgeMouseLeave={() => setHovered(null)}
            onNodeMouseEnter={(_, node) => setHoveredNode(node.id)}
            onNodeMouseLeave={() => setHoveredNode(null)}
            onPaneClick={() => { setPinned(null); clearPins() }}
            proOptions={{ hideAttribution: true }}
        >
            {editing && <EditGrid />}
            <Controls showInteractive={false} position="bottom-right" />
            {editing && <EditToolbar bends={bends} onReset={resetLayout} />}
            <JunctionDots dots={routing.dots} />
        </ReactFlow>
        </BendsContext>
        </RoutesContext>
    )
}

/** The canvas's layout: every node's top-left position, and the bend points. */
const layoutOf = (nodes: { id: string; position: { x: number; y: number } }[], bends: Bends): Layout => ({
    nodes: Object.fromEntries(nodes.map(n => [n.id, { id: n.id, x: n.position.x, y: n.position.y }])),
    wires: bends,
})

/** `nodes` with the `dragged` ones at their new positions. */
const moved = <N extends { id: string }>(nodes: N[], dragged: N[]): N[] =>
    nodes.map(n => dragged.find(d => d.id === n.id) ?? n)

/**
 * The edges, unselectable, with those touching a selected node (ids in `selectedKey`)
 * after the rest, and those on the field trace (edge ids in `tracedKey`) last of all.
 */
function selectedLast<E extends { id: string; source: string; target: string }>(edges: E[], selectedKey: string, tracedKey: string) {
    const selected = new Set(selectedKey.split(','))
    const traced = new Set(tracedKey.split(','))
    const rank = (e: E) => traced.has(e.id) ? 2 : selected.has(e.source) || selected.has(e.target) ? 1 : 0
    return [0, 1, 2].flatMap(r => edges.filter(e => rank(e) === r)).map(e => ({ ...e, selectable: false }))
}

/** Edit mode's dot grid, sized for the current zoom so it reads at any zoom (dotGrid.ts). */
function EditGrid() {
    const zoom = useStore(s => s.transform[2])
    const { gap, size } = dotGrid(zoom)
    return <Background variant={BackgroundVariant.Dots} gap={gap} size={size} color="var(--grid-dot)" />
}

/** Dots where fan-out wires from one output split apart, as on a schematic. */
function JunctionDots({ dots }: { dots: WireRoutes['dots'] }) {
    const { hoveredPort } = useCanvasHover()
    return (
        <ViewportPortal>
            {dots.map(d => (
                <span key={`${d.x},${d.y}`}
                    className={cx('junction', d.control && 'junction-control', hoveredPort === d.source && 'junction-lit')}
                    style={{ transform: `translate(${d.x}px, ${d.y}px) translate(-50%, -50%)` }} />
            ))}
        </ViewportPortal>
    )
}

/**
 * Edit mode's toolbar, over the canvas:
 * - Library and Wire: the component library and the wire tool. Placeholders until the
 *   editor lands (#4, #5).
 * - Undo and Redo (⌘Z / ⇧⌘Z): disabled until the change log lands (#25).
 * - Copy layout: puts the current arrangement, positions and bend points, on the
 *   clipboard as a template's `layout` block, ready to paste into src/templates/. Reset
 *   layout: back to the template's positions and bend points (an imported circuit's: as
 *   imported), and a template stops keeping a saved layout. Dragged positions and bend
 *   points are autosaved with the circuit (autosave.ts) and go into Export's file.
 */
function EditToolbar({ bends, onReset }: { bends: Bends; onReset(): void }) {
    const { circuit } = useSession()
    const { getNodes } = useReactFlow<ComponentNodeType>()
    const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

    const copy = async () => {
        const positions = Object.fromEntries(getNodes().map(n => [n.id, n.position]))
        try {
            await navigator.clipboard.writeText(layoutSource(circuit, positions, bends))
            setStatus('copied')
        } catch {
            setStatus('failed')
        }
        setTimeout(() => setStatus('idle'), 1600)
    }

    return (
        <Panel position="top-left" className="layout-panel" aria-label="Edit tools">
            <button className="tool" disabled title="Component library (not built yet)">
                <Icon name="library" /><span>Library</span>
            </button>
            <button className="tool" disabled title="Wire tool (not built yet)">
                <Icon name="wire" /><span>Wire</span>
            </button>
            <span className="toolbar-divider" />
            <button className="tool" disabled title="Undo (⌘Z): nothing to undo yet" aria-label="Undo">
                <Icon name="undo" />
            </button>
            <button className="tool" disabled title="Redo (⇧⌘Z): nothing to redo yet" aria-label="Redo">
                <Icon name="redo" />
            </button>
            <span className="toolbar-divider" />
            <button className="tool" onClick={copy} title="Copy the current node positions and bend points as a template layout block">
                {status === 'copied' ? 'Copied' : status === 'failed' ? 'Copy failed' : 'Copy layout'}
            </button>
            <button className="tool" onClick={onReset} title="Move every node and bend point back to the template's layout">
                Reset layout
            </button>
        </Panel>
    )
}
