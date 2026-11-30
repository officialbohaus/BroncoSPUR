import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// Instruction memory: read-only during simulation, filled by Simulator.load().
// State is a sparse Map of byte address -> 32-bit word; unloaded addresses read as 0.
// Only word-aligned reads are allowed (see Decisions/Simulation Semantics).
export const instrMem = (): ComponentDef<Map<number, number>> => ({
    inputs: [{ name: 'addr', width: 32 }],
    outputs: [{ name: 'instr', width: 32 }],
    combInputs: ['addr'],
    initState: () => new Map(),
    evaluate: ({ addr }, mem) => {
        if (addr % 4 !== 0)
            throw new Error(`InstrMem: misaligned address 0x${addr.toString(16)}`)
        return { instr: mem.get(addr) ?? 0 }
    },
    load: (words, base) => new Map(words.map((w, i) => [base + 4 * i, trunc(w, 32)])),
})

const hex = (n: number) => `0x${n.toString(16)}`

// Register file: 32 registers of 32 bits. Two combinational read ports, one write
// port that writes on the clock edge when `regWrite` is 1. `$0` always reads 0,
// and a read in the same cycle as a write returns the old value
// (see Decisions/Simulation Semantics).
// Param `init`: starting values, { [register number]: value }. `$0` stays 0.
type RegFileParams = { init?: Record<number, number> }

export const regFile = ({ init = {} }: RegFileParams = {}): ComponentDef<number[]> => {
    for (const r of Object.keys(init).map(Number))
        if (!Number.isInteger(r) || r < 0 || r > 31)
            throw new Error(`RegFile: init has register ${r}, which isn't 0–31`)
    return {
        inputs: [
            { name: 'readReg1', width: 5 }, { name: 'readReg2', width: 5 },
            { name: 'writeReg', width: 5 }, { name: 'writeData', width: 32 },
            { name: 'regWrite', width: 1 },
        ],
        outputs: [{ name: 'readData1', width: 32 }, { name: 'readData2', width: 32 }],
        // The write inputs only matter on the clock edge.
        combInputs: ['readReg1', 'readReg2'],
        initState: () => Array.from({ length: 32 }, (_, r) => r === 0 ? 0 : trunc(init[r] ?? 0, 32)),
        evaluate: ({ readReg1, readReg2 }, regs) => ({ readData1: regs[readReg1], readData2: regs[readReg2] }),
        clock: ({ writeReg, writeData, regWrite }, regs) => {
            if (!regWrite || writeReg === 0) return regs
            const next = [...regs]
            next[writeReg] = writeData
            return next
        },
    }
}

// Data memory: a sparse Map of byte address -> 32-bit word, like InstrMem. Reads
// are combinational and only happen while `memRead` is 1 (readData is 0 otherwise);
// writes happen on the clock edge while `memWrite` is 1. A misaligned address is
// an error only while reading or writing: for R-type instructions the ALU result
// still reaches `addr` and can be anything.
// Param `init`: starting contents, { [byte address]: word }, word-aligned.
type DataMemParams = { init?: Record<number, number> }

export const dataMem = ({ init = {} }: DataMemParams = {}): ComponentDef<Map<number, number>> => {
    const start = Object.entries(init).map(([a, w]) => [Number(a), trunc(w, 32)] as [number, number])
    for (const [addr] of start)
        if (!Number.isInteger(addr) || addr < 0 || addr % 4 !== 0)
            throw new Error(`DataMem: init address ${addr} isn't a word-aligned byte address`)
    const aligned = (addr: number, what: string) => {
        if (addr % 4 !== 0) throw new Error(`DataMem: misaligned ${what} at address ${hex(addr)}`)
    }
    return {
        inputs: [
            { name: 'addr', width: 32 }, { name: 'writeData', width: 32 },
            { name: 'memRead', width: 1 }, { name: 'memWrite', width: 1 },
        ],
        outputs: [{ name: 'readData', width: 32 }],
        combInputs: ['addr', 'memRead'],
        initState: () => new Map(start),
        evaluate: ({ addr, memRead }, mem) => {
            if (!memRead) return { readData: 0 }
            aligned(addr, 'read')
            return { readData: mem.get(addr) ?? 0 }
        },
        clock: ({ addr, writeData, memWrite }, mem) => {
            if (!memWrite) return mem
            aligned(addr, 'write')
            return new Map(mem).set(addr, writeData)
        },
    }
}
