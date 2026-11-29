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
