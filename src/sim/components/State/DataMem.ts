import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

const hex = (n: number) => `0x${n.toString(16)}`

/**
 * Data memory: a sparse store of 32-bit words at byte addresses, which `lw` reads and `sw`
 * writes.
 *
 * @param [init={}] Starting contents by byte address, e.g. `{ 0x0: 8, 0x4: 3 }`. Addresses
 *    must be word-aligned, or it throws.
 * @port addr A byte address, from the ALU.
 * @port writeData The word stored (the `rt` register, for `sw`).
 * @port memRead 1 to read.
 * @port memWrite 1 to write on the clock edge.
 * @port readData The word at `addr` while `memRead` is 1 (0 where nothing is stored), and
 *    0 otherwise.
 * @behavior Reads are combinational and only happen while `memRead` is 1. On the clock
 *    edge, if `memWrite` is 1, the word at `addr` becomes `writeData`. A misaligned
 *    address throws only while reading or writing (`DataMem: misaligned read at address
 *    0x…`): for R-type instructions the ALU result still reaches `addr`, and can be
 *    anything.
 * @example { id: 'dmem', type: 'DataMem', params: { init: { 0x0: 8 } } }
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
        outputUses: (_output, { memRead }) => memRead ? ['memRead', 'addr'] : ['memRead'],
        clockUses: ({ memWrite }) => memWrite ? ['memWrite', 'addr', 'writeData'] : ['memWrite'],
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
