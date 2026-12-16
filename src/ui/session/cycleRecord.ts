// A cycle record: one per cycle, with the PC, the instruction and its effect (Decisions/UI,
// "Program strip"). A row is taken while its cycle is current, before the clock edge,
// so its effect is what Step is about to do: the program strip's focus shows the
// current record, and past records tell which registers have been written. The UI keeps one
// record per cycle next to its change snapshots (the Session, session.ts): step() pushes, back()
// pops, reset() starts over.
import { toSigned } from '#src/sim/bits.ts'
import type { Simulator } from '#src/sim/simulator.ts'
import { disassembleTokens, REG_NAMES, type Token } from '#src/sim/tools/disassembler.ts'
import type { Circuit } from '#src/sim/types.ts'
import { atProgramEnd, dataMemId, driverOf, pcPort, regFileId } from './program.ts'

/** What an instruction does on its clock edge. At most one per instruction in the Dec 2 subset. */
type Effect =
    /** A register write; `load` is the data memory address it came from, for `lw`. */
    | { kind: 'reg'; reg: number; value: number; load?: number }
    | { kind: 'mem'; addr: number; value: number }
    | { kind: 'branch'; taken: boolean; target: number }

/** One cycle of the program as the strip shows it, taken while the cycle is current (before its clock edge). */
export type CycleRecord = {
    /** The sim's cycle number. */
    cycle: number
    /** The PC's value. */
    pc: number
    /** The instruction word at the PC, or null past the end of the program. */
    word: number | null
    /** The instruction at the PC as tokens, or null past the end of the program. */
    tokens: Token[] | null
    /** What the next Step does, or null when it writes nothing and isn't a branch. */
    effect: Effect | null
}

/**
 * The row for the sim's current cycle, or undefined for a circuit without an
 * InstrMem (nothing to trace).
 */
export function cycleRecord(circuit: Circuit, sim: Simulator): CycleRecord | undefined {
    const p = pcPort(circuit)
    if (!p) return undefined
    const pc = sim.get(p.pc)
    if (atProgramEnd(circuit, sim)) return { cycle: sim.cycle, pc, word: null, tokens: null, effect: null }
    const word = sim.get(`${p.imem}.instr`)
    const tokens = disassembleTokens(word)
    return { cycle: sim.cycle, pc, word, tokens, effect: effectOf(circuit, sim, pc, tokens) }
}

/**
 * What the instruction at `pc` will do on the next clock edge, read from the inputs of
 * the components that change on it (found by type, not id): a register write when the
 * RegFile's `regWrite` is 1, a store when the DataMem's `memWrite` is 1, and for `beq`,
 * whether the PC's next value is anything but PC + 4.
 */
function effectOf(circuit: Circuit, sim: Simulator, pc: number, tokens: Token[]): Effect | null {
    // The value on an input port this cycle (0 if nothing drives it).
    const input = (port: string) => {
        const src = driverOf(circuit, port)
        return src === undefined ? 0 : sim.get(src)
    }
    const regs = regFileId(circuit)
    const dmem = dataMemId(circuit)
    const loading = dmem !== undefined && input(`${dmem}.memRead`) === 1

    if (regs && input(`${regs}.regWrite`) === 1) return {
        kind: 'reg',
        reg: input(`${regs}.writeReg`),
        value: input(`${regs}.writeData`),
        ...(loading && { load: input(`${dmem}.addr`) }),
    }
    if (dmem && input(`${dmem}.memWrite`) === 1) return {
        kind: 'mem', addr: input(`${dmem}.addr`), value: input(`${dmem}.writeData`),
    }
    // A branch is taken when the next PC isn't the next instruction. The PC is the
    // Register whose output addresses the InstrMem.
    const pcReg = pcPort(circuit)!.pc.split('.')[0]
    const next = input(`${pcReg}.d`)
    if (tokens[0]?.text === 'beq') return { kind: 'branch', taken: next !== pc + 4, target: next }
    return null
}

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
