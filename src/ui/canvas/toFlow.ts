import type { Edge, Node } from '@xyflow/react'
import { tryDescribe } from '#src/sim/checkCircuit.ts'
import type { ReadonlyCircuit } from '#src/sim/cycle.ts'
import type { Layout, Port } from '#src/sim/types.ts'
import { controlPorts } from '#src/session/program.ts'
import { visualFor, type Visual } from './registry.ts'
import { placeUnpositioned } from './defaultLayout.ts'

/** What each React Flow node carries: the component, how it's drawn, and its ports. */
type ComponentData = {
    /** The component id (also the node id). */
    id: string
    /** The library type name, e.g. "Mux2". */
    type: string
    params?: Record<string, any>
    /** Its visual registry entry. */
    visual: Visual
    /** Its ports and widths, from `describe(type, params)`. */
    inputs: Port[]
    outputs: Port[]
}

/** What the node of a component that can't be read carries (UnreadableNode.tsx). */
type UnreadableData = {
    /** The component id (also the node id). */
    id: string
    /** The type name in the file, which may not exist. */
    type: string
    /** The ports its wires run into and start from, by name: the only ones known. */
    inputs: string[]
    outputs: string[]
}

/** What each React Flow edge carries, besides its endpoints. */
export type WireData = {
    /** The driving output port, e.g. "alu.out": what `cycle.get()` reads for this wire. */
    from: string
    /** Bit width of the driving port, or 0 when its component can't be read. */
    width: number
    /** Driven by a control signal: drawn thin and amber with an always-on label. */
    control: boolean
    /** The driving port's name, used as the control label (`ALUSrc = 1`). */
    signal: string
}

/** A node on the canvas, rendered by ComponentNode.tsx. */
export type ComponentNode = Node<ComponentData, 'component'>
/** A component that can't be read, rendered by UnreadableNode.tsx. */
export type UnreadableNode = Node<UnreadableData, 'unreadable'>
/** Any node on the canvas. */
export type CanvasNode = ComponentNode | UnreadableNode
/** A wire on the canvas, rendered by WireEdge.tsx. Its id is the input port it feeds (see `toEdges`). */
export type WireEdge = Edge<WireData, 'wire'>

/** "alu.out" → ["alu", "out"]. */
const split = (ref: string) => {
    const dot = ref.indexOf('.')
    return [ref.slice(0, dot), ref.slice(dot + 1)] as const
}

/**
 * A React Flow node for each component. Positions come from `layout.nodes`; a component
 * without one is placed by `placeUnpositioned` (defaultLayout.ts), so the layout may be
 * empty. Ports and widths come from the sim library. A component that can't be read gets an
 * `unreadable` node instead.
 */
export function toNodes(circuit: ReadonlyCircuit, layout: Layout): CanvasNode[] {
    const positions = positionsOf(circuit, layout)
    return circuit.components.map((component): CanvasNode => {
        const { id, type, params } = component
        const ports = tryDescribe(component)
        if (!ports) {
            const named = (refs: string[]) => [...new Set(refs.map(split).filter(([owner]) => owner === id).map(([, port]) => port))]
            return {
                id, type: 'unreadable', position: positions[id],
                data: { id, type, inputs: named(circuit.wires.map(w => w.to)), outputs: named(circuit.wires.map(w => w.from)) },
            }
        }
        return {
            id,
            type: 'component',
            position: positions[id],
            // Only the ports are copied: control outputs are read from the circuit (`controlPorts`).
            data: { id, type, params, visual: visualFor(type), inputs: ports.inputs, outputs: ports.outputs },
        }
    })
}

/** Every component's top-left corner by id: its place in `layout`, or a default one. */
export function positionsOf(circuit: ReadonlyCircuit, layout: Layout): Record<string, { x: number; y: number }> {
    const placed = placeUnpositioned(circuit, layout)
    return Object.fromEntries(circuit.components.map(({ id }) => {
        const { x, y } = layout.nodes[id] ?? placed[id]
        return [id, { x, y }]
    }))
}

/**
 * A React Flow edge for each wire. They don't depend on the layout, so moving a component
 * makes no new ones. Handle ids are port names. An edge's id is the wire's `to` port, since an
 * input has one driver; when a faulty circuit has more, the later ones get `#2`, `#3`….
 *
 * A wire with an end that isn't there, or that doesn't run from an output to an input, can't be
 * drawn, so it's left out: the list of problems has every one of these. An end on a component
 * that can't be read counts as there, so the wire is drawn if its other end is right.
 */
export function toEdges(circuit: ReadonlyCircuit): WireEdge[] {
    const portsOf = new Map(circuit.components.map(c => [c.id, tryDescribe(c)]))
    /** A port's width: 0 on a component that can't be read, undefined when there's no such port. */
    const widthOf = (id: string, side: 'inputs' | 'outputs', port: string) => {
        const ports = portsOf.get(id)
        return ports === null ? 0 : ports?.[side].find(p => p.name === port)?.width
    }
    const into = new Map<string, number>()

    return circuit.wires.flatMap((w): WireEdge[] => {
        const [source, sourceHandle] = split(w.from)
        const [target, targetHandle] = split(w.to)
        const width = widthOf(source, 'outputs', sourceHandle)
        if (width === undefined || widthOf(target, 'inputs', targetHandle) === undefined) return []
        const nth = (into.get(w.to) ?? 0) + 1
        into.set(w.to, nth)
        const control = controlPorts(circuit).has(w.from)
        return [{
            id: nth === 1 ? w.to : `${w.to}#${nth}`,
            type: 'wire',
            source, sourceHandle, target, targetHandle,
            data: { from: w.from, width, control, signal: sourceHandle },
        }]
    })
}
