import { Background, BackgroundVariant, Controls, Panel, ReactFlow, useNodesState, useReactFlow, ViewportPortal } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useMemo, useState } from 'react'
import { ComponentNode } from './ComponentNode.tsx'
import { layoutSource } from './layoutSource.ts'
import { useSim } from './SimContext.ts'
import { toFlow, type ComponentNode as ComponentNodeType } from './toFlow.ts'
import { WireEdge } from './WireEdge.tsx'
import { useFieldLink } from './fieldLink.ts'
import { useTheme } from './theme.ts'
import { RoutesContext, useWireRoutes, type WireRoutes } from './routing/useWireRoutes.ts'

const nodeTypes = { component: ComponentNode }
const edgeTypes = { wire: WireEdge }
const GRID = 16   // matches the background dots

/**
 * The datapath canvas. Wires are routed around nodes by libavoid (see routing/). Nodes can be dragged to rearrange the layout (snapped to the
 * grid), but nothing can be connected or deleted. Clicking a node selects it (for the
 * Inspector); clicking a wire pins its value; clicking empty canvas clears both, and
 * unpins every field trace.
 */
export function Canvas({ onSelect }: { onSelect(id: string | null): void }) {
    const { circuit, setPinned, setHovered, setHoveredNode, clearPins } = useSim()
    const shown = useFieldLink().shown
    const flow = useMemo(() => toFlow(circuit), [circuit])
    const [nodes, setNodes, onNodesChange] = useNodesState(flow.nodes)
    // Edges draw in array order, so the selected node's wires go last: where wires share
    // a path, the highlighted one is on top instead of under the others.
    // A shown field trace goes above those, since it wins over the selection.
    const selectedKey = nodes.filter(n => n.selected).map(n => n.id).join(',')
    const tracedKey = shown ? [...shown.wires.keys()].sort().join(',') : ''
    const edges = useMemo(() => selectedLast(flow.edges, selectedKey, tracedKey), [flow, selectedKey, tracedKey])
    // Control wires are drawn broken, not routed, so data wires get the room (prototype/ControlBreak.tsx).
    const routed = useMemo(() => flow.edges.filter(e => !e.data?.control), [flow])
    const routing = useWireRoutes(routed)
    const theme = useTheme()

    return (
        <RoutesContext value={routing}>
        <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            colorMode={theme}
            fitView
            fitViewOptions={{ padding: 0.15 }}
            minZoom={0.2}
            snapToGrid
            snapGrid={[GRID, GRID]}
            nodeDragThreshold={4}
            nodesConnectable={false}
            edgesFocusable={false}
            deleteKeyCode={null}
            selectionKeyCode={null}
            multiSelectionKeyCode={null}
            onSelectionChange={({ nodes }) => onSelect(nodes[0]?.id ?? null)}
            onEdgeClick={(_, edge) => setPinned(edge.id)}
            onEdgeMouseEnter={(_, edge) => setHovered(edge.id)}
            onEdgeMouseLeave={() => setHovered(null)}
            onNodeMouseEnter={(_, node) => setHoveredNode(node.id)}
            onNodeMouseLeave={() => setHoveredNode(null)}
            onPaneClick={() => { setPinned(null); clearPins() }}
            proOptions={{ hideAttribution: true }}
        >
            <Background variant={BackgroundVariant.Dots} gap={GRID} size={1} color="var(--grid-dot)" />
            <Controls showInteractive={false} position="bottom-right" />
            <LayoutPanel onReset={() => setNodes(flow.nodes)} />
            <JunctionDots dots={routing.dots} />
        </ReactFlow>
        </RoutesContext>
    )
}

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

/** Dots where fan-out wires from one output split apart, as on a schematic. */
function JunctionDots({ dots }: { dots: WireRoutes['dots'] }) {
    const { hoveredPort } = useSim()
    return (
        <ViewportPortal>
            {dots.map(d => (
                <span key={`${d.x},${d.y}`}
                    className={`junction${d.control ? ' junction-control' : ''}${hoveredPort === d.source ? ' junction-lit' : ''}`}
                    style={{ transform: `translate(${d.x}px, ${d.y}px) translate(-50%, -50%)` }} />
            ))}
        </ViewportPortal>
    )
}

/**
 * Copy layout: puts the current arrangement on the clipboard as a template's `layout`
 * block, ready to paste into src/templates/. Reset layout: back to the template's positions.
 * Dragged positions aren't saved anywhere else; a reload restores the template's.
 */
function LayoutPanel({ onReset }: { onReset(): void }) {
    const { circuit } = useSim()
    const { getNodes } = useReactFlow<ComponentNodeType>()
    const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

    const copy = async () => {
        const positions = Object.fromEntries(getNodes().map(n => [n.id, n.position]))
        try {
            await navigator.clipboard.writeText(layoutSource(circuit, positions))
            setStatus('copied')
        } catch {
            setStatus('failed')
        }
        setTimeout(() => setStatus('idle'), 1600)
    }

    return (
        <Panel position="top-left" className="layout-panel">
            <button className="tool" onClick={copy} title="Copy the current node positions as a template layout block">
                {status === 'copied' ? 'Copied' : status === 'failed' ? 'Copy failed' : 'Copy layout'}
            </button>
            <button className="tool" onClick={onReset} title="Move every node back to the template's position">
                Reset layout
            </button>
        </Panel>
    )
}
