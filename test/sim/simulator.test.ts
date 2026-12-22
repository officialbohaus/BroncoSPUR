import { describe, expect, test } from "vitest"
import { checkCircuit, CircuitError } from '#src/sim/checkCircuit.ts'
import type { Cycle } from '#src/sim/cycle.ts'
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
        let cycle = sim.start()
        for (let i = 0; i < 25; i++) {
            expect(cycle.get('pc.q')).toBe(i * 4)
            expect(cycle.get('add.sum')).toBe((i + 1) * 4)
            expect(cycle.number).toBe(i)
            cycle = sim.step(cycle)
        }
    })

    test('PC implementation with ALU', () => {
        const sim = new Simulator(pcCounterALU())
        let cycle = sim.start()
        for (let i = 0; i < 25; i++) {
            expect(cycle.get('pc.q')).toBe(i * 4)
            expect(cycle.get('alu.out')).toBe((i + 1) * 4)
            expect(cycle.number).toBe(i)
            cycle = sim.step(cycle)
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
        let cycle = sim.start()
        expect([cycle.get('a.q'), cycle.get('b.q')]).toEqual([1, 2])
        for (let i = 1; i <= 6; i++) {
            cycle = sim.step(cycle)
            const expected = i % 2 === 0 ? [1, 2] : [2, 1]
            expect([cycle.get('a.q'), cycle.get('b.q')]).toEqual(expected)
        }
    })

    test('a value advances exactly one register per cycle', () => {
        const sim = new Simulator(shiftChain())
        let cycle = sim.start()
        const regs = () => [cycle.get('r1.q'), cycle.get('r2.q'), cycle.get('r3.q')]
        expect(regs()).toEqual([0, 0, 0])
        cycle = sim.step(cycle)
        expect(regs()).toEqual([7, 0, 0])
        cycle = sim.step(cycle)
        expect(regs()).toEqual([7, 7, 0])
        cycle = sim.step(cycle)
        expect(regs()).toEqual([7, 7, 7])
    })
})

describe('reset', () => {
    test('returns to cycle 0 with the initial values', () => {
        const sim = new Simulator(pcCounter())
        let cycle = sim.start()
        for (let i = 0; i < 10; i++) cycle = sim.step(cycle)
        cycle = sim.reset(sim.start(), cycle)
        expect(cycle.number).toBe(0)
        expect(cycle.get('pc.q')).toBe(0)
        expect(cycle.get('add.sum')).toBe(4)
    })

    test('restores the state of every register, not just their outputs', () => {
        const sim = new Simulator(registerSwap())
        let cycle = sim.start()
        cycle = sim.step(cycle); cycle = sim.step(cycle); cycle = sim.step(cycle)  // a=2, b=1
        cycle = sim.reset(sim.start(), cycle)
        expect([cycle.get('a.q'), cycle.get('b.q')]).toEqual([1, 2])
        cycle = sim.step(cycle)                          // must swap from the restored state
        expect([cycle.get('a.q'), cycle.get('b.q')]).toEqual([2, 1])
    })

    test('stepping after reset matches a freshly built simulator', () => {
        const sim = new Simulator(shiftChain())
        const regs = (c: Cycle) => [c.get('r1.q'), c.get('r2.q'), c.get('r3.q')]
        const first = sim.start()
        let cycle = sim.reset(first, sim.step(sim.step(sim.step(first))))
        let fresh = new Simulator(shiftChain()).start()
        for (let i = 0; i < 4; i++) {
            expect(regs(cycle)).toEqual(regs(fresh))
            expect(cycle.number).toBe(fresh.number)
            cycle = sim.step(cycle)
            fresh = sim.step(fresh)
        }
    })

    test('changes nothing at cycle 0', () => {
        const sim = new Simulator(pcCounter())
        const first = sim.start()
        const again = sim.reset(first, first)
        expect(again.number).toBe(0)
        expect(again.values).toEqual(first.values)
    })
})

describe('get', () => {
    test('returns the value on an output port', () => {
        const sim = new Simulator(pcCounter())
        const cycle = sim.start()
        expect(cycle.get('add.sum')).toBe(4)
    })

    test('throws on a port that does not exist', () => {
        const sim = new Simulator(pcCounter())
        const cycle = sim.start()
        expect(() => cycle.get('add.total')).toThrow(/no such port/)
        expect(() => cycle.get('nope.out')).toThrow(/no such port/)
    })

    test('throws on an input port, pointing at input() instead', () => {
        const sim = new Simulator(pcCounter())
        const cycle = sim.start()
        expect(() => cycle.get('add.a')).toThrow(/is an input port/)
    })

    test('a register fed by a later component still builds (first settle reads undriven values as 0)', () => {
        // pc.d is driven by add.sum, which settles after pc on the very first pass
        expect(() => new Simulator(pcCounter()).start()).not.toThrow()
    })
})

describe('input', () => {
    test('returns the value of the output that drives it', () => {
        const cycle = new Simulator(pcCounter()).start()
        expect(cycle.input('add.b')).toBe(4)
        expect(cycle.input('pc.d')).toBe(4)
    })

    test('is undefined when nothing is wired to it', () => {
        const cycle = new Simulator({ version: 1, wires: [], components: [{ id: 'add', type: 'Adder' }] }).start()
        expect(cycle.input('add.a')).toBeUndefined()
    })

    test('throws on an output port, and on one that does not exist', () => {
        const cycle = new Simulator(pcCounter()).start()
        expect(() => cycle.input('add.sum')).toThrow(/is an output port/)
        expect(() => cycle.input('add.c')).toThrow(/no such port/)
    })
})

