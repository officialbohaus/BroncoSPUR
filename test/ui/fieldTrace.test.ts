import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import { mips } from '#src/presets/mips.ts'
import { demo } from '#src/presets/programs.ts'
import { stub } from '#src/presets/stub.ts'
import type { Field } from '#src/sim/tools/disassembler.ts'
import { fieldTrace, sliceFor, traceFields, type TraceGroup } from '#src/ui/fieldTrace.ts'

// Demo: 0 addi, 2 add, 3 lw, 4 beq (taken), 7 sw.
function at(cycle: number) {
    const sim = new Simulator(mips)
    sim.load(demo.words)
    for (let i = 0; i < cycle; i++) sim.step()
    // A fresh version per call, so the activity cache never mixes cycles.
    const version = Math.random()
    return (...fields: Field[]) => fieldTrace(mips, sim, version, fields)
}

function groupsAt(cycle: number) {
    const sim = new Simulator(mips)
    sim.load(demo.words)
    for (let i = 0; i < cycle; i++) sim.step()
    const version = Math.random()
    return (...groups: TraceGroup[]) => traceFields(mips, sim, version, groups)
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
    test('add: rs, rt and rd stop where the ALU combines them, or at the register write', () => {
        const trace = at(2)
        expect(sorted(trace('rs').ends)).toEqual(['alu.a'])
        expect(sorted(trace('rs').wires)).toEqual(['alu.a', 'regs.readReg1'])
        expect(sorted(trace('rt').ends)).toEqual(['alu.b'])
        expect(sorted(trace('rt').wires)).toEqual(['alu.b', 'aluSrcMux.a', 'regs.readReg2'])
        expect(sorted(trace('rd').ends)).toEqual(['regs.writeReg'])
    })

    test('addi: rt is the destination, and imm reaches the ALU through the sign extender and mux', () => {
        const trace = at(0)
        expect(sorted(trace('rt').ends)).toEqual(['regs.writeReg'])
        expect(sorted(trace('rt').wires)).not.toContain('regs.readReg2')   // read, but not used
        expect(sorted(trace('imm').wires)).toEqual(['alu.b', 'aluSrcMux.b', 'signExt.in'])
        expect(sorted(trace('imm').ends)).toEqual(['alu.b'])
    })

    test('beq: imm goes to the branch adder', () => {
        expect(sorted(at(4)('imm').ends)).toEqual(['branchAdd.b'])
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

    test('a single trace in a group of several still stops where it meets an untraced value', () => {
        const t = groupsAt(2)(g('rs'), g('rd'))
        expect(t.ends.get('alu.a')).toEqual(['rs'])
        expect(t.ends.get('regs.writeReg')).toEqual(['rd'])
    })

    test('Slices are listed with the key that starts from them', () => {
        const t = groupsAt(2)(g('opcode', 'funct'), g('rs'))
        expect(t.slices.get('funct')).toEqual(['opcode'])
        expect(t.slices.get('rs')).toEqual(['rs'])
    })
})
