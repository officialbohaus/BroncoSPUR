import { tryDescribe } from '#src/sim/checkCircuit.ts'
import type { Cycle, ReadonlyCircuit } from '#src/sim/cycle.ts'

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
export const componentOf = (circuit: ReadonlyCircuit, port: string): ReadonlyCircuit['components'][number] | undefined =>
    circuit.components.find(c => c.id === port.split('.')[0])

// Kept with its circuit, because every node and wire asks on every render. A circuit is never
// changed (an edit makes a new one), so the answer can't go out of date.
const controlPortsOf = new WeakMap<ReadonlyCircuit, ReadonlySet<string>>()

/**
 * Every output ("id.port") that is a control signal, as each component says in its definition.
 * A component that can't be read has none, since its ports aren't known.
 */
export function controlPorts(circuit: ReadonlyCircuit): ReadonlySet<string> {
    let ports = controlPortsOf.get(circuit)
    if (!ports) {
        ports = new Set(circuit.components.flatMap(c => (tryDescribe(c)?.controlOutputs ?? []).map(name => `${c.id}.${name}`)))
        controlPortsOf.set(circuit, ports)
    }
    return ports
}

/**
 * Whether the current instruction reads or writes data memory (an `lw` or `sw`):
 * the DataMem's `memRead` or `memWrite` is 1 this cycle.
 */
export function touchesMemory(circuit: ReadonlyCircuit, cycle: Cycle): boolean {
    const dmem = dataMemId(circuit)
    if (!dmem) return false
    return ['memRead', 'memWrite'].some(port => cycle.input(`${dmem}.${port}`) === 1)
}
