import { describe, expect, test } from 'vitest'
import { findHops, junctions, lengthOf, midpoint, pathD, pointAt, sharedLength } from '#src/ui/canvas/routing/geometry.ts'

const P = (...xy: number[]) => Array.from({ length: xy.length / 2 }, (_, i) => ({ x: xy[2 * i], y: xy[2 * i + 1] }))

describe('polyline helpers', () => {
    test('pathD draws M then L through every point', () => {
        expect(pathD(P(0, 0, 10, 0, 10, 5))).toBe('M 0 0 L 10 0 L 10 5')
    })

    test('length, pointAt and midpoint walk the polyline by distance', () => {
        const l = P(0, 0, 10, 0, 10, 10)
        expect(lengthOf(l)).toBe(20)
        expect(pointAt(l, 15)).toEqual({ x: 10, y: 5 })
        expect(midpoint(l)).toEqual({ x: 10, y: 0 })
        expect(pointAt(l, 99)).toEqual({ x: 10, y: 10 })
    })
})

describe('sharedLength', () => {
    test('a trunk then a split', () => {
        expect(sharedLength(P(0, 0, 50, 0, 50, -40), P(0, 0, 50, 0, 50, 40))).toBe(50)
    })

    test('routes that split along a segment, not at a vertex', () => {
        expect(sharedLength(P(0, 0, 100, 0), P(0, 0, 30, 0, 30, 20))).toBe(30)
    })

    test('different starts share nothing', () => {
        expect(sharedLength(P(0, 0, 10, 0), P(0, 5, 10, 5))).toBe(0)
    })
})

describe('junctions', () => {
    test('one dot where two fan-out wires split', () => {
        expect(junctions([P(0, 0, 50, 0, 50, -40), P(0, 0, 50, 0, 50, 40)])).toEqual([{ x: 50, y: 0 }])
    })

    test('a tree of three wires gets a dot at each split, without duplicates', () => {
        const a = P(0, 0, 50, 0, 50, -40)
        const b = P(0, 0, 50, 0, 50, 40)
        const c = P(0, 0, 100, 0)
        expect(junctions([a, b, c])).toEqual([{ x: 50, y: 0 }])
        const d = P(0, 0, 80, 0, 80, 30)
        expect(junctions([a, c, d])).toEqual([{ x: 50, y: 0 }, { x: 80, y: 0 }])
    })

    test('no dot when wires split right at the port, or one wire ends on another', () => {
        expect(junctions([P(0, 0, 0, -20), P(0, 0, 0, 20)])).toEqual([])
        expect(junctions([P(0, 0, 50, 0), P(0, 0, 50, 0, 50, 30)])).toEqual([])
    })
})

describe('findHops', () => {
    const wire = (id: string, source: string, ...xy: number[]) => ({ id, source, points: P(...xy) })

    test('a horizontal wire jumps a vertical wire it crosses, from another output', () => {
        const hops = findHops([wire('h', 'a.out', 0, 50, 100, 50), wire('v', 'b.out', 40, 0, 40, 100)])
        expect(hops.get('h')).toEqual([{ y: 50, from: 35, to: 45 }])
        expect(hops.has('v')).toBe(false)
    })

    test('wires from the same output never jump each other', () => {
        expect(findHops([wire('h', 'a.out', 0, 50, 100, 50), wire('v', 'a.out', 40, 0, 40, 100)]).size).toBe(0)
    })

    test('a bundle of nearby parallel wires is bridged by one wider jump', () => {
        const hops = findHops([
            wire('h', 'a.out', 0, 50, 100, 50),
            wire('v1', 'b.out', 40, 0, 40, 100), wire('v2', 'c.out', 48, 0, 48, 100), wire('v3', 'd.out', 80, 0, 80, 100),
        ])
        expect(hops.get('h')).toEqual([{ y: 50, from: 35, to: 53 }, { y: 50, from: 75, to: 85 }])
    })

    test('no jump where a wire only touches the end of another, or too near a bend', () => {
        expect(findHops([wire('h', 'a.out', 0, 50, 100, 50), wire('v', 'b.out', 40, 50, 40, 100)]).size).toBe(0)
        expect(findHops([wire('h', 'a.out', 0, 50, 100, 50), wire('v', 'b.out', 97, 0, 97, 100)]).size).toBe(0)
    })

    test('crossings on each horizontal segment of a wire are found', () => {
        const hops = findHops([wire('h', 'a.out', 0, 20, 100, 20, 100, 80, 0, 80), wire('v', 'b.out', 50, 0, 50, 100)])
        expect(hops.get('h')).toEqual([{ y: 20, from: 45, to: 55 }, { y: 80, from: 45, to: 55 }])
    })
})

describe('pathD with hops', () => {
    test('a rightward segment arcs over the top (sweep 1)', () => {
        expect(pathD(P(0, 50, 100, 50), [{ y: 50, from: 35, to: 45 }])).toBe('M 0 50 L 35 50 A 5 5 0 0 1 45 50 L 100 50')
    })

    test('a leftward segment enters the hop from the right and still arcs over the top (sweep 0)', () => {
        expect(pathD(P(100, 50, 0, 50), [{ y: 50, from: 35, to: 45 }])).toBe('M 100 50 L 45 50 A 5 5 0 0 0 35 50 L 0 50')
    })

    test('several hops on one segment are drawn in travel order; other segments are untouched', () => {
        const hops = [{ y: 50, from: 75, to: 85 }, { y: 50, from: 35, to: 53 }]
        expect(pathD(P(0, 50, 100, 50, 100, 90), hops))
            .toBe('M 0 50 L 35 50 A 9 5 0 0 1 53 50 L 75 50 A 5 5 0 0 1 85 50 L 100 50 L 100 90')
    })
})
