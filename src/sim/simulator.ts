import { trunc } from "./bits.ts";
import { Cycle, type Wiring } from "./cycle.ts";
import { library } from "./library.ts";
import { checkParams } from "./params.ts";
import type { Circuit, ComponentDef, Port, PortType, Values, Wire } from "./types.ts";

/**
 * The machine that runs one circuit: it checks and orders the circuit once, then turns one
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
    private defs = new Map<string, ComponentDef>();
    /**
     * Manages all ports of components within this circuit. Because ports exist only on components, 
     * ports are accessed with the `id` of the component, and the `name` of the port to be accessed.
     * As such, port information is retrieved through `ports.get('id.portname')`.
     * @returns object {port: {@link Port}, type: {@link PortType}}
     */
    private ports = new Map<string, {port: Port, type: PortType}>()
    /**
     * The map relating destination ports to source ports. Calling `driver.get('id.portname')` will return the 
     * `id.portname` that "drives", or provides input value-- if any. A port may only have 1 or 0 drivers.
     */
    private driver = new Map<string, string>();
    /**
     * The simulation order of circuits. Simulation constraints require sequential execution of circuit components,
     * meaning if we're waiting for input from a component that will be evaluated later, we will either wait forever
     * or read an invalid value. To circumvent this, the components are topologically sorted and then simulated.
     * With this, preceding components are computed before proceding ones and in-cycle hazards are avoided. 
     */
    private order: string[]

    /** The circuit as given, which every cycle carries. */
    private readonly circuit: Circuit

    /** How the ports connect, for the cycles to read inputs by. */
    private readonly wiring: Wiring = {
        typeOf: port => this.ports.get(port)?.type,
        driverOf: input => this.driver.get(input),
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
     */
    constructor(circuit: Circuit) {
        this.circuit = circuit
        this.instantiate(circuit)
        this.connect(circuit)
        this.order = this.topoSort()
    }

    /**
     * Defines each component described in the provided {@link Circuit} object. 
     * Uses {@link library} to pair each {@link ComponentInstance} with the library value
     * corresponding the the `ComponentInstance` `type` value. If found, the library will
     * return a method that constructs a {@link ComponentDef} which defines the inner logic
     * of this component. 
     * Both component objects are used as needed to:
     * 1. Define a new component, with an `id` and `def`
     * 2. Define the input / output `ports` of each component in this object's `port` list
     * 3. Validates the component interactions requested are possible and not same-cycle circular
     * @param circuit the circuit provided during construction
     */
    private instantiate(circuit: Circuit) {
        const { components } = circuit
        for (const {id, type, params} of components) {
            this.validateID(id)
            const factory = library[type]
            if (!factory) { throw new Error(`Unknown component type: ${type}`) }
            checkParams(factory, params, `${type} "${id}"`)
            const def = factory(params)
            this.defs.set(id, def)

            for (const inPort of def.inputs) {
                const portName = `${id}.${inPort.name}`
                this.ports.set(portName, {port: inPort, type: "input"})
            }

            for (const outPort of def.outputs) {
                const portName = `${id}.${outPort.name}`
                this.ports.set(portName, {port: outPort, type: "output"})
            }

            // confirm all combInputs are valid input ports
            for (const combIn of def.combInputs) {
                if (!def.inputs.some((port) => port.name === combIn )) {
                    throw new Error(`${type} "${id}" combInputs lists "${combIn}", which isn't an input`)
                }
            }
        }
    }

    /**
     * Adds each wire defined in `circuit` to the object's `driver`. The `driver` is responsible for
     * simulating the wires transferring data. It sends component outputs to component inputs during the
     * `settle` steps.
     * @param circuit 
     */
    private connect(circuit: Circuit) {
        for (const wire of circuit.wires) {
            const {path, from, to} = this.parseWire(wire)
            if (this.driver.has(to))
                throw new Error(`${path}: "${to}" is already driven to by "${this.driver.get(to)}"`)
            this.driver.set(to, from)
        }
    }

    /**
     * Tests an `id` string for any illegal `.` characters. These characters are used for
     * `component.port` delimitting. Also confirms the id is uniquely named from other ids.
     * @param id the string to be tested for id compatibility
     * @throws if it has a `.` or is already taken
     */
    private validateID(id: string): void {
        if (id.includes(".")) {
            throw new Error(`Component id "${id}" can't contain "."`)
        }
        if (this.defs.has(id)) {
            throw new Error(`Duplicate component id "${id}"`)
        }
    }

    /**
     * Creates a string representation of the wire path, and parses out the endpoints for
     * easier access in code. Also confirms that the endpoints exist for the wire to connect
     * to.
     * @param wire A {@link Wire} object that defined a `from` port and `to` port. 
     * @returns A parse object containing `path`, `from`, and `to` strings in order.
     */
    private parseWire({from, to}: Wire): {path: string, from: string, to: string} {
        const path = `wire[${from} -> ${to}]`
            
        const src = this.ports.get(from)
        const dest = this.ports.get(to)
        if (!src) throw new Error(`${path}: port ${from} doesn't exist`)
        if (!dest) throw new Error(`${path}: port ${to} doesn't exist`)
        if (src.type !== 'output') throw new Error(`${path}: "${from}" is an input, not an output`);
        if (dest.type !== 'input') throw new Error(`${path}: "${to}" is an output, not an input`);
        if (src.port.width !== dest.port.width) throw new Error(`${path}: width mismatch (${src.port.width} bits -> ${dest.port.width} bits)`);
    
        return {path: path, from: from, to: to}
    }

    // use toposort to ensure all component dependencies are in compatible order
    private topoSort(): string[] {
        const edges = new Map<string, Set<string>>()
        const inputCount = new Map<string, number>()
        // init
        for (const id of this.defs.keys()) {
            edges.set(id, new Set())
            inputCount.set(id, 0)
        }

        // calculate the inputCount for each component
        for (const [to, from] of this.driver) {
            const [toComp, toPort] = parseRef(to)
            const [fromComp] = parseRef(from)
            
            // check for cycles-- only possible from combInputs
            if (!this.defs.get(toComp)!.combInputs.includes(toPort)) continue

            // many outputs to one input counts only as one edge
            if (edges.get(fromComp)!.has(toComp)) continue

            edges.get(fromComp)!.add(toComp)
            inputCount.set(toComp, inputCount.get(toComp)! + 1)
        }

        // Kahn's algo: repeatedly take the next component with no unadded inputs
        const queue = [...inputCount]
            .filter(([, count]) => count === 0)
            .map(([id]) => id)

        const order: string[] = [];
        while (queue.length > 0) {
            const id = queue.shift()!
            order.push(id)
            for (const next of edges.get(id)!) {
                inputCount.set(next, inputCount.get(next)! -1)
                if (inputCount.get(next) === 0)
                    queue.push(next)
            }
        }

        if (order.length < this.defs.size) {
            const remaining = [...this.defs.keys()].filter((id) => !order.includes(id))
            throw new Error(`Combinational loop: these components are in a loop, or depend on one in a loop: ${remaining.join(", ")}`)
        }
        return order
    }

    /**
     * The values on a component's inputs.
     * @param id the component `id` whose inputs to read.
     * @param values the outputs' values to read them from.
     * @returns each input port's name, as the component's `evaluate` reads it, mapped to the
     *   value on the wire that drives it, or 0 when nothing drives it.
     */
    private readInputs(id: string, values: ReadonlyMap<string, number>): Values {
        const vals: Values = {}
        for (const p of this.defs.get(id)!.inputs) {
            const src = this.driver.get(refStr(id, p))
            // read values directly: while settling, a non-combinational input (e.g. a
            // register's d) can be read before its driver has run, which isn't an error
            vals[p.name] = src ? (values.get(src) ?? 0) : 0
        }
        return vals
    }

    /**
     * Makes the cycle that has these component states: evaluates each component in
     * topological order, so its inputs are ready when it runs.
     */
    private settle(number: number, states: ReadonlyMap<string, unknown>): Cycle {
        const values = new Map<string, number>()
        for (const id of this.order) {
            const def = this.defs.get(id)!
            const out = def.evaluate(this.readInputs(id, values), states.get(id))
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
    start(words?: number[], base: number = 0): Cycle {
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
            if (def.clock) states.set(id, def.clock(this.readInputs(id, cycle.values), cycle.states.get(id)))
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

function parseRef(ref: string): [string, string] {
    const parts = ref.split(".")
    if (parts.length !== 2 || !parts[0] || !parts[1])
        throw new Error(`Bad port reference "${ref}" (expected "component.port")`);
    return [parts[0], parts[1]];
    }

function refStr(id: string, port: Port) {
    return `${id}.${port.name}`
}
