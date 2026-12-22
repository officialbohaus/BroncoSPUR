import { describe, expect, test } from 'vitest'
import { changedSince, stateEntries, stateKey } from '#src/ui/session/changes.ts'
import { mips } from '#src/templates/mips.ts'
import { demo } from '#src/templates/programs.ts'
import type { Cycle } from '#src/sim/cycle.ts'
import { Simulator } from '#src/sim/simulator.ts'
import { stub } from '#src/templates/stub.ts'

const CYCLE_CAP = 1000

describe('change tracking', () => {
    test('nothing has changed at cycle 0', () => {
        expect(changedSince(undefined, new Simulator(stub).start()).size).toBe(0)
    })

    test('on the stub, stepping changes the PC path but not the constants', () => {
        const sim = new Simulator(stub)
        const first = sim.start()
        expect([...changedSince(first, sim.step(first))].sort()).toEqual(['alu.out', 'mux.out', 'pc.q', 'pcAdd.sum'])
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
        const words = (before: Cycle, now: Cycle) => [...changedSince(before, now)].filter(k => /^(regs|dmem)\[/.test(k))
        const first = sim.start(demo.words)
        let now = sim.step(first)   // addi $t0, $zero, 5
        expect(words(first, now)).toEqual(['regs[8]'])
        while (now.get('pc.q') < 0x20) {
            if (now.number >= CYCLE_CAP) throw new Error(`didn't reach the sw in ${CYCLE_CAP} cycles`)
            now = sim.step(now)
        }
        // sw $t6, 4($zero): a word that wasn't there before
        expect(words(now, sim.step(now))).toEqual(['dmem[4]'])
    })
})
