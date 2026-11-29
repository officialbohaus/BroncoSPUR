import type { Simulator } from '#src/sim/simulator.ts'
import type { Circuit } from '#src/sim/types.ts'

/**
 * The output port that addresses instruction memory (the PC's `q` in MIPS), or
 * undefined if the circuit has no InstrMem or nothing drives its address.
 */
export function pcPort(circuit: Circuit): { imem: string; pc: string } | undefined {
    const imem = circuit.components.find(c => c.type === 'InstrMem')
    if (!imem) return undefined
    const wire = circuit.wires.find(w => w.to === `${imem.id}.addr`)
    return wire && { imem: imem.id, pc: wire.from }
}

/**
 * Whether the PC is past the last loaded instruction (the halt condition from
 * Decisions/Simulation Semantics). Always false for circuits without an InstrMem,
 * such as the stub, which step forever.
 */
export function atProgramEnd(circuit: Circuit, sim: Simulator): boolean {
    const p = pcPort(circuit)
    if (!p) return false
    const program = sim.inspect<Map<number, number>>(p.imem)
    if (!program || program.size === 0) return true
    return sim.get(p.pc) > Math.max(...program.keys())
}
