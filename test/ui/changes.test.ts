import { describe, expect, test } from 'vitest'
import { changedPorts, popSnapshot, pushSnapshot, type Snapshot } from '#src/ui/changes.ts'
import { Simulator } from '#src/sim/simulator.ts'
import { stub } from '#src/presets/stub.ts'

const snap = (o: Record<string, number>): Snapshot => new Map(Object.entries(o))

describe('change tracking', () => {
    test('nothing has changed at cycle 0', () => {
        expect(changedPorts([snap({ 'pc.q': 0 })]).size).toBe(0)
    })

    test('a step marks exactly the ports whose value differs', () => {
        const h = pushSnapshot([snap({ 'pc.q': 0, 'four.out': 4 })], snap({ 'pc.q': 4, 'four.out': 4 }), 10)
        expect([...changedPorts(h)]).toEqual(['pc.q'])
    })

    test('after back, a cycle looks the same as when it was first reached', () => {
        let h = [snap({ x: 0 })]
        h = pushSnapshot(h, snap({ x: 1 }), 10)        // cycle 1: x changed
        const atCycle1 = changedPorts(h)
        h = pushSnapshot(h, snap({ x: 1 }), 10)        // cycle 2: nothing changed
        expect(changedPorts(h).size).toBe(0)
        h = popSnapshot(h)                              // back to cycle 1
        expect(changedPorts(h)).toEqual(atCycle1)
    })

    test('history is capped at cap + 1 snapshots', () => {
        let h = [snap({ x: 0 })]
        for (let i = 1; i <= 5; i++) h = pushSnapshot(h, snap({ x: i }), 3)
        expect(h.map(s => s.get('x'))).toEqual([2, 3, 4, 5])
    })

    test('popping the last snapshot keeps it', () => {
        const h = [snap({ x: 0 })]
        expect(popSnapshot(h)).toBe(h)
    })

    test('on the stub, stepping changes the PC path but not the constants', () => {
        const sim = new Simulator(stub)
        const ports = ['pc.q', 'pcAdd.sum', 'alu.out', 'mux.out', 'four.out', 'eight.out']
        const take = () => new Map(ports.map(p => [p, sim.get(p)]))
        let h: Snapshot[] = [take()]
        sim.step()
        h = pushSnapshot(h, take(), sim.HISTORY_SIZE)
        expect([...changedPorts(h)].sort()).toEqual(['alu.out', 'mux.out', 'pc.q', 'pcAdd.sum'])
    })
})
