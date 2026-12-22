// The Session says what an instruction does (session/cycleRecord.ts); how that reads on a card is the UI's.
import type { Effect } from '#src/session/cycleRecord.ts'
import { toSigned } from '#src/sim/bits.ts'
import { REG_NAMES } from '#src/sim/tools/disassembler.ts'

const hex = (n: number) => `0x${(n >>> 0).toString(16).toUpperCase()}`
const dec = (n: number) => String(toSigned(n >>> 0, 32))

/**
 * An effect as the strip shows it: signed decimal values and hex addresses,
 * whatever the panel's format toggles say.
 * `$t3 ← 8`, `$t3 ← 8 (mem[0x0])`, `$zero ← 6 (discarded)`, `mem[0x4] ← 3`, `taken → 0x18`, `not taken`.
 */
export function formatEffect(e: Effect): string {
    switch (e.kind) {
        case 'reg': {
            const note = e.reg === 0 ? ' (discarded)' : e.load !== undefined ? ` (mem[${hex(e.load)}])` : ''
            return `${REG_NAMES[e.reg]} ← ${dec(e.value)}${note}`
        }
        case 'mem': return `mem[${hex(e.addr)}] ← ${dec(e.value)}`
        case 'branch': return e.taken ? `taken → ${hex(e.target)}` : 'not taken'
    }
}
