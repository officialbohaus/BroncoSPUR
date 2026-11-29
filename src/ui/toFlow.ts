import type { Edge, Node } from '@xyflow/react'
import { describe } from '#src/sim/library.ts'
import type { CircuitFile, Port } from '#src/sim/types.ts'
import { isControlSource, visualFor, type Visual } from './registry.ts'

export type ComponentData = {
    id: string
    type: string
    params?: Record<string, any>
    visual: Visual
    inputs: Port[]
    outputs: Port[]
}

export type WireData = {
    /** The driving output port, e.g. "alu.out": what `sim.get()` reads for this wire. */
    from: string
    width: number
    /** Driven by a Control/AluControl output: drawn thin and amber with an always-on label. */
    control: boolean
    /** The driving port's name, used as the control label (`ALUSrc = 1`). */
    signal: string
}

export type ComponentNode = Node<ComponentData, 'component'>
export type WireEdge = Edge<WireData, 'wire'>

const split = (ref: string) => {
    const dot = ref.indexOf('.')
    return [ref.slice(0, dot), ref.slice(dot + 1)] as const
}

/**
 * Converts a circuit file into React Flow nodes and edges. Positions come only from
 * `layout.nodes`; ports and widths come from the sim library via `describe()`.
 * Handle ids are port names. Edge ids are the wire's `to` port, which is unique
 * because an input has exactly one driver.
 */
export function toFlow(circuit: CircuitFile): { nodes: ComponentNode[]; edges: WireEdge[] } {
    const byId = new Map(circuit.components.map(c => [c.id, c]))

    const nodes: ComponentNode[] = circuit.components.map(c => {
        const pos = circuit.layout.nodes[c.id]
        if (!pos) throw new Error(`Component "${c.id}" has no layout entry`)
        const { inputs, outputs } = describe(c.type, c.params)
        return {
            id: c.id,
            type: 'component',
            position: { x: pos.x, y: pos.y },
            data: { id: c.id, type: c.type, params: c.params, visual: visualFor(c.type), inputs, outputs },
        }
    })

    const widths = new Map<string, number>(nodes.flatMap(n => n.data.outputs.map(p => [`${n.id}.${p.name}`, p.width] as const)))

    const edges: WireEdge[] = circuit.wires.map(w => {
        const [source, sourceHandle] = split(w.from)
        const [target, targetHandle] = split(w.to)
        const width = widths.get(w.from)
        if (width === undefined) throw new Error(`Wire from unknown output "${w.from}"`)
        const control = isControlSource(byId.get(source)?.type ?? '')
        return {
            id: w.to,
            type: 'wire',
            source, sourceHandle, target, targetHandle,
            data: { from: w.from, width, control, signal: sourceHandle },
        }
    })

    return { nodes, edges }
}