describe('inputs', () => {
    test('gives all of a component\'s inputs by name', () => {
        const cycle = new Simulator(pcCounter()).start()
        expect(cycle.inputs('add')).toEqual({ a: 0, b: 4 })
        expect(cycle.inputs('pc')).toEqual({ d: 4 })
    })

    test('an input with nothing wired to it is 0, as the component reads it', () => {
        const cycle = new Simulator({ version: 1, wires: [], components: [{ id: 'add', type: 'Adder' }] }).start()
        expect(cycle.inputs('add')).toEqual({ a: 0, b: 0 })
    })

    test('is empty for a component without inputs, and throws for one that does not exist', () => {
        const cycle = new Simulator({ version: 1, wires: [], components: [{ id: 'k', type: 'Constant' }] }).start()
        expect(cycle.inputs('k')).toEqual({})
        expect(() => cycle.inputs('nope')).toThrow(/no such component/)
    })
})

describe('inspect', () => {
    test('returns a register\'s state on that cycle', () => {
        const sim = new Simulator(pcCounter())
        const first = sim.start()
        const third = sim.step(sim.step(first))
        expect(third.inspect('pc')).toBe(8)
        expect(first.inspect('pc')).toBe(0)
    })

    test('returns undefined for stateless components', () => {
        const sim = new Simulator(pcCounter())
        const cycle = sim.start()
        expect(cycle.inspect('add')).toBeUndefined()
        expect(cycle.inspect('four')).toBeUndefined()
    })

    test('throws on an unknown component id', () => {
        const sim = new Simulator(pcCounter())
        const cycle = sim.start()
        expect(() => cycle.inspect('nope')).toThrow(/no such component/)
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

    test('a throwing step leaves the cycle it was given unchanged', () => {
        const sim = new Simulator(circuit)
        const cycle = sim.start()
        expect(() => sim.step(cycle)).toThrow(/misaligned/)
        expect(cycle.number).toBe(0)
        expect(cycle.get('pc.q')).toBe(0)
        expect(cycle.get('add.sum')).toBe(1)
        expect(() => sim.step(cycle)).toThrow(/misaligned/)   // and it fails the same way again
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
        let cycle = sim.start()
        cycle = sim.set(cycle, 'sw', 'sel', 1)
        expect(cycle.number).toBe(0)
        expect(cycle.get('pc.q')).toBe(0)
        expect(cycle.get('mux.out')).toBe(8)
    })

    test('Reset goes to cycle 0 but keeps the switches', () => {
        const sim = new Simulator(switched())
        let cycle = sim.start()
        cycle = sim.step(cycle)
        cycle = sim.set(cycle, 'sw', 'sel', 1)
        cycle = sim.reset(sim.start(), cycle)
        expect(cycle.get('pc.q')).toBe(0)
        expect(cycle.get('sw.sel')).toBe(1)
        expect(cycle.get('mux.out')).toBe(8)
    })

    test('throws for a component that cannot be set, or one that does not exist', () => {
        const sim = new Simulator(switched())
        const cycle = sim.start()
        expect(() => sim.set(cycle, 'pc', 'q', 1)).toThrow(/can't be set/)
        expect(() => sim.set(cycle, 'nope', 'sel', 1)).toThrow(/no such component/)
    })
})

describe('params', () => {
    const one = (params: Record<string, any>) => ({ version: 1 as const, wires: [], components: [{ id: 'rs', type: 'Slice', params }] })

    test('a param the type does not declare is an error naming the ones it does', () => {
        expect(() => new Simulator(one({ high: 25 }))).toThrow('"rs" (Slice) has no setting called "high". It takes width, hi, lo.')
    })

    test('declared params are fine, and a type with none says so', () => {
        expect(() => new Simulator(one({ hi: 25, lo: 21 }))).not.toThrow()
        expect(() => new Simulator({ version: 1, wires: [], components: [{ id: 'ac', type: 'AluControl', params: { x: 1 } }] }))
            .toThrow('"ac" (AluControl) has no setting called "x". It takes no settings.')
    })
})

describe('a circuit with problems', () => {
    test('is refused with one CircuitError that lists them all', () => {
        const broken: Circuit = {
            version: 1,
            components: [{ id: 'a', type: 'Flux' }, { id: 'b', type: 'Register', params: { w: 1 } }],
            wires: [],
        }
        let thrown: unknown
        try { new Simulator(broken) } catch (e) { thrown = e }
        expect(thrown).toBeInstanceOf(CircuitError)
        expect((thrown as CircuitError).problems).toEqual(checkCircuit(broken))
        expect((thrown as CircuitError).message.split('\n')).toHaveLength(2)
    })

    test('still builds and steps when they are only warnings', () => {
        const circuit: Circuit = { version: 1, wires: [], components: [{ id: 'r', type: 'Register', params: { initial: 5 } }] }
        expect(checkCircuit(circuit).map(p => p.severity)).toEqual(['warning'])
        const sim = new Simulator(circuit)
        expect(sim.step(sim.start()).get('r.q')).toBe(0)
    })
})
