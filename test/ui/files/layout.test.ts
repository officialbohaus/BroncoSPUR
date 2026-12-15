import { describe, expect, test } from 'vitest'
import { circuitName, fileName, withLayout } from '#src/ui/files/layout.ts'
import type { CircuitFile } from '#src/sim/types.ts'

const tiny: CircuitFile = {
    version: 1,
    components: [{ id: 'four', type: 'Constant', params: { value: 4 } }, { id: 'pc', type: 'Register' }],
    wires: [{ from: 'four.out', to: 'pc.d' }],
    layout: { nodes: { four: { id: 'four', x: 0, y: 0 }, pc: { id: 'pc', x: 200, y: 0, rotation: 90 } } },
}

describe('withLayout', () => {
    test("lays out nodes at rounded positions, keeping what an entry doesn't give (rotation)", () => {
        const moved = withLayout(tiny, { nodes: { pc: { id: 'pc', x: 32.6, y: 15.2 } } })
        expect(moved.layout).toEqual({
            nodes: { four: { id: 'four', x: 0, y: 0 }, pc: { id: 'pc', x: 33, y: 15, rotation: 90 } },
        })
    })

    test('places unplaced components and drops entries for unknown ids', () => {
        const bare = { ...tiny, layout: { nodes: {} } }
        expect(withLayout(bare, { nodes: { pc: { id: 'pc', x: 1, y: 2 }, ghost: { id: 'ghost', x: 0, y: 0 } } }).layout.nodes)
            .toEqual({ pc: { id: 'pc', x: 1, y: 2 } })
    })

    test("replaces the bend points, rounded, dropping empty lists and wires that aren't in the circuit", () => {
        const bent = withLayout(tiny, { nodes: {}, wires: { 'pc.d': [{ x: 4.6, y: 8.2 }, { x: 16, y: 16 }], 'pc.en': [], 'ghost.in': [{ x: 0, y: 0 }] } })
        expect(bent.layout).toEqual({ ...tiny.layout, wires: { 'pc.d': [{ x: 5, y: 8 }, { x: 16, y: 16 }] } })
    })

    test('a layout without bend points takes them all away, leaving no wires', () => {
        const bent = { ...tiny, layout: { ...tiny.layout, wires: { 'pc.d': [{ x: 5, y: 5 }] } } }
        expect(withLayout(bent, { nodes: {} }).layout).toEqual(tiny.layout)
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
