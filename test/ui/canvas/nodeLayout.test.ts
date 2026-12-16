import { describe, expect, test } from 'vitest'
import type { BodyDef } from '#src/ui/canvas/bodies/index.ts'
import { layoutNode, type Chip, type NodeShape } from '#src/ui/canvas/nodeLayout.ts'
import type { Side } from '#src/ui/canvas/registry.ts'

/** A chip of a given size; layoutNode reads only its name and size. */
const chip = (name: string, width = 40, height = 16): Chip => ({
    name, width, height, label: name, port: `n.${name}`, source: `n.${name}`, bits: 1,
    control: false, active: false, traced: [], input: true, hasValue: false, collapsed: true, changed: false,
})

/** Chips on the sides given, none elsewhere. */
const chipsOn = (sides: Partial<Record<Side, Chip[]>>): Record<Side, Chip[]> =>
    ({ left: [], right: [], top: [], bottom: [], ...sides })

const body = (extra: Partial<BodyDef>): BodyDef => ({ size: { w: 0, h: 0 }, Body: () => null, ...extra })

const size = (shape: NodeShape, chips = chipsOn({})) => {
    const { minWidth, height } = layoutNode(shape, chips)
    return { minWidth, height }
}

describe('layoutNode: node size', () => {
    test('a node with no ports is its form\'s minimum, rounded up to two grid units', () => {
        expect(size({ form: 'pill', ports: {} })).toEqual({ minWidth: 96, height: 32 })
        expect(size({ form: 'card', ports: {} })).toEqual({ minWidth: 192, height: 64 })
    })

    test('ports down a side make the node taller, one grid-rounded pitch each', () => {
        const ports = { left: ['a', 'b', 'c'] }
        // 16px chips need 22px apart, so the pitch is two grid units: 3 × 32
        expect(size({ form: 'pill', ports }, chipsOn({ left: ports.left.map(n => chip(n)) })).height).toBe(96)
    })

    test('taller chips (stacked values) widen the pitch and so the node', () => {
        const ports = { left: ['a', 'b'] }
        // 40px chips need 46px; an even count takes an even number of units: 4 × 16 each
        expect(size({ form: 'pill', ports }, chipsOn({ left: [chip('a', 40, 40), chip('b', 40, 40)] })).height).toBe(128)
    })

    test('a row of chips along the top makes the node wider', () => {
        const ports = { top: ['a', 'b'] }
        // each 100px chip needs 108px: 7 units, made 8 for an even count, so 2 × 128
        expect(size({ form: 'pill', ports }, chipsOn({ top: [chip('a', 100), chip('b', 100)] })).minWidth).toBe(256)
    })

    test('a drawn body grows the node to fit it with the padding around it', () => {
        // a pill pads 16px on each chipless side and none above or below
        expect(size({ form: 'pill', ports: {}, body: body({}), bodySize: { w: 100, h: 50 } }))
            .toEqual({ minWidth: 160, height: 64 })
    })

    test('a fixed height wins over everything that would make the node taller', () => {
        const ports = { left: ['a', 'b', 'c', 'd'] }
        expect(size({ form: 'card', ports, body: body({ fixedHeight: 80 }), bodySize: { w: 10, h: 300 } },
            chipsOn({ left: ports.left.map(n => chip(n)) })).height).toBe(80)
    })
})
