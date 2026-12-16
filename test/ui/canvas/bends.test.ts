import { describe, expect, test } from 'vitest'
import { along, insertBend, moveBend, nearPort, removeBend, snap, tidy } from '#src/ui/canvas/bends.ts'

// A wire right 100, down 50, right 100.
const line = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 200, y: 50 }]

describe('bend points', () => {
    test('snap goes to the nearest 16px grid point', () => {
        expect(snap({ x: 7, y: 9 })).toEqual({ x: 0, y: 16 })
        expect(snap({ x: -9, y: 40 })).toEqual({ x: -16, y: 48 })
    })

    test('along measures distance along the line to the closest point', () => {
        expect(along(line, { x: 50, y: 3 })).toBe(50)
        expect(along(line, { x: 104, y: 25 })).toBe(125)
        expect(along(line, { x: 300, y: 50 })).toBe(250)
        expect(along([{ x: 5, y: 5 }], { x: 0, y: 0 })).toBe(0)
    })

    test('insertBend puts a point in order along the wire', () => {
        const a = { x: 50, y: 0 }, b = { x: 150, y: 50 }
        expect(insertBend([], line, a)).toEqual([a])
        expect(insertBend([b], line, a)).toEqual([a, b])
        expect(insertBend([a], line, b)).toEqual([a, b])
        const mid = { x: 100, y: 25 }
        expect(insertBend([a, b], line, mid)).toEqual([a, mid, b])
    })

    test('moveBend and removeBend change one point', () => {
        const pts = [{ x: 0, y: 0 }, { x: 16, y: 16 }]
        expect(moveBend(pts, 1, { x: 32, y: 32 })).toEqual([{ x: 0, y: 0 }, { x: 32, y: 32 }])
        expect(removeBend(pts, 0)).toEqual([{ x: 16, y: 16 }])
    })

    test('tidy merges a point on the same spot as the one before it', () => {
        const a = { x: 16, y: 0 }, b = { x: 32, y: 0 }
        expect(tidy([a, { ...a }, b])).toEqual([a, b])
        expect(tidy([a, b, a])).toEqual([a, b, a])
        expect(tidy([])).toEqual([])
    })

    test('nearPort is true within one grid cell of either end of the route', () => {
        expect(nearPort(line, { x: 0, y: 0 })).toBe(true)
        expect(nearPort(line, { x: 192, y: 48 })).toBe(true)
        expect(nearPort(line, { x: 16, y: 0 })).toBe(false)
        expect(nearPort(line, { x: 96, y: 0 })).toBe(false)
        expect(nearPort([], { x: 0, y: 0 })).toBe(false)
    })
})
