import { Background, BackgroundVariant, Controls, Panel, ReactFlow, useNodesState, useReactFlow, useStore, ViewportPortal } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useMemo, useState, type MouseEvent } from 'react'
import { ComponentNode } from './ComponentNode.tsx'
import { UnreadableNode } from './UnreadableNode.tsx'
import { layoutSource } from '../files/layoutSource.ts'
import { useCanvasHover, useCircuit, useHoverActions, useLayout, useSession } from '../workbench/SessionContext.ts'
import { positionsOf, toEdges, toNodes, type CanvasNode } from './toFlow.ts'
import { WireEdge } from './WireEdge.tsx'
import { useFieldTraces } from '../tracing/fieldLink.ts'
import { useTheme } from '../shared/theme.ts'
import { RoutesContext, useWireRoutes, type WireRoutes } from './routing/useWireRoutes.ts'
import { Icon } from '../shared/Icon.tsx'
import { useMode } from '../workbench/mode.ts'
import { dotGrid, GRID } from './dotGrid.ts'
import type { Layout } from '#src/sim/types.ts'
import { fileOf } from '#src/session/document.ts'
import { bend, move, setLayout } from '#src/session/edits.ts'
import { BendsContext, insertBend, nearPort, snap, tidy, type BendEditor } from './bends.ts'
import type { Pt } from './routing/geometry.ts'
import type { WireEdge as WireEdgeType } from './toFlow.ts'
import { cx } from '../shared/cx.ts'

const nodeTypes = { component: ComponentNode, unreadable: UnreadableNode }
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
 *
 * The canvas draws the Session's document. While something is being dragged its place is kept
 * here; letting go makes it one edit.
 * @param home the layout Reset layout goes back to
 */
export function Canvas({ onSelect, home }: { onSelect(id: string | null): void; home: Layout }) {
    const session = useSession()
    const circuit = useCircuit()
    const layout = useLayout()
    const { setPinned, setHovered, setHoveredNode, clearPins } = useHoverActions()
    const shown = useFieldTraces()
    const wires = useMemo(() => toEdges(circuit), [circuit])
    // React Flow's nodes also hold what it measured and what's selected, so a new layout
    // moves them instead of making them again ("state from previous renders").
    const [nodes, setNodes, onNodesChange] = useNodesState(useState(() => toNodes(circuit, layout))[0])
    const [seenLayout, setSeenLayout] = useState(layout)
    if (seenLayout !== layout) {
        setSeenLayout(layout)
        const at = positionsOf(circuit, layout)
        setNodes(ns => ns.map(n => n.position.x === at[n.id].x && n.position.y === at[n.id].y ? n : { ...n, position: at[n.id] }))
    }
    // Edges draw in array order, so the selected node's wires go last: where wires share
    // a path, the highlighted one is on top instead of under the others.
    // A shown field trace goes above those, since it wins over the selection.
    const selectedKey = nodes.filter(n => n.selected).map(n => n.id).join(',')
    const tracedKey = shown ? [...shown.wires.keys()].sort().join(',') : ''
    const edges = useMemo(() => selectedLast(wires, selectedKey, tracedKey), [wires, selectedKey, tracedKey])
    // Control wires are drawn broken, not routed, so data wires get the room (ControlBreak.tsx).
    const routed = useMemo(() => wires.filter(e => !e.data?.control), [wires])
    // The bend points of the wire being dragged, until letting go makes them an edit.
    const [dragged, setDragged] = useState<{ to: string; points: readonly Pt[] } | null>(null)
    const bends = useMemo(() => dragged ? { ...layout.wires, [dragged.to]: dragged.points } : layout.wires ?? {}, [layout, dragged])
    const routing = useWireRoutes(routed, bends)
    const theme = useTheme()
    const editing = useMode() === 'edit'
    const { screenToFlowPosition } = useReactFlow()

    const bendEditor = useMemo<BendEditor>(() => ({
        bends,
        change(id, points, save) {
            setDragged(save ? null : { to: id, points: tidy(points) })
            if (save) session.edit(bend(id, tidy(points)))
        },
    }), [bends, session])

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
        setDragged(null)
        session.edit(setLayout(home))
    }

    return (
        <RoutesContext value={routing}>
        <BendsContext value={bendEditor}>
        <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onNodeDragStop={(_, __, dropped) => session.edit(move(cornersOf(moved(nodes, dropped))))}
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
            {editing && <EditToolbar onReset={resetLayout} />}
            <JunctionDots dots={routing.dots} />
        </ReactFlow>
        </BendsContext>
        </RoutesContext>
    )
}

/**
 * Every node's top-left corner by id. A drop saves them all, not only the one dragged: where a
 * component with no place of its own goes depends on the rest (defaultLayout.ts), so it would jump.
 */
const cornersOf = (nodes: { id: string; position: { x: number; y: number } }[]) =>
    Object.fromEntries(nodes.map(n => [n.id, n.position]))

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
 * - Undo and Redo (⌘Z / ⇧⌘Z): disabled until undo lands (#25).
 * - Copy layout: puts the current arrangement, positions and bend points, on the
 *   clipboard as a template's `layout` block, ready to paste into src/templates/. Reset
 *   layout: back to the template's positions and bend points (an imported circuit's: as
 *   imported), and a template stops keeping a saved layout. Dragged positions and bend
 *   points are autosaved with the circuit (autosave.ts) and go into Export's file.
 */
function EditToolbar({ onReset }: { onReset(): void }) {
    const session = useSession()
    const { getNodes } = useReactFlow<CanvasNode>()
    const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

    const copy = async () => {
        try {
            // The nodes' own positions, since a component never dragged may have none in the document.
            await navigator.clipboard.writeText(layoutSource(fileOf(session.document), cornersOf(getNodes())))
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
