import { describe, expect, test } from 'vitest'
import { dotGrid, GRID } from '#src/ui/canvas/dotGrid.ts'

describe('dotGrid', () => {
    test.each([0.2, 0.31, 0.5, 1, 1.5, 2])('at zoom %f the dots are 2px and at least 20px apart on screen', zoom => {
        const { gap, size } = dotGrid(zoom)
        expect(size * zoom).toBeCloseTo(2)
        expect(gap * zoom).toBeGreaterThanOrEqual(20)
        expect(gap * zoom).toBeLessThan(40)
    })

    test('dots sit on snap points', () => {
        for (const zoom of [0.2, 0.31, 0.7, 2]) expect(dotGrid(zoom).gap % GRID).toBe(0)
    })
})
