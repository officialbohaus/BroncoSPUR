import { describe, expect, test } from "vitest"
import { Simulator } from "#src/sim/simulator.ts"
import type { Circuit } from '#src/sim/types.ts'
import { ALU_OP } from '#src/sim/shared/aluOps.ts'

const pcCounter = (): Circuit => ({
    version: 1,
    components: [
        { id: 'pc', type: 'Register' },
        { id: 'four', type: 'Constant', params: { value: 4} },
        { id: 'add', type: 'Adder' },
    ],
    wires: [
        { from: 'pc.q', to: 'add.a'},
        { from: 'four.out', to: 'add.b'},
        { from: 'add.sum', to: 'pc.d'},
    ],
})

const pcCounterALU = (): Circuit => ({
    version: 1,
    components: [
        { id: 'pc', type: 'Register' },
        { id: 'four', type: 'Constant', params: { value: 4} },
        { id: 'op_add', type: 'Constant', params: { value: ALU_OP.add, width: 4}},
        { id: 'alu', type: 'Alu' },
    ],
    wires: [
        { from: 'pc.q', to: 'alu.a'},
        { from: 'four.out', to: 'alu.b'},
        { from: 'alu.out', to: 'pc.d'},
        { from: 'op_add.out', to: 'alu.op'},
    ],
})

describe('running', () => {
    test('PC implementation with adder', () => {
        const sim = new Simulator(pcCounter())
        for (let i = 0; i < 25; i++) {
            expect(sim.get('pc.q')).toBe(i * 4)
            expect(sim.get('add.sum')).toBe((i + 1) * 4)
            expect(sim.cycle).toBe(i)
            sim.step()
        }
    })

    test('PC implementation with ALU', () => {
        const sim = new Simulator(pcCounterALU())
        for (let i = 0; i < 25; i++) {
            expect(sim.get('pc.q')).toBe(i * 4)
            expect(sim.get('alu.out')).toBe((i + 1) * 4)
            expect(sim.cycle).toBe(i)
            sim.step()
        }
    })
})

// Two registers wired into each other's inputs. On a real clock edge both
// sample their inputs at the same instant, so they trade values every cycle.
// If the simulator settled between individual register clocks, whichever
// register clocked second would see the first one's *new* output, and both
// would end up holding the same value. That failure occurs no matter which
// register is clocked first, so this test doesn't depend on iteration order.
const registerSwap = (): Circuit => ({
    version: 1,
    components: [
        { id: 'a', type: 'Register', params: { initial: 1 } },
        { id: 'b', type: 'Register', params: { initial: 2 } },
    ],
    wires: [
        { from: 'a.q', to: 'b.d' },
        { from: 'b.q', to: 'a.d' },
    ],
})

// A 3-stage shift register fed by a constant. Each stage should take one
// cycle to pass the value along, so the value reaches r3 on the third step.
const shiftChain = (): Circuit => ({
    version: 1,
    components: [
        { id: 'src', type: 'Constant', params: { value: 7 } },
        { id: 'r1', type: 'Register' },
        { id: 'r2', type: 'Register' },
        { id: 'r3', type: 'Register' },
    ],
    wires: [
        { from: 'src.out', to: 'r1.d' },
        { from: 'r1.q', to: 'r2.d' },
        { from: 'r2.q', to: 'r3.d' },
    ],
})

describe('step', () => {
    test('all registers sample their inputs before any output updates', () => {
        const sim = new Simulator(registerSwap())
        expect([sim.get('a.q'), sim.get('b.q')]).toEqual([1, 2])
        for (let i = 1; i <= 6; i++) {
            sim.step()
            const expected = i % 2 === 0 ? [1, 2] : [2, 1]
            expect([sim.get('a.q'), sim.get('b.q')]).toEqual(expected)
        }
    })

    test('a value advances exactly one register per cycle', () => {
        const sim = new Simulator(shiftChain())
        const regs = () => [sim.get('r1.q'), sim.get('r2.q'), sim.get('r3.q')]
        expect(regs()).toEqual([0, 0, 0])
        sim.step()
        expect(regs()).toEqual([7, 0, 0])
        sim.step()
        expect(regs()).toEqual([7, 7, 0])
        sim.step()
        expect(regs()).toEqual([7, 7, 7])
    })
})

