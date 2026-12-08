import type { CircuitFile } from '#src/sim/types.ts'
import { mips } from './mips.ts'
import { programs, type Program } from './programs.ts'
import { stub } from './stub.ts'

/**
 * A circuit the header's picker offers, with the programs that run on it. A circuit
 * with no programs (no InstrMem) is stepped on its own: the program selector hides.
 */
export type Preset = {
    name: string
    circuit: CircuitFile
    programs: Program[]
}

/** In the picker's order, smallest first. */
export const presets: Preset[] = [
    { name: 'PC incrementer', circuit: stub, programs: [] },
    { name: 'Single-cycle MIPS', circuit: mips, programs },
]

/** The preset shown at start (index into `presets`): the MIPS datapath, as before the picker. */
export const DEFAULT_PRESET = 1
