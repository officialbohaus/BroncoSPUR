import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import { stub } from '#src/presets/stub.ts'
import type { CircuitFile } from '#src/sim/types.ts'

// The stub with its mux select changed, to drive the sel = 1 path.
const withSel = (value: 0 | 1): CircuitFile => ({
    ...stub,
    components: stub.components.map(c =>
        c.id === 'sel' ? { ...c, params: { ...c.params, value } } : c),
})

describe('stub preset', () => {
    test('builds a valid simulator', () => {
        expect(() => new Simulator(stub)).not.toThrow()
    })

    test('counts by 4 with sel = 0 (pc + 4 through the adder)', () => {
        const sim = new Simulator(stub)
        for (let i = 0; i < 5; i++) {
            expect(sim.get('pc.q')).toBe(i * 4)
            expect(sim.get('pcAdd.sum')).toBe((i + 1) * 4)
            sim.step()
        }
    })

    test('counts by 8 with sel = 1 (pc + 8 through the ALU)', () => {
        const sim = new Simulator(withSel(1))
        for (let i = 0; i < 5; i++) {
            expect(sim.get('pc.q')).toBe(i * 8)
            expect(sim.get('alu.out')).toBe((i + 1) * 8)
            sim.step()
        }
    })

    describe('layout', () => {
        test('every component has exactly one layout entry, and nothing else does', () => {
            const ids = stub.components.map(c => c.id).sort()
            expect(Object.keys(stub.layout.nodes).sort()).toEqual(ids)
        })

        test("each entry's id matches its key", () => {
            for (const [key, pos] of Object.entries(stub.layout.nodes))
                expect(pos.id).toBe(key)
        })

        test('positions are on the 16px canvas grid, so ports line up (see ui/portGrid.ts)', () => {
            for (const { x, y } of Object.values(stub.layout.nodes))
                expect(Math.abs(x % 16) + Math.abs(y % 16)).toBe(0)
        })

        test('positions are finite and no two components share one', () => {
            const seen = new Set<string>()
            for (const { x, y } of Object.values(stub.layout.nodes)) {
                expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true)
                const spot = `${x},${y}`
                expect(seen.has(spot)).toBe(false)
                seen.add(spot)
            }
        })
    })
})
