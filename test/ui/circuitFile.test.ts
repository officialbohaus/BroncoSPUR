import { describe, expect, test } from 'vitest'
import { circuitName, fileName, withBends, withPositions } from '#src/ui/circuitFile.ts'
import type { CircuitFile } from '#src/sim/types.ts'

const tiny: CircuitFile = {
    version: 1,
    components: [{ id: 'four', type: 'Constant', params: { value: 4 } }, { id: 'pc', type: 'Register' }],
    wires: [{ from: 'four.out', to: 'pc.d' }],
    layout: { nodes: { four: { id: 'four', x: 0, y: 0 }, pc: { id: 'pc', x: 200, y: 0, rotation: 90 } } },
}

describe('withPositions', () => {
    test('moves nodes to rounded positions, keeping rotation and bend points', () => {
        const bent = { ...tiny, layout: { ...tiny.layout, wires: { 'pc.d': [{ x: 5, y: 5 }] } } }
        expect(withPositions(bent, { pc: { x: 32.6, y: 15.2 } }).layout).toEqual({
            nodes: { four: { id: 'four', x: 0, y: 0 }, pc: { id: 'pc', x: 33, y: 15, rotation: 90 } },
            wires: { 'pc.d': [{ x: 5, y: 5 }] },
        })
    })

    test('adds positions for unplaced components and ignores unknown ids', () => {
        const bare = { ...tiny, layout: { nodes: {} } }
        expect(withPositions(bare, { pc: { x: 1, y: 2 }, ghost: { x: 0, y: 0 } }).layout.nodes)
            .toEqual({ pc: { id: 'pc', x: 1, y: 2 } })
    })
})

describe('withBends', () => {
    test("replaces the bend points, rounded, dropping empty lists and keys that aren't a wire", () => {
        const bent = withBends(tiny, { 'pc.d': [{ x: 4.6, y: 8.2 }, { x: 16, y: 16 }], 'ghost.in': [{ x: 0, y: 0 }] })
        expect(bent.layout).toEqual({ ...tiny.layout, wires: { 'pc.d': [{ x: 5, y: 8 }, { x: 16, y: 16 }] } })
    })

    test('with no bend points left, the layout has no wires', () => {
        const bent = { ...tiny, layout: { ...tiny.layout, wires: { 'pc.d': [{ x: 5, y: 5 }] } } }
        expect(withBends(bent, { 'pc.d': [] }).layout).toEqual(tiny.layout)
    })
})

describe('file names', () => {
    test('fileName slugs the circuit name', () => {
        expect(fileName('Single-cycle MIPS')).toBe('single-cycle-mips.json')
        expect(fileName('  ')).toBe('circuit.json')
    })

    test('circuitName drops the extension', () => {
        expect(circuitName('my datapath.JSON')).toBe('my datapath')
        expect(circuitName('.json')).toBe('Imported circuit')
    })
})