describe('back', () => {
    test('canBack is false on a freshly built simulator', () => {
        const sim = new Simulator(pcCounter())
        expect(sim.canBack).toBe(false)
    })

    test('canBack is true after a step', () => {
        const sim = new Simulator(pcCounter())
        sim.step()
        expect(sim.canBack).toBe(true)
    })

    test('one step then back returns to the initial cycle', () => {
        const sim = new Simulator(pcCounter())
        sim.step()
        sim.back()
        expect(sim.cycle).toBe(0)
        expect(sim.get('pc.q')).toBe(0)
        // combinational outputs come back too, not just register state
        expect(sim.get('add.sum')).toBe(4)
        expect(sim.canBack).toBe(false)
    })

    test('back walks through every earlier cycle in order', () => {
        const sim = new Simulator(pcCounter())
        for (let i = 0; i < 10; i++) sim.step()
        for (let i = 9; i >= 0; i--) {
            sim.back()
            expect(sim.cycle).toBe(i)
            expect(sim.get('pc.q')).toBe(i * 4)
            expect(sim.get('add.sum')).toBe((i + 1) * 4)
        }
        expect(sim.canBack).toBe(false)
    })

    test('back throws at cycle 0 and leaves the simulator unchanged', () => {
        const sim = new Simulator(pcCounter())
        expect(() => sim.back()).toThrow()
        expect(sim.cycle).toBe(0)
        expect(sim.get('pc.q')).toBe(0)
        // still usable afterwards
        sim.step()
        expect(sim.get('pc.q')).toBe(4)
    })

    test('stepping after back recomputes the same future', () => {
        const sim = new Simulator(shiftChain())
        const regs = () => [sim.get('r1.q'), sim.get('r2.q'), sim.get('r3.q')]
        sim.step(); sim.step(); sim.step()
        sim.back(); sim.back()
        expect(sim.cycle).toBe(1)
        expect(regs()).toEqual([7, 0, 0])
        sim.step()
        expect(sim.cycle).toBe(2)
        expect(regs()).toEqual([7, 7, 0])
    })

    test('history stays consistent after stepping back and forth', () => {
        // back to 1, forward to 3, then all the way back: every cycle must match
        const sim = new Simulator(pcCounter())
        sim.step(); sim.step(); sim.step()
        sim.back(); sim.back()
        sim.step(); sim.step()
        for (let i = 2; i >= 0; i--) {
            sim.back()
            expect(sim.cycle).toBe(i)
            expect(sim.get('pc.q')).toBe(i * 4)
        }
        expect(sim.canBack).toBe(false)
    })

    test('back restores the state of every register together', () => {
        const sim = new Simulator(registerSwap())
        sim.step()                       // a=2, b=1
        sim.back()                       // a=1, b=2
        expect([sim.get('a.q'), sim.get('b.q')]).toEqual([1, 2])
        sim.step()                       // must swap again from the restored state
        expect([sim.get('a.q'), sim.get('b.q')]).toEqual([2, 1])
    })
})

describe('reset', () => {
    test('returns to cycle 0 with the initial values', () => {
        const sim = new Simulator(pcCounter())
        for (let i = 0; i < 10; i++) sim.step()
        sim.reset()
        expect(sim.cycle).toBe(0)
        expect(sim.get('pc.q')).toBe(0)
        expect(sim.get('add.sum')).toBe(4)
    })

    test('clears the history, so back is unavailable afterwards', () => {
        const sim = new Simulator(pcCounter())
        sim.step(); sim.step()
        sim.reset()
        expect(sim.canBack).toBe(false)
        expect(() => sim.back()).toThrow()
    })

    test('restores the state of every register, not just their outputs', () => {
        const sim = new Simulator(registerSwap())
        sim.step(); sim.step(); sim.step()  // a=2, b=1
        sim.reset()
        expect([sim.get('a.q'), sim.get('b.q')]).toEqual([1, 2])
        sim.step()                          // must swap from the restored state
        expect([sim.get('a.q'), sim.get('b.q')]).toEqual([2, 1])
    })

    test('stepping after reset matches a freshly built simulator', () => {
        const sim = new Simulator(shiftChain())
        const fresh = new Simulator(shiftChain())
        const regs = (s: Simulator) => [s.get('r1.q'), s.get('r2.q'), s.get('r3.q')]
        sim.step(); sim.step(); sim.step()
        sim.reset()
        for (let i = 0; i < 4; i++) {
            expect(regs(sim)).toEqual(regs(fresh))
            expect(sim.cycle).toBe(fresh.cycle)
            sim.step(); fresh.step()
        }
    })

    test('works repeatedly, with back still working between resets', () => {
        const sim = new Simulator(pcCounter())
        sim.step(); sim.step()
        sim.reset()
        sim.step(); sim.step(); sim.step()
        sim.back()
        expect(sim.get('pc.q')).toBe(8)
        sim.reset()
        expect(sim.cycle).toBe(0)
        expect(sim.get('pc.q')).toBe(0)
    })

    // Reset is a harmless button press at cycle 0 (fresh sim, or after backing
    // all the way), so the UI shouldn't have to disable it. Flip to toThrow()
    // if reset() is meant to throw here like back() does.
    test('is a no-op at cycle 0', () => {
        const sim = new Simulator(pcCounter())
        expect(() => sim.reset()).not.toThrow()
        expect(sim.cycle).toBe(0)
        expect(sim.get('pc.q')).toBe(0)

        sim.step()
        sim.back()
        expect(() => sim.reset()).not.toThrow()
        expect(sim.get('pc.q')).toBe(0)
    })
})

