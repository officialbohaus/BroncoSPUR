import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * Register file: 32 registers of 32 bits. Two combinational read ports, one write
 * port that writes on the clock edge when `regWrite` is 1. `$0` always reads 0,
 * and a read in the same cycle as a write returns the old value
 * (see Decisions/Simulation Semantics).
 * Param `init`: starting values, { [register number]: value }. `$0` stays 0.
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
