import { describe, expect, test } from 'vitest'
import { mips } from '#src/templates/mips.ts'
import { stub } from '#src/templates/stub.ts'
import { checkCircuit } from '#src/sim/checkCircuit.ts'
import { component } from '#src/sim/component.ts'
import { library } from '#src/sim/library.ts'
import type { Circuit } from '#src/sim/types.ts'
import { toEdges, toNodes } from '#src/ui/canvas/toFlow.ts'

describe('toFlow', () => {
    test('one node per component, positioned from layout', () => {
        const nodes = toNodes(stub, stub.layout)
        expect(nodes.map(n => n.id).sort()).toEqual(stub.components.map(c => c.id).sort())
        const pc = nodes.find(n => n.id === 'pc')!
        expect(pc.position).toEqual({ x: stub.layout.nodes.pc.x, y: stub.layout.nodes.pc.y })
        expect(pc).toMatchObject({ data: { visual: { title: 'Register' } } })
    })

    test('one edge per wire, keyed by the destination port, with port-name handles', () => {
        const edges = toEdges(stub)
        expect(edges).toHaveLength(stub.wires.length)
        const e = edges.find(e => e.id === 'alu.op')!
        expect(e).toMatchObject({ source: 'aluOp', sourceHandle: 'out', target: 'alu', targetHandle: 'op' })
        expect(e.data).toMatchObject({ from: 'aluOp.out', width: 4, control: false })
    })

    test("the stub's only control wire is the switch bank's sel", () => {
        const control = toEdges(stub).filter(e => e.data!.control)
        expect(control.map(e => [e.data!.from, e.id])).toEqual([['control.sel', 'mux.sel']])
        expect(control[0].data!.signal).toBe('sel')
    })

    test('a component with control and data outputs: only the control ones make control wires', () => {
        // No built-in type mixes the two yet, so one is added for this test.
        library.Mixed = component({
            summary: 'One of each.', params: {},
            build: () => ({
                inputs: [], outputs: [{ name: 'data', width: 1 }, { name: 'enable', width: 1 }],
                combInputs: [], controlOutputs: ['enable'], evaluate: () => ({ data: 0, enable: 0 }),
            }),
        })
        try {
            const edges = toEdges({
                version: 1,
                components: [{ id: 'm', type: 'Mixed' }, { id: 'mux', type: 'Mux2', params: { width: 1 } }],
                wires: [{ from: 'm.data', to: 'mux.a' }, { from: 'm.enable', to: 'mux.sel' }],
            })
            expect(edges.map(e => [e.id, e.data!.control])).toEqual([['mux.a', false], ['mux.sel', true]])
        } finally {
            delete library.Mixed
        }
    })

    test('places components with no layout entry instead of throwing', () => {
        const nodes = toNodes(stub, { nodes: {} })
        expect(nodes.map(n => n.id)).toEqual(stub.components.map(c => c.id))
        expect(nodes[0].position).toEqual({ x: 0, y: 0 })
    })
})

describe('a circuit with errors', () => {
    /** `pc` and `add` are fine; `zz` has an unknown type and `cut` a misspelled param. */
    const broken: Circuit = {
        version: 1,
        components: [
            { id: 'pc', type: 'Register' }, { id: 'add', type: 'Adder' },
            { id: 'zz', type: 'Nope' }, { id: 'cut', type: 'Slice', params: { high: 3 } },
        ],
        wires: [
            { from: 'pc.q', to: 'add.a' },
            { from: 'zz.out', to: 'add.b' }, { from: 'pc.q', to: 'zz.in' }, { from: 'add.sum', to: 'zz.in' },
        ],
    }

    test('a component that can’t be read is an unreadable node, with the ports its wires name', () => {
        const nodes = toNodes(broken, { nodes: {} })
        expect(nodes.map(n => n.type)).toEqual(['component', 'component', 'unreadable', 'unreadable'])
        expect(nodes[2].data).toEqual({ id: 'zz', type: 'Nope', inputs: ['in'], outputs: ['out'] })
        expect(nodes[3].data).toEqual({ id: 'cut', type: 'Slice', inputs: [], outputs: [] })
    })

    test('its wires are drawn, and two into one input have ids of their own', () => {
        expect(toEdges(broken).map(e => e.id)).toEqual(['add.a', 'add.b', 'zz.in', 'zz.in#2'])
    })

    test('the wires from a Control with a misspelled param are still control wires', () => {
        const components = mips.components.map(c => c.id === 'control' ? { ...c, params: { tabel: {} } } : c)
        const controlWires = (circuit: Circuit) => toEdges(circuit).filter(e => e.data!.control).map(e => e.id)
        const misspelled = controlWires({ ...mips, components })
        expect(misspelled).toHaveLength(9)
        expect(misspelled).toEqual(controlWires(mips))
    })

    test('a wire with a missing end, or running backwards, is left out', () => {
        const wires = [
            { from: 'pc.nope', to: 'add.a' }, { from: 'pc.q', to: 'add.nope' }, { from: 'gone.q', to: 'add.a' },
            { from: 'pc', to: 'add.a' }, { from: 'add.a', to: 'pc.q' }, { from: 'pc.q', to: 'add.sum' },
        ]
        expect(toEdges({ ...broken, wires })).toEqual([])
    })

    test('every wire is drawn or in the list of problems, whatever its ends are', () => {
        const ends = ['pc.q', 'pc.d', 'pc.nope', 'zz.any', 'cut.in', 'gone.x', 'pc']
        for (const from of ends) for (const to of ends) {
            const circuit = { ...broken, wires: [{ from, to }] }
            const listed = checkCircuit(circuit).some(p => p.wires.length > 0)
            expect(toEdges(circuit).length === 1 || listed, `${from} -> ${to}`).toBe(true)
        }
    })
})
