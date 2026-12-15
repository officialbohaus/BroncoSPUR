import { describe, expect, test } from 'vitest'
import { stub } from '#src/templates/stub.ts'
import { mips } from '#src/templates/mips.ts'
import { CELL, placeUnpositioned } from '#src/ui/canvas/defaultLayout.ts'
import { GRID } from '#src/ui/canvas/portGrid.ts'

const empty = <C extends { layout: unknown }>(c: C) => ({ ...c, layout: { nodes: {} } })

describe('placeUnpositioned', () => {
    test('nothing to place when every component has a position', () => {
        expect(placeUnpositioned(mips)).toEqual({})
    })

    test('an empty layout places every component, in circuit order, row by row', () => {
        const placed = placeUnpositioned(empty(stub))
        const ids = stub.components.map(c => c.id)
        expect(Object.keys(placed)).toEqual(ids)
        const columns = Math.ceil(Math.sqrt(ids.length))
        expect(placed[ids[0]]).toEqual({ x: 0, y: 0 })
        expect(placed[ids[1]]).toEqual({ x: CELL.x, y: 0 })
        expect(placed[ids[columns]]).toEqual({ x: 0, y: CELL.y })
    })

    test('no two components share a cell, and every position is on the grid', () => {
        const positions = Object.values(placeUnpositioned(empty(mips)))
        expect(new Set(positions.map(p => `${p.x},${p.y}`)).size).toBe(mips.components.length)
        for (const { x, y } of positions) {
            expect(x % GRID).toBe(0)
            expect(y % GRID).toBe(0)
        }
    })

    test('with some positions given, the rest go a row below them, aligned with the leftmost', () => {
        const [first, second, ...rest] = stub.components.map(c => c.id)
        const nodes = { [first]: { id: first, x: 96, y: 160 }, [second]: { id: second, x: 400, y: 48 } }
        const placed = placeUnpositioned({ ...stub, layout: { nodes } })
        expect(Object.keys(placed)).toEqual(rest)
        expect(placed[rest[0]]).toEqual({ x: 96, y: 160 + CELL.y })
    })
})
