import type { ReadonlyCircuit } from '#src/sim/cycle.ts'
import type { CircuitFile, Layout } from '#src/sim/types.ts'

/** A program to run: instruction words for the InstrMem, and what it's called. */
export type LoadedProgram = { readonly name: string; readonly words: readonly number[] }

/**
 * The open circuit: the one copy that the canvas, the simulator, Export and the autosave all
 * follow (Decisions/Circuit Document.md). Read-only, like a Cycle: an edit (edits.ts) makes a
 * new one and leaves this one as it was, so an earlier document can be kept and gone back to.
 *
 * An edit replaces only the parts it changes. A part that is still the same object hasn't
 * changed, which is how the Session knows that moving a component leaves the run alone.
 */
export type CircuitDocument = {
    /** The components and wires: how the circuit behaves. */
    readonly circuit: ReadonlyCircuit
    /** Where the components and bend points are. */
    readonly layout: Layout
    /** The program loaded at cycle 0, or null for none. */
    readonly program: LoadedProgram | null
}

/** A document for a circuit from a file or a template, with `program` loaded. */
export function documentOf({ version, components, wires, layout }: CircuitFile, program: LoadedProgram | null = null): CircuitDocument {
    return { circuit: { version, components, wires }, layout, program }
}

/** The document as a circuit file has it. The program isn't in the file format yet (Decisions/Circuit Document.md). */
export const fileOf = ({ circuit, layout }: CircuitDocument): ReadonlyCircuit & { readonly layout: Layout } => ({ ...circuit, layout })
