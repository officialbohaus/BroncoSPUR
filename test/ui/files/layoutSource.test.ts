import { describe, expect, test } from 'vitest'
import { stub } from '#src/templates/stub.ts'
import { layoutSource } from '#src/ui/files/layoutSource.ts'
import type { CircuitFile } from '#src/sim/types.ts'

const tiny: CircuitFile = {
    version: 1,
    components: [{ id: 'pc', type: 'Register' }, { id: 'four', type: 'Constant' }],
    wires: [],
    layout: { nodes: { pc: { id: 'pc', x: 0, y: 0 }, four: { id: 'four', x: 10, y: 20 } } },
}

describe('layoutSource', () => {
    test('writes aligned template source, in component order, with rounded positions', () => {
        expect(layoutSource(tiny, { pc: { x: 32.4, y: 160 }, four: { x: 240, y: 15.6 } })).toBe([
            '    layout: {',
            '        nodes: {',
            "            pc:   { id: 'pc',   x: 32,  y: 160 },",
            "            four: { id: 'four', x: 240, y: 16 },",
            '        },',
            '    },',
        ].join('\n'))
    })

    test('components without a new position keep their old one', () => {
        expect(layoutSource(tiny, { pc: { x: 1, y: 2 } })).toContain("four: { id: 'four', x: 10, y: 20 }")
    })

    test('carries rotation over from the circuit layout, aligning the rotation column', () => {
        const rotated: CircuitFile = { ...tiny, layout: { nodes: {
            pc: { id: 'pc', x: 0, y: 0, rotation: 90 },
            four: { id: 'four', x: 10, y: 20, rotation: 0 },
        } } }
        expect(layoutSource(rotated, { pc: { x: 32, y: 160 } })).toContain([
            "            pc:   { id: 'pc',   x: 32, y: 160, rotation: 90 },",
            "            four: { id: 'four', x: 10, y: 20,  rotation: 0 },",
        ].join('\n'))
    })

    test('adds a wires block for wires with bend points, in wire order, aligned and rounded', () => {
        const wired: CircuitFile = { ...tiny, wires: [{ from: 'four.out', to: 'pc.d' }, { from: 'pc.q', to: 'pc.en' }, { from: 'pc.q', to: 'four.x' }] }
        const src = layoutSource(wired, {}, { 'four.x': [{ x: 1.4, y: 2 }], 'pc.d': [{ x: 16, y: 32 }, { x: 48, y: 32 }], 'pc.en': [] })
        expect(src).toContain([
            '        },',
            '        wires: {',
            "            'pc.d':   [{ x: 16, y: 32 }, { x: 48, y: 32 }],",
            "            'four.x': [{ x: 1, y: 2 }],",
            '        },',
            '    },',
        ].join('\n'))
    })

    test("bend points default to the circuit layout's, and none means no wires block", () => {
        const wired: CircuitFile = { ...tiny, wires: [{ from: 'four.out', to: 'pc.d' }], layout: { ...tiny.layout, wires: { 'pc.d': [{ x: 5, y: 6 }] } } }
        expect(layoutSource(wired, {})).toContain("'pc.d': [{ x: 5, y: 6 }],")
        expect(layoutSource(wired, {}, {})).not.toContain('wires')
    })

    test('works on a real template', () => {
        const src = layoutSource(stub, {})
        for (const { id } of stub.components) expect(src).toContain(`{ id: '${id}',`)
    })

    test('round-trips: the output evaluates to the positions it was given', () => {
        const positions = { pc: { x: 48, y: 96 }, four: { x: 304, y: 0 } }
        const src = layoutSource(tiny, positions)
        const layout = new Function(`return {${src}}`)().layout
        expect(layout.nodes.pc).toEqual({ id: 'pc', ...positions.pc })
        expect(layout.nodes.four).toEqual({ id: 'four', ...positions.four })
        const wired: CircuitFile = { ...tiny, wires: [{ from: 'four.out', to: 'pc.d' }] }
        const bends = { 'pc.d': [{ x: 16, y: 32 }, { x: 64, y: 32 }] }
        expect(new Function(`return {${layoutSource(wired, positions, bends)}}`)().layout.wires).toEqual(bends)
    })
})