// pcCounter's PC is 4 * cycle, so every cycle has a distinct, predictable value.
// That lets these tests tell a correct history entry apart from one left over
// from an earlier lap of the history buffer. A small buffer keeps the cycle
// counts readable; one test checks the default size.
describe('history cap', () => {
    const CAP = 10
    const capped = (circuit: Circuit, cap = CAP) => new Simulator(circuit, cap)
    const stepN = (sim: Simulator, n: number) => { for (let i = 0; i < n; i++) sim.step() }

    // Backs once per cycle from the current cycle down to `to`, checking each one.
    const backTo = (sim: Simulator, to: number) => {
        for (let c = sim.cycle - 1; c >= to; c--) {
            expect(sim.canBack).toBe(true)
            sim.back()
            expect(sim.cycle).toBe(c)
            expect(sim.get('pc.q')).toBe(c * 4)
            expect(sim.get('add.sum')).toBe((c + 1) * 4)
        }
    }

    test('the default buffer holds 1000 cycles', () => {
        const sim = new Simulator(pcCounter())
        expect(sim.HISTORY_SIZE).toBe(1000)
        stepN(sim, 1005)
        backTo(sim, 5)
        expect(sim.canBack).toBe(false)
    })

    test('exactly CAP steps can all be undone back to cycle 0', () => {
        const sim = capped(pcCounter())
        stepN(sim, CAP)
        backTo(sim, 0)
        expect(sim.canBack).toBe(false)
    })

    test('past the cap, only the last CAP cycles can be undone', () => {
        const sim = capped(pcCounter())
        stepN(sim, CAP + 5)
        backTo(sim, 5)
        expect(sim.canBack).toBe(false)
    })

    test('back throws at the cap and leaves the simulator unchanged', () => {
        const sim = capped(pcCounter())
        stepN(sim, CAP + 5)
        backTo(sim, 5)
        expect(() => sim.back()).toThrow()
        expect(sim.cycle).toBe(5)
        expect(sim.get('pc.q')).toBe(20)
        // still steps forward normally from there
        sim.step()
        expect(sim.cycle).toBe(6)
        expect(sim.get('pc.q')).toBe(24)
    })

    test('a buffer of 1 allows exactly one back', () => {
        const sim = capped(pcCounter(), 1)
        stepN(sim, 5)
        backTo(sim, 4)
        expect(sim.canBack).toBe(false)
        expect(() => sim.back()).toThrow()
    })

    test('after wrapping the buffer (3x the cap), back serves the most recent cycles, not the first lap', () => {
        const sim = capped(pcCounter())
        stepN(sim, 3 * CAP)
        // cycles 29 down to 20; a stale earlier-lap entry would show pc < 4 * 2 * CAP
        backTo(sim, 2 * CAP)
        expect(sim.get('pc.q')).toBe(4 * 2 * CAP)
        expect(sim.canBack).toBe(false)
        expect(() => sim.back()).toThrow()
    })

    test('stepping forward after some backs earns undo budget back, up to the cap', () => {
        const sim = capped(pcCounter())
        stepN(sim, 25)            // can undo down to cycle 15
        backTo(sim, 23)           // 2 used, 8 left
        stepN(sim, 1)             // cycle 24, 9 left
        expect(sim.cycle).toBe(24)
        backTo(sim, 24 - 9)       // down to 15
        expect(sim.canBack).toBe(false)

        stepN(sim, 2 * CAP)       // plenty of steps: budget refills to exactly the cap
        const top = sim.cycle
        backTo(sim, top - CAP)
        expect(sim.canBack).toBe(false)
    })

    test('buffer slots reused after a back hold the new state, not the undone one', () => {
        const sim = capped(registerSwap())
        const regs = () => [sim.get('a.q'), sim.get('b.q')]
        stepN(sim, CAP + 1)       // odd cycle: a=2, b=1
        expect(regs()).toEqual([2, 1])
        sim.back()                // even cycle
        expect(regs()).toEqual([1, 2])
        sim.step()
        expect(regs()).toEqual([2, 1])
        sim.back()
        expect(regs()).toEqual([1, 2])
    })

    describe('reset beyond the cap', () => {
        test('returns to the true initial state after more steps than the cap', () => {
            const sim = capped(pcCounter())
            stepN(sim, 3 * CAP)
            sim.reset()
            expect(sim.cycle).toBe(0)
            expect(sim.get('pc.q')).toBe(0)
            expect(sim.get('add.sum')).toBe(4)
            expect(sim.canBack).toBe(false)
        })

        test('works after backing all the way to the cap', () => {
            const sim = capped(pcCounter())
            stepN(sim, CAP + 5)
            backTo(sim, 5)
            sim.reset()
            expect(sim.cycle).toBe(0)
            expect(sim.get('pc.q')).toBe(0)
            expect(sim.canBack).toBe(false)
        })

        test('restores register state after the cap, so the circuit behaves like new', () => {
            const sim = capped(registerSwap())
            stepN(sim, 2 * CAP + 1)   // a=2, b=1
            sim.reset()
            expect([sim.get('a.q'), sim.get('b.q')]).toEqual([1, 2])
            sim.step()
            expect([sim.get('a.q'), sim.get('b.q')]).toEqual([2, 1])
        })

        test('gives a full, correct history again after reset', () => {
            const sim = capped(pcCounter())
            stepN(sim, 3 * CAP)
            sim.reset()
            stepN(sim, CAP + 5)
            backTo(sim, 5)
            expect(sim.canBack).toBe(false)
        })

        test('a reset in the middle of backing does not leave old history usable', () => {
            const sim = capped(pcCounter())
            stepN(sim, 15)
            backTo(sim, 12)
            sim.reset()
            stepN(sim, 3)
            backTo(sim, 0)
            expect(sim.canBack).toBe(false)
            expect(() => sim.back()).toThrow()
        })
    })
})

