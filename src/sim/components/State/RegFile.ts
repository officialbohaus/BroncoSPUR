import { trunc } from "#src/sim/bits.ts"
import { component, map } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @behavior Reads are combinational. On the clock edge, if `regWrite` is 1, register
 *    `writeReg` becomes `writeData`. Writes to `$0` are ignored, so it always reads 0. A
 *    read in the same cycle as a write returns the old value: the write lands on the edge.
 * @example { id: 'regs', type: 'RegFile', params: { init: { 8: 5, 9: 7 } } }
 */
export default component({
    summary: 'The register file: 32 registers of 32 bits, with two read ports and one write port.',
    params: {
        init: map<Record<number, number>>('Starting values by register number, e.g. `{ 29: 0x7FFC }`. Registers not listed ' +
            'start at 0, and `$0` stays 0 whatever is given.', { default: {}, keys: { min: 0, max: 31 } }),
    },
    build: ({ init }): ComponentDef<number[]> => ({
        inputs: [
            { name: 'readReg1', width: 5, about: 'The number of the first register read (`rs`).' },
            { name: 'readReg2', width: 5, about: 'The number of the second register read (`rt`).' },
            { name: 'writeReg', width: 5, about: 'The number of the register written (`rt` or `rd`, chosen by `RegDst`).' },
            { name: 'writeData', width: 32, about: 'The value written.' },
            { name: 'regWrite', width: 1, about: '1 to write on the clock edge.' },
        ],
        outputs: [
            { name: 'readData1', width: 32, about: 'The value of register `readReg1`.' },
            { name: 'readData2', width: 32, about: 'The value of register `readReg2`.' },
        ],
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
    }),
})
