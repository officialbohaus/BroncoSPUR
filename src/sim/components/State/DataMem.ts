import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

const hex = (n: number) => `0x${n.toString(16)}`

/**
 * Data memory: a sparse Map of byte address -> 32-bit word, like InstrMem. Reads
 * are combinational and only happen while `memRead` is 1 (readData is 0 otherwise);
 * writes happen on the clock edge while `memWrite` is 1. A misaligned address is
 * an error only while reading or writing: for R-type instructions the ALU result
 * still reaches `addr` and can be anything.
 * Param `init`: starting contents, { [byte address]: word }, word-aligned.
 */
export default ({ init = {} }: { init?: Record<number, number> } = {}): ComponentDef<Map<number, number>> => {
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
