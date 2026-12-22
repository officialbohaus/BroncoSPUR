import { trunc } from "./bits.ts";
import { Cycle, readInputs, type ReadonlyCircuit, type Wiring } from "./cycle.ts";
import { analyze, CircuitError, errorsIn, type Analysis } from "./checkCircuit.ts";
import type { ComponentDef, Port } from "./types.ts";

/**
 * The machine that runs one circuit: it has the circuit checked and ordered once, then turns one
 * {@link Cycle} into the next. It holds no current cycle and no history: `start`, `step`,
 * `set` and `reset` each return a new Cycle and leave the one they were given as it was.
 * @example
 * const sim = new Simulator(circuit)
 * let cycle = sim.start()
 * cycle = sim.step(cycle)
 * cycle.get('pc.q')
 */
export class Simulator {

    /**
     * Contains all component definitions in this circuit. `ComponentDef`s are accessible 
     * by using `defs.get(id)`, where `id` is the `string` id of the requested component.
     */
    private readonly defs: Analysis['defs']
    /**
     * Manages all ports of components within this circuit. Because ports exist only on components, 
     * ports are accessed with the `id` of the component, and the `name` of the port to be accessed.
     * As such, port information is retrieved through `ports.get('id.portname')`.
     * @returns object {id: string, port: {@link Port}, type: `PortType`}
     */
    private readonly ports: Analysis['ports']
    /**
     * The map relating destination ports to source ports. Calling `driver.get('id.portname')` will return the 
     * `id.portname` that "drives", or provides input value-- if any. A port may only have 1 or 0 drivers.
     */
    private readonly driver: Analysis['driver']
    /**
     * The simulation order of circuits. Simulation constraints require sequential execution of circuit components,
     * meaning if we're waiting for input from a component that will be evaluated later, we will either wait forever
     * or read an invalid value. To circumvent this, the components are topologically sorted and then simulated.
     * With this, preceding components are computed before proceding ones and in-cycle hazards are avoided. 
     */
    private readonly order: Analysis['order']

    /** The circuit as given, which every cycle carries. */
    private readonly circuit: ReadonlyCircuit

    /** How the ports connect, for the cycles to read inputs by. */
    private readonly wiring: Wiring = {
        typeOf: port => this.ports.get(port)?.type,
        driverOf: input => this.driver.get(input),
        inputsOf: id => this.defs.get(id)?.inputs.map(p => p.name),
        defOf: id => this.defs.get(id),
    }

    /**
     * 
     * @param {Circuit} circuit A JS object comprised of a {@link ComponentInstance} array, representing
     * the internal components, and a {@link Wire} array, connection the input / output ports of the components.
     * @example
     * <caption>// example adder ComponentDef
     * const progCounter: Circuit = {
     *  version: 1,
     *  components: [
     *      { id: 'pc', type: 'Register' },
     *      { id: 'four', type: 'Constant', params: { value: 4 } },
     *      { id: 'add', type: 'Adder' } ],
     *  wires: [
     *      { from: 'pc.q', to: 'add.a' },
     *      { from: 'four.out', to: 'add.b' },
     *      { from: 'add.sum', to: 'pc.d' } ]
     * }</caption>
     * @see {@link Circuit}
     * @see {@link ComponentInstance}
     * @see {@link Wire}
     * @throws a {@link CircuitError} listing every problem, if any is an error. Warnings
     * (an unconnected input) don't stop it; `checkCircuit` lists those without building.
     */
    constructor(circuit: ReadonlyCircuit) {
        const { problems, defs, ports, driver, order } = analyze(circuit)
        if (errorsIn(problems).length > 0) throw new CircuitError(problems)
        this.circuit = circuit
        this.defs = defs
        this.ports = ports
        this.driver = driver
        this.order = order
    }

    /**
     * Makes the cycle that has these component states: evaluates each component in
     * topological order, so its inputs are ready when it runs.
     */
    private settle(number: number, states: ReadonlyMap<string, unknown>): Cycle {
        const values = new Map<string, number>()
        for (const id of this.order) {
            const def = this.defs.get(id)!
            const out = def.evaluate(readInputs(this.wiring, id, values), states.get(id))
            for (const p of def.outputs)
                values.set(refStr(id, p), trunc(out[p.name] ?? 0, p.width))
        }
        return new Cycle(number, this.circuit, values, states, this.wiring)
    }

    /**
     * Cycle 0, with every component in its initial state.
     * @param words a program, if any: 32-bit instruction words, stored at consecutive word
     * addresses in the circuit's program-holding component (one whose definition has a
     * `load` hook, e.g. InstrMem)
     * @param base byte address of the first word (must be word-aligned)
     * @throws if a component throws while settling, `base` isn't word-aligned, or a program
     * is given and the circuit doesn't have exactly one component that accepts one
     */
    start(words?: readonly number[], base: number = 0): Cycle {
        const states = new Map<string, unknown>()
        for (const [id, def] of this.defs) states.set(id, def.initState?.())
        if (words) {
            const [id, def] = this.programHolder(base)
            states.set(id, def.load!(words, base))
        }
        return this.settle(0, states)
    }

    /**
     * The cycle after `cycle`: one clock edge. Every stateful component takes its next state
     * from the same values, then everything settles once.
     * @throws if a component throws (e.g. DataMem on a misaligned address). `cycle` is
     * untouched either way.
     */
    step(cycle: Cycle): Cycle {
        const states = new Map(cycle.states)
        for (const [id, def] of this.defs)
            if (def.clock) states.set(id, def.clock(readInputs(this.wiring, id, cycle.values), cycle.states.get(id)))
        return this.settle(cycle.number + 1, states)
    }

    /**
     * `cycle` with a hand-set input changed between clock edges, e.g.
     * `set(cycle, "control", "sel", 1)` flips a SwitchBank's `sel`, and every output
     * settled to match. Not a step: the cycle's number stays the same.
     * @throws if `id` doesn't exist or can't be set by hand, or `key` isn't one of its inputs
     */
    set(cycle: Cycle, id: string, key: string, value: number): Cycle {
        const def = this.defs.get(id)
        if (!def) throw new Error(`set("${id}"): no such component`)
        if (!def.set) throw new Error(`set("${id}"): this component can't be set by hand`)
        const states = new Map(cycle.states).set(id, def.set(cycle.states.get(id), key, value))
        return this.settle(cycle.number, states)
    }

    /**
     * Cycle 0 again: `first` (what `start` returned, program included), but with the
     * hand-set inputs (see `set()`) as they are in `now`.
     */
    reset(first: Cycle, now: Cycle): Cycle {
        const states = new Map(first.states)
        for (const [id, def] of this.defs)
            if (def.set) states.set(id, now.states.get(id))
        return this.settle(0, states)
    }

    /** The one component that accepts a program, for `start`. */
    private programHolder(base: number): [string, ComponentDef] {
        if (base % 4 !== 0)
            throw new Error(`start(): base address 0x${base.toString(16)} isn't word-aligned`)
        const targets = [...this.defs].filter(([, def]) => def.load)
        if (targets.length === 0)
            throw new Error('start(): this circuit has no component that accepts a program (e.g. InstrMem)')
        if (targets.length > 1)
            throw new Error(`start(): more than one component accepts a program: ${targets.map(([id]) => id).join(", ")}`)
        return targets[0]
    }
}

function refStr(id: string, port: Port) {
    return `${id}.${port.name}`
}
