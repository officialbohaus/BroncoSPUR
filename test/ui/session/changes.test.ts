import { describe, expect, test } from 'vitest'
import { changedPorts, popSnapshot, pushSnapshot, stateEntries, stateKey, type Snapshot } from '#src/ui/session/changes.ts'
import { mips } from '#src/templates/mips.ts'
import { demo } from '#src/templates/programs.ts'
import { Simulator } from '#src/sim/simulator.ts'
import { stub } from '#src/templates/stub.ts'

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

    test('stepping back several cycles at once keeps cycle 0', () => {
        const h = [0, 1, 2, 3].map(x => snap({ x }))
        expect(popSnapshot(h, 2).map(s => s.get('x'))).toEqual([0, 1])
        expect(popSnapshot(h, 10).map(s => s.get('x'))).toEqual([0])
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

describe('stateEntries', () => {
    test('an array gives one entry per index', () => {
        expect(stateEntries('regs', [0, 5, 7])).toEqual([['regs[0]', 0], ['regs[1]', 5], ['regs[2]', 7]])
    })

    test('a Map gives one entry per address, in decimal', () => {
        expect(stateEntries('dmem', new Map([[0, 8], [16, 3]]))).toEqual([['dmem[0]', 8], ['dmem[16]', 3]])
    })

    test('a number or undefined gives nothing', () => {
        expect(stateEntries('pc', 4)).toEqual([])
        expect(stateEntries('alu', undefined)).toEqual([])
    })

    test('stateKey matches the entry keys', () => {
        expect(stateKey('regs', 8)).toBe('regs[8]')
    })

    test('registers and memory words written on a step show as changed, including new addresses', () => {
        const sim = new Simulator(mips)
        sim.load(demo.words)
        const take = (): Snapshot => new Map([
            ...stateEntries('regs', sim.inspect('regs')),
            ...stateEntries('dmem', sim.inspect('dmem')),
        ])
        const history = [take()]
        sim.step()   // addi $t0, $zero, 5
        history.push(take())
        expect([...changedPorts(history)]).toEqual(['regs[8]'])
        while (sim.get('pc.q') < 0x20) { sim.step(); history.push(take()) }
        sim.step()   // sw $t6, 4($zero): a word that wasn't there before
        history.push(take())
        expect([...changedPorts(history)]).toEqual(['dmem[4]'])
    })
})
