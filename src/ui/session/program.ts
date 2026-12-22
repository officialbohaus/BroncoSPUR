import type { Cycle, ReadonlyCircuit } from '#src/sim/cycle.ts'
import type { Circuit, ComponentInstance } from '#src/sim/types.ts'

/**
 * The output port that addresses instruction memory (the PC's `q` in MIPS), or
 * undefined if the circuit has no InstrMem or nothing drives its address.
 */
export function pcPort(circuit: ReadonlyCircuit): { imem: string; pc: string } | undefined {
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
export function atProgramEnd(circuit: ReadonlyCircuit, cycle: Cycle): boolean {
    const p = pcPort(circuit)
    if (!p) return false
    const program = cycle.inspect<Map<number, number>>(p.imem)
    if (!program || program.size === 0) return true
    return cycle.get(p.pc) > Math.max(...program.keys())
}

/** The DataMem in the circuit, if there is one. */
export const dataMemId = (circuit: ReadonlyCircuit): string | undefined =>
    circuit.components.find(c => c.type === 'DataMem')?.id

/** The RegFile in the circuit, if there is one. */
export const regFileId = (circuit: ReadonlyCircuit): string | undefined =>
    circuit.components.find(c => c.type === 'RegFile')?.id

/** The output driving an input port ("id.port"), if it's wired. */
export const driverOf = (circuit: ReadonlyCircuit, input: string): string | undefined =>
    circuit.wires.find(w => w.to === input)?.from

/** The component that owns a port ("id.port"), if there is one. */
export const componentOf = (circuit: Circuit, port: string): ComponentInstance | undefined =>
    circuit.components.find(c => c.id === port.split('.')[0])

/**
 * Whether the current instruction reads or writes data memory (an `lw` or `sw`):
 * the DataMem's `memRead` or `memWrite` is 1 this cycle.
 */
export function touchesMemory(circuit: Circuit, cycle: Cycle): boolean {
    const dmem = dataMemId(circuit)
    if (!dmem) return false
    return ['memRead', 'memWrite'].some(port => {
        const src = driverOf(circuit, `${dmem}.${port}`)
        return src !== undefined && cycle.get(src) === 1
    })
}
