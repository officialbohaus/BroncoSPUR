import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import { stub } from '#src/templates/stub.ts'

// The stub with its mux select switched to 1, to drive the pc + 8 path.
const withSel1 = (sim: Simulator) => sim.set(sim.start(), 'control', 'sel', 1)

describe('stub template', () => {
    test('builds a valid simulator', () => {
        expect(() => new Simulator(stub).start()).not.toThrow()
    })

    test('counts by 4 with sel = 0 (pc + 4 through the adder)', () => {
        const sim = new Simulator(stub)
        let cycle = sim.start()
        for (let i = 0; i < 5; i++) {
            expect(cycle.get('pc.q')).toBe(i * 4)
            expect(cycle.get('pcAdd.sum')).toBe((i + 1) * 4)
            cycle = sim.step(cycle)
        }
    })

    test('counts by 8 with sel = 1 (pc + 8 through the ALU)', () => {
        const sim = new Simulator(stub)
        let cycle = withSel1(sim)
        for (let i = 0; i < 5; i++) {
            expect(cycle.get('pc.q')).toBe(i * 8)
            expect(cycle.get('alu.out')).toBe((i + 1) * 8)
            cycle = sim.step(cycle)
        }
    })

    test('flipping sel mid-run changes the step size from the next edge on', () => {
        const sim = new Simulator(stub)
        let cycle = sim.start()
        cycle = sim.step(cycle); cycle = sim.step(cycle)                   // pc = 8
        cycle = sim.set(cycle, 'control', 'sel', 1)
        expect(cycle.get('pc.q')).toBe(8)          // setting a switch isn't a clock edge
        expect(cycle.get('mux.out')).toBe(16)
        cycle = sim.step(cycle)
        expect(cycle.get('pc.q')).toBe(16)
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

        test('positions are on the 16px canvas grid, so ports line up (see ui/canvas/portGrid.ts)', () => {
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
