import { describe, expect, test } from 'vitest'
import type { Cycle } from '#src/sim/cycle.ts'
import { Simulator } from '#src/sim/simulator.ts'
import { mips } from '#src/templates/mips.ts'
import { demo } from '#src/templates/programs.ts'
import { stub } from '#src/templates/stub.ts'
import type { Field } from '#src/sim/tools/disassembler.ts'
import { sliceFor, traceFields, type FieldTrace, type TraceGroup } from '#src/ui/tracing/fieldTrace.ts'

// The app always asks for traces together (traceFields); one trace as sets reads more clearly in these tests.
/** One trace on its own (a mnemonic is opcode, plus funct for R-type), as sets. */
function fieldTrace(cycle: Cycle, fields: readonly Field[]): FieldTrace {
    const t = traceFields(cycle, [{ key: fields[0], fields }])
    return { slices: new Set(t.slices.keys()), wires: new Set(t.wires.keys()), ports: new Set(t.ports.keys()), ends: new Set(t.ends.keys()) }
}

/** The MIPS template running the Demo program, at cycle `n`. */
function demoAt(n: number): Cycle {
    const sim = new Simulator(mips)
    let cycle = sim.start(demo.words)
    while (cycle.number < n) cycle = sim.step(cycle)
    return cycle
}

// Demo: 0 addi, 2 add, 3 lw, 4 beq (taken), 7 sw.
function at(cycle: number) {
    const now = demoAt(cycle)
    return (...fields: Field[]) => fieldTrace(now, fields)
}

function groupsAt(cycle: number) {
    const now = demoAt(cycle)
    return (...groups: TraceGroup[]) => traceFields(now, groups)
}
const g = (key: Field, ...more: Field[]): TraceGroup => ({ key, fields: [key, ...more] })
const sorted = (s: ReadonlySet<string>) => [...s].sort()

describe('sliceFor', () => {
    test('finds each field\'s Slice by its bits', () => {
        expect(['opcode', 'rs', 'rt', 'rd', 'imm', 'funct'].map(f => sliceFor(mips, f as Field)))
            .toEqual(['opcode', 'rs', 'rt', 'rd', 'imm', 'funct'])
    })

    test('nothing without an InstrMem', () => {
        expect(sliceFor(stub, 'rs')).toBeUndefined()
    })
})

describe('fieldTrace', () => {
    test('add: rs and rt go on through the ALU to the register write, rd to the register number', () => {
        const trace = at(2)
        expect(sorted(trace('rs').ends)).toEqual(['regs.writeData'])
        expect(sorted(trace('rs').wires)).toEqual(['alu.a', 'memToRegMux.a', 'regs.readReg1', 'regs.writeData'])
        expect(sorted(trace('rt').ends)).toEqual(['regs.writeData'])
        expect(sorted(trace('rt').wires)).toEqual(['alu.b', 'aluSrcMux.a', 'memToRegMux.a', 'regs.readReg2', 'regs.writeData'])
        expect(sorted(trace('rd').ends)).toEqual(['regs.writeReg'])
    })

    test('addi: rt is the destination, and imm reaches the ALU through the sign extender and mux', () => {
        const trace = at(0)
        expect(sorted(trace('rt').ends)).toEqual(['regs.writeReg'])
        expect(sorted(trace('rt').wires)).not.toContain('regs.readReg2')   // read, but not used
        expect(sorted(trace('imm').wires)).toEqual(['alu.b', 'aluSrcMux.b', 'memToRegMux.a', 'regs.writeData', 'signExt.in'])
        expect(sorted(trace('imm').ends)).toEqual(['regs.writeData'])
    })

    test('beq: imm goes through the branch adder to the PC', () => {
        const trace = at(4)('imm')
        expect(trace.wires).toContain('branchAdd.b')
        expect(sorted(trace.ends)).toEqual(['pc.d'])
    })

    test('sw: rt is the value stored', () => {
        expect(sorted(at(7)('rt').ends)).toEqual(['dmem.writeData'])
    })

    test('the mnemonic runs through Control to the ports its signals drive', () => {
        const trace = at(2)('opcode', 'funct')
        expect(trace.ports).toContain('control.RegWrite')
        expect(trace.ends).toContain('regs.regWrite')
        expect(trace.ends).toContain('regDstMux.sel')
        // funct and ALUOp meet at AluControl and go on together to the ALU's op.
        expect(trace.ports).toContain('aluControl.op')
        expect(trace.ends).toContain('alu.op')
        expect(trace.ends).not.toContain('aluControl.funct')
    })

    test('the trace starts at the field\'s Slice', () => {
        expect(sorted(at(2)('rs').slices)).toEqual(['rs'])
    })
})

describe('traceFields: several traces together', () => {
    test('are kept with their cycle: asking about another cycle first makes no difference', () => {
        const a = demoAt(2), b = demoAt(3)
        const first = traceFields(a, [g('rs')])
        traceFields(b, [g('rs')])
        expect(traceFields(a, [g('rs')])).toBe(first)
        expect(traceFields(a, [g('rt')])).not.toBe(first)
    })

    test('add: rs and rt meet at the ALU and go on together to the register write', () => {
        const t = groupsAt(2)(g('rs'), g('rt'))
        expect(t.wires.get('alu.a')).toEqual(['rs'])
        expect(t.wires.get('alu.b')).toEqual(['rt'])
        expect(t.ports.get('alu.out')).toEqual(['rs', 'rt'])
        expect(t.wires.get('regs.writeData')).toEqual(['rs', 'rt'])
        expect(t.ends.get('regs.writeData')).toEqual(['rs', 'rt'])
        expect(t.ends.has('alu.a')).toBe(false)
        expect(t.ends.has('alu.b')).toBe(false)
    })

    test('lw: rs and imm make the address, which goes on as the loaded word, like a register number into the register file', () => {
        const t = groupsAt(3)(g('rs'), g('imm'))
        expect(t.wires.get('dmem.addr')).toEqual(['rs', 'imm'])
        expect(t.ports.get('dmem.readData')).toEqual(['rs', 'imm'])
        expect([...t.ends]).toEqual([['regs.writeData', ['rs', 'imm']]])
    })

    test('a control input does not pass its key on: the mnemonic stops at the mux', () => {
        const t = groupsAt(2)(g('opcode', 'funct'), g('rt'))
        expect(t.ports.get('aluSrcMux.out')).toEqual(['rt'])
        expect(t.ends.get('aluSrcMux.sel')).toEqual(['opcode'])
    })

    test('a trace that meets an untraced value goes on with it as other', () => {
        const t = groupsAt(2)(g('rs'), g('rd'))
        expect(t.wires.get('alu.a')).toEqual(['rs'])
        expect(t.ports.get('alu.out')).toEqual(['rs', 'other'])
        expect(t.ends.get('regs.writeData')).toEqual(['rs', 'other'])
        expect(t.ends.has('alu.a')).toBe(false)
        expect(t.ends.get('regs.writeReg')).toEqual(['rd'])
    })

    test('other is only for what stays untraced: rs and rt meeting at the ALU carry no other', () => {
        const t = groupsAt(2)(g('rs'), g('rt'))
        expect(t.ports.get('alu.out')).toEqual(['rs', 'rt'])
        expect([...t.ports.values()].flat()).not.toContain('other')
    })

    test('Slices are listed with the key that starts from them', () => {
        const t = groupsAt(2)(g('opcode', 'funct'), g('rs'))
        expect(t.slices.get('funct')).toEqual(['opcode'])
        expect(t.slices.get('rs')).toEqual(['rs'])
    })
})
