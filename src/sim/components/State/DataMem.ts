import { trunc } from "#src/sim/bits.ts"
import { component, map } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

const hex = (n: number) => `0x${n.toString(16)}`

/**
 * @behavior Reads are combinational and only happen while `memRead` is 1. On the clock
 *    edge, if `memWrite` is 1, the word at `addr` becomes `writeData`. A misaligned
 *    address throws only while reading or writing (`DataMem: misaligned read at address
 *    0x…`): for R-type instructions the ALU result still reaches `addr`, and can be
 *    anything.
 * @example { id: 'dmem', type: 'DataMem', params: { init: { 0x0: 8 } } }
 */
export default component({
    summary: 'Data memory: a sparse store of 32-bit words at byte addresses, which `lw` reads and `sw` writes.',
    params: {
        init: map<Record<number, number>>('Starting contents by byte address, e.g. `{ 0x0: 8, 0x4: 3 }`. Addresses must be ' +
            'word-aligned.', { default: {}, keys: { min: 0, max: 0xFFFF_FFFC, step: 4 } }),
    },
    build: ({ init }): ComponentDef<Map<number, number>> => {
        const start = Object.entries(init).map(([a, w]) => [Number(a), trunc(w, 32)] as [number, number])
        const aligned = (addr: number, what: string) => {
            if (addr % 4 !== 0) throw new Error(`DataMem: misaligned ${what} at address ${hex(addr)}`)
        }
        return {
            inputs: [
                { name: 'addr', width: 32, about: 'A byte address, from the ALU.' },
                { name: 'writeData', width: 32, about: 'The word stored (the `rt` register, for `sw`).' },
                { name: 'memRead', width: 1, about: '1 to read.' },
                { name: 'memWrite', width: 1, about: '1 to write on the clock edge.' },
            ],
            outputs: [
                { name: 'readData', width: 32, about: 'The word at `addr` while `memRead` is 1 (0 where nothing is stored), and 0 otherwise.' },
            ],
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
    },
})
