
// holds type definitions for variables used in sim
import type { ComponentEntry } from './components/index.ts';
export type { ComponentEntry };

// `about` says what the port carries. The simulator doesn't need it, so a test's own component
// may leave it out; a test checks that every component in the library has it.
export type Port = { name: string, width: number, about?: string };
export type PortType = "input" | "output"
export type Values = Record<string, number>;

export interface ComponentDef<S = any> {
    inputs: Port[];
    outputs: Port[];

    // for inputs that affect outputs on same cycle
    combInputs: string[];

    // the outputs that are control signals: they steer the datapath instead of carrying its
    // data. None if left out.
    controlOutputs?: string[];

    // the inputs `output` depends on this cycle, given the inputs' values: a mux, its `sel` and
    // the input `sel` picks. If left out, every input in `combInputs`.
    outputUses?(output: string, inputs: Values): string[];

    // the inputs the next clock edge uses, given the inputs' values: a register file's write
    // inputs only while it's writing. A component with a `clock` must have this (a test checks).
    clockUses?(inputs: Values): string[];

    initState?: () => S

    // the outputs. It only reads the state: cycles already run share it, so neither this,
    // `clock` nor `set` may ever change the state it's given.
    evaluate(inputs: Values, state: S): Values;

    // return on next edge: new state, never the given state changed
    clock?(inputs: Values, state: S): S;

    // for components that hold a program (e.g. InstrMem): build the state that
    // holds `words`, starting at byte address `base`. Used by Simulator.start().
    load?(words: readonly number[], base: number): S;

    // for components a person sets by hand (e.g. SwitchBank): the state after setting
    // `key` to `value`. Used by Simulator.set(), between clock edges. Returns new state,
    // never the given state changed.
    set?(state: S, key: string, value: number): S;
}

/**
 * One component of a circuit. Wires, the layout and carried-over state use its `id`, which never
 * changes. `name` is only what the screen shows instead of the id, so two may share one.
 */
export type ComponentInstance = { id: string; type: string; name?: string; params?: Record<string, any> };
export type Wire = { from: string; to: string };
export type Circuit = { version: 1; components: ComponentInstance[]; wires: Wire[]; };
export type CircuitFile = Circuit & { layout: Layout; }; // eqv. to Circuit, but also holds layout data

/**
 * A circuit you write by hand (a template), checked against the component library: each
 * component's `type` must exist and its `params` must be that type's, with their types
 * (see ComponentEntry in components/index.ts). It's a CircuitFile, so it can go
 * anywhere one is expected; code that reads circuits uses CircuitFile, which accepts any
 * component, as a circuit loaded at runtime might have.
 */
export type CircuitDesign = Omit<CircuitFile, 'components'> & { components: ComponentEntry[] };

export type ComponentPos = { id: string, x: number, y: number, rotation?: 0 | 90 | 180 | 270, };

// A bend point along a wire, in the same coordinates as ComponentPos (Horizon 2).
export type WirePoint = { x: number, y: number };

// Read-only: an edit makes a new layout and leaves the old one as it was (src/session/edits.ts).
export type Layout = {
    readonly nodes: Readonly<Record<string, Readonly<ComponentPos>>>;  // keyed by component id
    // Wire bend points (Horizon 2), keyed by the wire's destination port ("id.port").
    // An input has exactly one driver, so its `to` port identifies the wire.
    readonly wires?: Readonly<Record<string, readonly WirePoint[]>>;
};



