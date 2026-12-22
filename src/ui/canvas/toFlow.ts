import type { Edge, Node } from '@xyflow/react'
import { describe } from '#src/sim/library.ts'
import type { ReadonlyCircuit } from '#src/sim/cycle.ts'
import type { Layout, Port } from '#src/sim/types.ts'
import { isControlSource, visualFor, type Visual } from './registry.ts'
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

/** What each React Flow edge carries, besides its endpoints. */
export type WireData = {
    /** The driving output port, e.g. "alu.out": what `cycle.get()` reads for this wire. */
    from: string
    /** Bit width of the driving port. */
    width: number
    /** Driven by a Control/AluControl output: drawn thin and amber with an always-on label. */
    control: boolean
    /** The driving port's name, used as the control label (`ALUSrc = 1`). */
    signal: string
}

/** A node on the canvas, rendered by ComponentNode.tsx. */
export type ComponentNode = Node<ComponentData, 'component'>
/** A wire on the canvas, rendered by WireEdge.tsx. Its id is the input port it feeds. */
export type WireEdge = Edge<WireData, 'wire'>

/** "alu.out" → ["alu", "out"]. */
const split = (ref: string) => {
    const dot = ref.indexOf('.')
    return [ref.slice(0, dot), ref.slice(dot + 1)] as const
}

/**
 * A React Flow node for each component. Positions come from `layout.nodes`; a component
 * without one is placed by `placeUnpositioned` (defaultLayout.ts), so the layout may be
 * empty. Ports and widths come from the sim library via `describe()`.
 */
export function toNodes(circuit: ReadonlyCircuit, layout: Layout): ComponentNode[] {
    const positions = positionsOf(circuit, layout)
    return circuit.components.map(({ id, type, params }) => {
        const { inputs, outputs } = describe(type, params)
        return {
            id,
            type: 'component',
            position: positions[id],
            data: { id, type, params, visual: visualFor(type), inputs, outputs },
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
 * makes no new ones. Handle ids are port names. Edge ids are the wire's `to` port, which is
 * unique because an input has exactly one driver.
 */
export function toEdges(circuit: ReadonlyCircuit): WireEdge[] {
    const typeOf = new Map(circuit.components.map(c => [c.id, c.type]))
    const widths = new Map<string, number>(circuit.components.flatMap(c =>
        describe(c.type, c.params).outputs.map(p => [`${c.id}.${p.name}`, p.width] as const)))

    return circuit.wires.map(w => {
        const [source, sourceHandle] = split(w.from)
        const [target, targetHandle] = split(w.to)
        const width = widths.get(w.from)
        if (width === undefined) throw new Error(`Wire from unknown output "${w.from}"`)
        const control = isControlSource(typeOf.get(source) ?? '')
        return {
            id: w.to,
            type: 'wire',
            source, sourceHandle, target, targetHandle,
            data: { from: w.from, width, control, signal: sourceHandle },
        }
    })
}
