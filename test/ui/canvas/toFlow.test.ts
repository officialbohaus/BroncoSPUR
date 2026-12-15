import { describe, expect, test } from 'vitest'
import { stub } from '#src/templates/stub.ts'
import { toFlow } from '#src/ui/canvas/toFlow.ts'
import { isControlSource } from '#src/ui/canvas/registry.ts'

describe('toFlow', () => {
    test('one node per component, positioned from layout', () => {
        const { nodes } = toFlow(stub)
        expect(nodes.map(n => n.id).sort()).toEqual(stub.components.map(c => c.id).sort())
        const pc = nodes.find(n => n.id === 'pc')!
        expect(pc.position).toEqual({ x: stub.layout.nodes.pc.x, y: stub.layout.nodes.pc.y })
        expect(pc.data.visual.title).toBe('Register')
    })

    test('one edge per wire, keyed by the destination port, with port-name handles', () => {
        const { edges } = toFlow(stub)
        expect(edges).toHaveLength(stub.wires.length)
        const e = edges.find(e => e.id === 'alu.op')!
        expect(e).toMatchObject({ source: 'aluOp', sourceHandle: 'out', target: 'alu', targetHandle: 'op' })
        expect(e.data).toMatchObject({ from: 'aluOp.out', width: 4, control: false })
    })

    test("the stub's only control wire is the switch bank's sel", () => {
        const control = toFlow(stub).edges.filter(e => e.data!.control)
        expect(control.map(e => [e.data!.from, e.id])).toEqual([['control.sel', 'mux.sel']])
        expect(control[0].data!.signal).toBe('sel')
    })

    test('only Control, AluControl and SwitchBank outputs count as control sources', () => {
        expect(isControlSource('Control')).toBe(true)
        expect(isControlSource('AluControl')).toBe(true)
        expect(isControlSource('SwitchBank')).toBe(true)
        expect(isControlSource('Constant')).toBe(false)
        expect(isControlSource('Mux2')).toBe(false)
    })

    test('places components with no layout entry instead of throwing', () => {
        const { nodes } = toFlow({ ...stub, layout: { nodes: {} } })
        expect(nodes.map(n => n.id)).toEqual(stub.components.map(c => c.id))
        expect(nodes[0].position).toEqual({ x: 0, y: 0 })
    })
})
