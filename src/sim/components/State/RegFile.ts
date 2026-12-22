import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * The register file: 32 registers of 32 bits, with two read ports and one write port.
 *
 * @param [init={}] Starting values by register number, e.g. `{ 29: 0x7FFC }`. Registers
 *    not listed start at 0, and `$0` stays 0 whatever is given. A number outside 0–31
 *    throws.
 * @port readReg1 The number of the first register read (`rs`).
 * @port readReg2 The number of the second register read (`rt`).
 * @port writeReg The number of the register written (`rt` or `rd`, chosen by `RegDst`).
 * @port writeData The value written.
 * @port regWrite 1 to write on the clock edge.
 * @port readData1 The value of register `readReg1`.
 * @port readData2 The value of register `readReg2`.
 * @behavior Reads are combinational. On the clock edge, if `regWrite` is 1, register
 *    `writeReg` becomes `writeData`. Writes to `$0` are ignored, so it always reads 0. A
 *    read in the same cycle as a write returns the old value: the write lands on the edge.
 * @example { id: 'regs', type: 'RegFile', params: { init: { 8: 5, 9: 7 } } }
 */
export default ({ init = {} }: { init?: Record<number, number> } = {}): ComponentDef<number[]> => {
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
        outputUses: output => [output === 'readData1' ? 'readReg1' : 'readReg2'],
        // A write to $0 counts as a write, though it's ignored: the instruction still sends the value here.
        clockUses: ({ regWrite }) => regWrite ? ['regWrite', 'writeReg', 'writeData'] : ['regWrite'],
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
