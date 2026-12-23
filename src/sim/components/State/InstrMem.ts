import { trunc } from "#src/sim/bits.ts"
import { component } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @behavior Its state is a sparse map of byte address → word, empty until
 *    `Simulator.start(words, base)` (the header's program selector) puts word `i` at `base
 *    + 4i`. Reads are combinational. A misaligned address throws `InstrMem: misaligned
 *    address 0x…`. Reset keeps the loaded program; loading again replaces it.
 * @example { id: 'imem', type: 'InstrMem' }
 * @note `Simulator.start(words)` needs exactly one component that accepts a program, so a
 *    circuit has at most one InstrMem.
 */
export default component({
    summary: 'Instruction memory: outputs the 32-bit word at byte address `addr`. Read-only while running; filled ' +
        'by loading a program.',
    params: {},
    build: (): ComponentDef<Map<number, number>> => ({
        inputs: [
            { name: 'addr', width: 32, about: 'A byte address, from the PC. Must be word-aligned.' },
        ],
        outputs: [
            { name: 'instr', width: 32, about: 'The word at `addr`, or 0 where nothing is loaded.' },
        ],
        combInputs: ['addr'],
        initState: () => new Map(),
        evaluate: ({ addr }, mem) => {
            if (addr % 4 !== 0)
                throw new Error(`InstrMem: misaligned address 0x${addr.toString(16)}`)
            return { instr: mem.get(addr) ?? 0 }
        },
        load: (words, base) => new Map(words.map((w, i) => [base + 4 * i, trunc(w, 32)])),
    }),
})
