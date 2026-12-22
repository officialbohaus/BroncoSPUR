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

/** What the screen calls component `id`: its name, or the id when it has none. */
export const nameOf = (circuit: ReadonlyCircuit, id: string): string =>
    circuit.components.find(c => c.id === id)?.name ?? id

/**
 * Whether two circuits behave the same: the same wires, and components that differ in nothing but
 * their names. Compares the parts as objects, so an equal copy counts as different.
 */
export const sameBehaviour = (a: ReadonlyCircuit, b: ReadonlyCircuit): boolean =>
    a.wires === b.wires && a.components.length === b.components.length &&
    a.components.every((c, i) => {
        const d = b.components[i]
        return c === d || (c.id === d.id && c.type === d.type && c.params === d.params)
    })

/** The document as a circuit file has it. The program isn't in the file format yet (Decisions/Circuit Document.md). */
export const fileOf = ({ circuit, layout }: CircuitDocument): ReadonlyCircuit & { readonly layout: Layout } => ({ ...circuit, layout })
