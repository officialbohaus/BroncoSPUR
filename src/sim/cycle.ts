import type { Circuit, ComponentDef, Layout, PortType, Values } from './types.ts'

/** A component's state as the outside sees it: arrays and Maps lose the methods that change them. */
export type ReadonlyState<T> =
    unknown extends T ? T
    : T extends Map<infer K, infer V> ? ReadonlyMap<K, V>
    : T extends (infer E)[] ? readonly E[]
    : Readonly<T>

/** Read-only all the way down, except inside an `any` (a param's value), which stays as it is. */
type DeepReadonly<T> = unknown extends T ? T : { readonly [K in keyof T]: DeepReadonly<T[K]> }

/** The circuit as a cycle gives it: the one the Simulator was built from, not a copy. */
export type ReadonlyCircuit = DeepReadonly<Circuit>

/** A `CircuitFile` that's only read: a circuit and its layout. */
export type ReadonlyCircuitFile = ReadonlyCircuit & { readonly layout: Layout }

/** How a circuit's ports connect, shared by every cycle of the Simulator that built it. */
export type Wiring = {
    /** Whether each port ("id.port") is an input or an output. */
    typeOf(port: string): PortType | undefined
    /** The output that drives an input, if it's wired. */
    driverOf(input: string): string | undefined
    /** The names of a component's inputs, or `undefined` if there's no such component. */
    inputsOf(id: string): readonly string[] | undefined
    /** A component's definition, or `undefined` if there's no such component. */
    defOf(id: string): ComponentDef | undefined
}

/**
 * All of a component's inputs by name, as the component itself reads them: the value of the
 * output driving each one, or 0 when nothing does.
 * @param values the outputs' values to read them from
 * @throws if `id` isn't a component in this circuit
 */
export function readInputs(wiring: Wiring, id: string, values: ReadonlyMap<string, number>): Values {
    const names = wiring.inputsOf(id)
    if (!names) throw new Error(`inputs("${id}"): no such component`)
    const inputs: Values = {}
    for (const name of names) {
        const source = wiring.driverOf(`${id}.${name}`)
        // while the Simulator settles, a non-combinational input (e.g. a register's d) can be
        // read before its driver has run, which isn't an error: it reads 0
        inputs[name] = source === undefined ? 0 : values.get(source) ?? 0
    }
    return inputs
}

/**
 * One numbered state of the circuit between two clock edges: every output's value and every
 * component's state. A finished, read-only object: the Simulator makes a new one for each
 * change, so an old cycle can be kept, compared and gone back to.
 */
export class Cycle {
    /** The cycle's number, 0 right after the circuit is built, reset or given a program. */
    readonly number: number
    /** The circuit this cycle ran on. */
    readonly circuit: ReadonlyCircuit
    /** Every output's value, keyed "id.port". */
    readonly values: ReadonlyMap<string, number>
    /** Every component's state by id, `undefined` for the stateless ones. Read one with `inspect`. */
    readonly states: ReadonlyMap<string, unknown>
    private readonly wiring: Wiring

    /** Made by the Simulator's `start`, `step`, `set` and `reset`, not by hand. */
    constructor(number: number, circuit: ReadonlyCircuit, values: ReadonlyMap<string, number>, states: ReadonlyMap<string, unknown>, wiring: Wiring) {
        this.number = number
        this.circuit = circuit
        this.values = values
        this.states = states
        this.wiring = wiring
    }

    /**
     * Returns the value on an output port, e.g. `get("alu.out")`.
     * @throws if `port` doesn't exist, or names an input port (read those with `input`)
     */
    get(port: string): number {
        const value = this.values.get(port)
        if (value !== undefined) return value
        if (this.wiring.typeOf(port) === 'input')
            throw new Error(`get("${port}"): "${port}" is an input port; read it with input()`)
        throw new Error(`get("${port}"): no such port`)
    }

    /**
     * Returns the value on an input port, e.g. `input("alu.a")`: the value of the output that
     * drives it, or `undefined` when nothing is wired to it (the component itself reads 0).
     * @throws if `port` doesn't exist, or names an output port (read those with `get`)
     */
    input(port: string): number | undefined {
        const type = this.wiring.typeOf(port)
        if (type === undefined) throw new Error(`input("${port}"): no such port`)
        if (type === 'output') throw new Error(`input("${port}"): "${port}" is an output port; read it with get()`)
        const source = this.wiring.driverOf(port)
        return source === undefined ? undefined : this.values.get(source)
    }

    /**
     * Returns all of a component's inputs by name, e.g. `inputs("alu")` → `{ a: 5, b: 3, op: 2 }`,
     * as the component reads them: one with nothing wired to it is 0 (`input` tells the two apart).
     * @throws if `id` isn't a component in this circuit
     */
    inputs(id: string): Values {
        return readInputs(this.wiring, id, this.values)
    }

    /**
     * Returns the inputs an output depends on this cycle, e.g. `usedByOutput("mux.out")` →
     * `["mux.sel", "mux.b"]` while `sel` is 1: the ones whose values decided it.
     * @throws if `port` doesn't exist, or names an input port
     */
    usedByOutput(port: string): string[] {
        if (this.wiring.typeOf(port) !== 'output') throw new Error(`usedByOutput("${port}"): no such output port`)
        const dot = port.indexOf('.')
        const id = port.slice(0, dot)
        const def = this.wiring.defOf(id)!
        const names = def.outputUses?.(port.slice(dot + 1), this.inputs(id)) ?? def.combInputs
        return names.map(name => `${id}.${name}`)
    }

    /**
     * Returns the inputs the next clock edge uses in a component, e.g. `usedByClock("pc")` →
     * `["pc.d"]`: the ones that can change its state. None for a component with no `clock`.
     * @throws if `id` isn't a component in this circuit
     */
    usedByClock(id: string): string[] {
        const inputs = this.inputs(id)
        return (this.wiring.defOf(id)!.clockUses?.(inputs) ?? []).map(name => `${id}.${name}`)
    }

    /**
     * Returns a component's state: e.g. a number for a Register, a Map of byte address ->
     * word for InstrMem. It's the cycle's own state, not a copy, so it's typed read-only.
     * @returns `undefined` for stateless components
     * @throws if `id` isn't a component in this circuit
     */
    inspect<T = unknown>(id: string): ReadonlyState<T> | undefined {
        if (!this.states.has(id)) throw new Error(`inspect("${id}"): no such component`)
        return this.states.get(id) as ReadonlyState<T> | undefined
    }
}
