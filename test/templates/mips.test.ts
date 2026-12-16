import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import { mips } from '#src/templates/mips.ts'
import { demo, programs } from '#src/templates/programs.ts'
import { disassemble } from '#src/sim/tools/disassembler.ts'

const CYCLE_CAP = 1000

// Steps until the PC is past the last instruction, the halt condition from
// Decisions/Simulation Semantics.
function run(sim: Simulator, words: number[]) {
    const last = 4 * (words.length - 1)
    while (sim.get('pc.q') <= last) {
        if (sim.cycle >= CYCLE_CAP) throw new Error(`didn't finish in ${CYCLE_CAP} cycles`)
        sim.step()
    }
}

describe('mips template', () => {
    test('builds before a program is loaded (InstrMem reads 0x00000000)', () => {
        expect(() => new Simulator(mips)).not.toThrow()
    })

    test.each(programs.map(p => [p.name, p]))('%s runs to the expected registers and memory', (_, program) => {
        const sim = new Simulator(mips)
        sim.load(program.words)
        run(sim, program.words)

        const regs = sim.inspect<number[]>('regs')!
        for (const [r, value] of Object.entries(program.expected.regs))
            expect(regs[Number(r)], `register ${r}`).toBe(value)
        expect(regs[0]).toBe(0)

        const mem = sim.inspect<Map<number, number>>('dmem')!
        expect(Object.fromEntries(mem)).toEqual(program.expected.mem)
    })

    test('the demo takes its beq: it skips one instruction', () => {
        const sim = new Simulator(mips)
        sim.load(demo.words)
        run(sim, demo.words)
        expect(sim.cycle).toBe(demo.words.length - 1)
    })

    test('a step past the end of the program is a harmless no-op', () => {
        const sim = new Simulator(mips)
        sim.load(demo.words)
        run(sim, demo.words)
        const before = sim.inspect<number[]>('regs')
        sim.step()
        expect(sim.inspect<number[]>('regs')).toEqual(before)
    })

    test.each(programs.map(p => [p.name, p]))('%s is all in the supported subset', (_, program) => {
        for (const word of program.words) expect(disassemble(word)).not.toMatch(/unknown/)
    })

    test('back undoes a register write and a memory write', () => {
        const sim = new Simulator(mips)
        sim.load(demo.words)
        run(sim, demo.words)
        sim.back()   // undo sw
        expect(sim.inspect<Map<number, number>>('dmem')!.has(4)).toBe(false)
        sim.back()   // undo sub
        expect(sim.inspect<number[]>('regs')![14]).toBe(0)
    })

    test('control wires carry the lw signals while lw is fetched', () => {
        const sim = new Simulator(mips)
        sim.load(demo.words)
        for (let i = 0; i < 3; i++) sim.step()   // pc = 0x0C: lw $t3, 0($zero)
        expect(sim.get('control.MemRead')).toBe(1)
        expect(sim.get('control.MemtoReg')).toBe(1)
        expect(sim.get('dmem.readData')).toBe(8)
    })

    describe('layout', () => {
        test('every component has exactly one layout entry, and nothing else does', () => {
            const ids = mips.components.map(c => c.id).sort()
            expect(Object.keys(mips.layout.nodes).sort()).toEqual(ids)
        })

        test("each entry's id matches its key", () => {
            for (const [key, pos] of Object.entries(mips.layout.nodes))
                expect(pos.id).toBe(key)
        })

        test('positions are on the 16px canvas grid, so ports line up (see ui/canvas/portGrid.ts)', () => {
            for (const { x, y } of Object.values(mips.layout.nodes))
                expect(Math.abs(x % 16) + Math.abs(y % 16)).toBe(0)
        })

        test('positions are finite and no two components share one', () => {
            const seen = new Set<string>()
            for (const { x, y } of Object.values(mips.layout.nodes)) {
                expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true)
                const spot = `${x},${y}`
                expect(seen.has(spot)).toBe(false)
                seen.add(spot)
            }
        })
    })
})
