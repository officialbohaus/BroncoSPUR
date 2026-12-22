import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import type { Circuit } from '#src/sim/types.ts'
import { mips } from '#src/templates/mips.ts'
import { demo, sumLoop } from '#src/templates/programs.ts'
import { stub } from '#src/templates/stub.ts'
import { cycleRecord, formatEffect, type CycleRecord } from '#src/ui/session/cycleRecord.ts'

/** Runs a program to the end, taking each cycle's row before stepping, as the UI does. */
function run(words: number[]): CycleRecord[] {
    const sim = new Simulator(mips)
    let cycle = sim.start(words)
    const rows: CycleRecord[] = []
    for (let i = 0; i < 100; i++) {
        const row = cycleRecord(mips, cycle)!
        rows.push(row)
        if (!row.tokens) break
        cycle = sim.step(cycle)
    }
    return rows
}

const text = (r: CycleRecord) => r.tokens?.map(t => t.text).join('') ?? null
const effect = (r: CycleRecord) => r.effect && formatEffect(r.effect)

describe('cycleRecord', () => {
    test('the Demo program, one row per cycle with its effect', () => {
        expect(run(demo.words).map(r => [r.cycle, r.pc, text(r), effect(r)])).toEqual([
            [0, 0x00, 'addi $t0, $zero, 5', '$t0 ← 5'],
            [1, 0x04, 'addi $t1, $zero, 3', '$t1 ← 3'],
            [2, 0x08, 'add $t2, $t0, $t1', '$t2 ← 8'],
            [3, 0x0C, 'lw $t3, 0($zero)', '$t3 ← 8 (mem[0x0])'],
            [4, 0x10, 'beq $t2, $t3, 1', 'taken → 0x18'],
            [5, 0x18, 'slt $t5, $t1, $t0', '$t5 ← 1'],
            [6, 0x1C, 'sub $t6, $t2, $t0', '$t6 ← 3'],
            [7, 0x20, 'sw $t6, 4($zero)', 'mem[0x4] ← 3'],
            [8, 0x24, null, null],
        ])
    })

    test('a branch that is not taken, then one that is', () => {
        const beqs = run(sumLoop.words).filter(r => r.tokens?.[0].text === 'beq').slice(0, 2)
        expect(beqs.map(effect)).toEqual(['not taken', 'taken → 0x8'])
    })

    test('a beq has no effect when a Constant addresses the InstrMem, since nothing can branch', () => {
        const fixed: Circuit = {
            version: 1,
            components: [{ id: 'k', type: 'Constant', params: { value: 0 } }, { id: 'imem', type: 'InstrMem' }],
            wires: [{ from: 'k.out', to: 'imem.addr' }],
        }
        const row = cycleRecord(fixed, new Simulator(fixed).start([0x11000003]))!
        expect(text(row)).toBe('beq $t0, $zero, 3')
        expect(row.effect).toBeNull()
    })

    test('nothing to trace without an InstrMem', () => {
        expect(cycleRecord(stub, new Simulator(stub).start())).toBeUndefined()
    })
})

describe('formatEffect', () => {
    test('values are signed decimal', () => {
        expect(formatEffect({ kind: 'reg', reg: 8, value: 0xFFFFFFFF })).toBe('$t0 ← -1')
        expect(formatEffect({ kind: 'mem', addr: 0x1C, value: 0xFFFFFFFE })).toBe('mem[0x1C] ← -2')
    })

    test('a write to $zero is discarded', () => {
        expect(formatEffect({ kind: 'reg', reg: 0, value: 6 })).toBe('$zero ← 6 (discarded)')
        expect(formatEffect({ kind: 'reg', reg: 0, value: 6, load: 4 })).toBe('$zero ← 6 (discarded)')
    })
})
