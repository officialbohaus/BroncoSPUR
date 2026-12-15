import { describe, expect, test } from 'vitest'
import { GRID, gridCentre, portOffset, portPitch, snapSpan } from '#src/ui/canvas/portGrid.ts'

const onGrid = (v: number) => v % GRID === 0

describe('port grid', () => {
    test('pitch is whole grid units, at least the space needed', () => {
        expect(portPitch(1, 20)).toBe(32)
        expect(portPitch(3, 16)).toBe(16)
        expect(portPitch(3, 17)).toBe(32)
        expect(portPitch(1, 0)).toBe(16)
    })

    test('with an even number of ports the pitch is an even number of grid units', () => {
        expect(portPitch(2, 16)).toBe(32)
        expect(portPitch(4, 40)).toBe(64)
        expect(portPitch(2, 32)).toBe(32)
    })

    test.each([1, 2, 3, 4, 5, 8])('every one of %i ports lands on the grid, symmetric about the centre', n => {
        const pitch = portPitch(n, 20)
        const height = snapSpan(n * pitch)
        const ys = Array.from({ length: n }, (_, i) => height / 2 + portOffset(i, n, pitch))
        expect(ys.every(onGrid)).toBe(true)
        expect(ys[0]).toBeGreaterThan(0)
        expect(ys[n - 1]).toBeLessThan(height)
        expect(ys[0] + ys[n - 1]).toBe(height)
    })

    test('snapSpan rounds up to two grid units', () => {
        expect(snapSpan(40)).toBe(64)
        expect(snapSpan(64)).toBe(64)
        expect(snapSpan(65)).toBe(96)
    })

    test('gridCentre is the grid line nearest the middle', () => {
        expect(gridCentre(168)).toBe(80)   // 84 → 80
        expect(gridCentre(192)).toBe(96)
    })
})