describe('get', () => {
    test('returns the value on an output port', () => {
        const sim = new Simulator(pcCounter())
        expect(sim.get('add.sum')).toBe(4)
    })

    test('throws on a port that does not exist', () => {
        const sim = new Simulator(pcCounter())
        expect(() => sim.get('add.total')).toThrow(/no such port/)
        expect(() => sim.get('nope.out')).toThrow(/no such port/)
    })

    test('throws on an input port, pointing at its driver instead', () => {
        const sim = new Simulator(pcCounter())
        expect(() => sim.get('add.a')).toThrow(/is an input port/)
    })

    test('a register fed by a later component still builds (first settle reads undriven values as 0)', () => {
        // pc.d is driven by add.sum, which settles after pc on the very first pass
        expect(() => new Simulator(pcCounter())).not.toThrow()
    })
})

describe('inspect', () => {
    test('returns a register\'s state, following steps and backs', () => {
        const sim = new Simulator(pcCounter())
        expect(sim.inspect('pc')).toBe(0)
        sim.step(); sim.step()
        expect(sim.inspect('pc')).toBe(8)
        sim.back()
        expect(sim.inspect('pc')).toBe(4)
        sim.reset()
        expect(sim.inspect('pc')).toBe(0)
    })

    test('returns undefined for stateless components', () => {
        const sim = new Simulator(pcCounter())
        expect(sim.inspect('add')).toBeUndefined()
        expect(sim.inspect('four')).toBeUndefined()
    })

    test('throws on an unknown component id', () => {
        const sim = new Simulator(pcCounter())
        expect(() => sim.inspect('nope')).toThrow(/no such component/)
    })

    test('returns a copy: changing it does not affect the simulator', () => {
        const sim = new Simulator({
            version: 1,
            components: [
                { id: 'zero', type: 'Constant', params: { value: 0 } },
                { id: 'imem', type: 'InstrMem' },
            ],
            wires: [{ from: 'zero.out', to: 'imem.addr' }],
        })
        sim.load([0xAAAA])
        const mem = sim.inspect<Map<number, number>>('imem')!
        expect(mem).toEqual(new Map([[0, 0xAAAA]]))
        mem.set(0, 0xBBBB)
        expect(sim.inspect<Map<number, number>>('imem')!.get(0)).toBe(0xAAAA)
        expect(sim.get('imem.instr')).toBe(0xAAAA)
    })
})

describe('step is all or nothing', () => {
    // A counter whose value addresses a DataMem that reads every cycle: the read is
    // fine at 0 and misaligned at 1, so the second settle throws.
    const circuit = {
        version: 1 as const,
        components: [
            { id: 'pc', type: 'Register' },
            { id: 'one', type: 'Constant', params: { value: 1 } },
            { id: 'rd', type: 'Constant', params: { value: 1, width: 1 } },
            { id: 'add', type: 'Adder' },
            { id: 'dmem', type: 'DataMem' },
        ],
        wires: [
            { from: 'pc.q', to: 'add.a' },
            { from: 'one.out', to: 'add.b' },
            { from: 'add.sum', to: 'pc.d' },
            { from: 'pc.q', to: 'dmem.addr' },
            { from: 'rd.out', to: 'dmem.memRead' },
        ],
    }

    test('a throwing step leaves state, values, cycle and history unchanged', () => {
        const sim = new Simulator(circuit)
        expect(() => sim.step()).toThrow(/misaligned/)
        expect(sim.cycle).toBe(0)
        expect(sim.get('pc.q')).toBe(0)
        expect(sim.get('add.sum')).toBe(1)
        expect(sim.canBack).toBe(false)
        expect(() => sim.step()).toThrow(/misaligned/)   // and it fails the same way again
    })
})

describe('set (hand-set inputs)', () => {
    // pc + 4, or pc + 8 when the switch is on
    const switched = (): Circuit => ({
        version: 1,
        components: [
            { id: 'pc', type: 'Register' },
            { id: 'four', type: 'Constant', params: { value: 4 } },
            { id: 'eight', type: 'Constant', params: { value: 8 } },
            { id: 'add4', type: 'Adder' },
            { id: 'add8', type: 'Adder' },
            { id: 'sw', type: 'SwitchBank', params: { signals: { sel: 1 } } },
            { id: 'mux', type: 'Mux2' },
        ],
        wires: [
            { from: 'pc.q', to: 'add4.a' }, { from: 'four.out', to: 'add4.b' },
            { from: 'pc.q', to: 'add8.a' }, { from: 'eight.out', to: 'add8.b' },
            { from: 'add4.sum', to: 'mux.a' }, { from: 'add8.sum', to: 'mux.b' },
            { from: 'sw.sel', to: 'mux.sel' }, { from: 'mux.out', to: 'pc.d' },
        ],
    })

    test('settles at once, without a clock edge', () => {
        const sim = new Simulator(switched())
        sim.set('sw', 'sel', 1)
        expect(sim.cycle).toBe(0)
        expect(sim.get('pc.q')).toBe(0)
        expect(sim.get('mux.out')).toBe(8)
    })

    test('Back restores the switch as it was on that cycle', () => {
        const sim = new Simulator(switched())
        sim.step()                       // pc = 4, sel = 0
        sim.set('sw', 'sel', 1)
        sim.step()                       // pc = 12
        expect(sim.get('pc.q')).toBe(12)
        sim.back()
        expect(sim.get('pc.q')).toBe(4)
        expect(sim.get('sw.sel')).toBe(1)   // set before that step
        sim.back()
        expect(sim.get('sw.sel')).toBe(0)
    })

    test('Reset goes to cycle 0 but keeps the switches', () => {
        const sim = new Simulator(switched())
        sim.step()
        sim.set('sw', 'sel', 1)
        sim.reset()
        expect(sim.get('pc.q')).toBe(0)
        expect(sim.get('sw.sel')).toBe(1)
        expect(sim.get('mux.out')).toBe(8)
    })

    test('throws for a component that cannot be set, or one that does not exist', () => {
        const sim = new Simulator(switched())
        expect(() => sim.set('pc', 'q', 1)).toThrow(/can't be set/)
        expect(() => sim.set('nope', 'sel', 1)).toThrow(/no such component/)
    })
})

describe('params', () => {
    const one = (params: Record<string, any>) => ({ version: 1 as const, wires: [], components: [{ id: 'rs', type: 'Slice', params }] })

    test('a param the type does not declare is an error naming the ones it does', () => {
        expect(() => new Simulator(one({ high: 25 }))).toThrow('Slice "rs": unknown param "high" (takes width, hi, lo)')
    })

    test('declared params are fine, and a type with none says so', () => {
        expect(() => new Simulator(one({ hi: 25, lo: 21 }))).not.toThrow()
        expect(() => new Simulator({ version: 1, wires: [], components: [{ id: 'ac', type: 'AluControl', params: { x: 1 } }] }))
            .toThrow('AluControl "ac": unknown param "x" (takes no params)')
    })
})
