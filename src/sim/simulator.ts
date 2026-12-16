import { trunc } from "./bits.ts";
import { library } from "./library.ts";
import { checkParams } from "./params.ts";
import type { Circuit, ComponentDef, Port, PortType, Values, Wire } from "./types.ts";

export class Simulator {

    /**
     * Contains all component definitions in this circuit. `ComponentDef`s are accessible 
     * by using `defs.get(id)`, where `id` is the `string` id of the requested component.
     */
    private defs = new Map<string, ComponentDef>();
    /**
     * Manages known states at current stage of simulator. Similar to `defs`, referencing
     * `state.get(id)` will return the current state of the `id` component if it has state.
     */
    private state = new Map<string, any>();
    /**
     * Manages all ports of components within this circuit. Because ports exist only on components, 
     * ports are accessed with the `id` of the component, and the `name` of the port to be accessed.
     * As such, port information is retrieved through `ports.get('id.portname')`.
     * @returns object {port: {@link Port}, type: {@link PortType}}
     */
    private ports = new Map<string, {port: Port, type: PortType}>()
    /**
     * Stores active value of component outputs. Value is accessed via `values.get('id.portname')`
     */
    private values = new Map<string, number>();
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

    /**
     * History of the execution within this simulator. The top of the stack is the second most recently
     * executed `settle()`
     */
    private history: (SimState | null)[]

    private initSimState: SimState

    private historyBalance: number

    readonly HISTORY_SIZE: number

    

    cycle: number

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
     *      { id: 'four.out', to: 'add.b' },
     *      { from: 'add.sum', to: 'pc.d' } ]
     * }</caption>
     * @see {@link Circuit}
     * @see {@link ComponentInstance}
     * @see {@link Wire}
     */
    constructor(circuit: Circuit, history_buffer_length: number = 1000) {
        this.instantiate(circuit)
        this.connect(circuit)
        this.order = this.topoSort()
        this.history = []
        this.settle()
        this.cycle = 0
        this.HISTORY_SIZE = history_buffer_length
        this.historyBalance = this.HISTORY_SIZE
        this.initSimState = this.getSimState()
        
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
            if (this.validateID(id)) {
                const factory = library[type]
                if (!factory) { throw new Error(`Unknown component type: ${type}`) }
                checkParams(factory, params, `${type} "${id}"`)
                const def = factory(params)
                this.defs.set(id, def)
                this.state.set(id, def.initState?.())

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
     * @returns `true` if `id` is properly formatted and unique
     */
    private validateID(id: string): boolean {
        if (id.includes(".")) {
            throw new Error(`Component id "${id}" can't contain "."`)
        }
        if (this.defs.has(id)) {
            throw new Error(`Duplicate component id "${id}"`)
        }
        return true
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
            
        // call split to confirm both valid parts
        parseRef(from)
        parseRef(to)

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
     * The values on a component's inputs this cycle.
     * @param id the component `id` whose inputs to read.
     * @returns each input port's name, as the component's `evaluate` reads it, mapped to the
     *   value on the wire that drives it, or 0 when nothing drives it.
     */
    private readInputs(id: string): Values {
        const vals: Values = {}
        for (const p of this.defs.get(id)!.inputs) {
            const src = this.driver.get(refStr(id, p))
            // read values directly: on the first settle, a non-combinational input (e.g. a
            // register's d) can be read before its driver has run, which isn't an error
            vals[p.name] = src ? (this.values.get(src) ?? 0) : 0
        }
        return vals
    }

    /**
     * Iterates through each component in topological order, evaluating them with the simulator's stored values
     * and states requested by each component. Updates the values corresponding to the component's `output` attribute
     * in the local `values` record.
     */
    private settle() {
        
        for (const id of this.order) {
            const def = this.defs.get(id)!
            const out = def.evaluate(this.readInputs(id), this.state.get(id))
            for (const p of def.outputs)
                this.values.set(refStr(id, p), trunc(out[p.name] ?? 0, p.width))
        }
    }

    /**
     * Advances one clock edge. All or nothing: if a component throws (e.g. DataMem on
     * a misaligned address), the sim is left exactly as it was and the error is rethrown.
     */
    step() {
        // store old sim state before changing
        const before = this.getSimState()
        try {
            // create temp map for iterative value calculation
            const next = new Map<string, any>()
            // for each [id and ComponentDef] of each component
            for (const [id, def] of this.defs) {
                // if ComponentDef has clock specified, evaluate next state
                if (def.clock)
                    // store next state for component as fxn of its clock method
                    next.set(id, def.clock(this.readInputs(id), this.state.get(id)))
            }
            for (const [id, s] of next)
                this.state.set(id, s)
            this.settle()
        } catch (e) {
            this.state = before.state
            this.values = before.values
            throw e
        }
        this.history[this.currCycleIndex] = before
        this.historyBalance += this.historyBalance < this.HISTORY_SIZE ? 1 : 0
        this.cycle++
    }

    /**
     * Returns the value on an output port, e.g. `get("alu.out")`.
     * @throws if `port` doesn't exist, or names an input port. To read an input,
     * call `get()` on the output that drives it.
     */
    get(port: string): number {
        const value = this.values.get(port)
        if (value !== undefined) return value
        if (this.ports.get(port)?.type === 'input')
            throw new Error(`get("${port}"): "${port}" is an input port; read the output that drives it`)
        throw new Error(`get("${port}"): no such port`)
    }

    /**
     * Returns a copy of a component's state: e.g. a number for a Register, a
     * Map of byte address -> word for InstrMem. Changing the copy doesn't affect the sim.
     * @returns `undefined` for stateless components
     * @throws if `id` isn't a component in this circuit
     */
    inspect<T = unknown>(id: string): T | undefined {
        if (!this.defs.has(id)) throw new Error(`inspect("${id}"): no such component`)
        return structuredClone(this.state.get(id))
    }

    /**
     * Loads a program into the circuit's program-holding component (one whose definition
     * has a `load` hook, e.g. InstrMem), then resets to cycle 0 with an empty history.
     * The loaded program becomes part of the initial state, so `reset()` keeps it.
     * @param words 32-bit instruction words, stored at consecutive word addresses
     * @param base byte address of the first word (must be word-aligned)
     * @throws if `base` isn't word-aligned, or the circuit doesn't have exactly one
     * component that accepts a program
     */
    load(words: number[], base: number = 0) {
        if (base % 4 !== 0)
            throw new Error(`load(): base address 0x${base.toString(16)} isn't word-aligned`)
        const targets = [...this.defs].filter(([, def]) => def.load)
        if (targets.length === 0)
            throw new Error('load(): this circuit has no component that accepts a program (e.g. InstrMem)')
        if (targets.length > 1)
            throw new Error(`load(): more than one component accepts a program: ${targets.map(([id]) => id).join(", ")}`)
        const [id, def] = targets[0]

        const state = structuredClone(this.initSimState.state)
        state.set(id, def.load!(words, base))
        this.state = state
        this.values = new Map()
        this.settle()
        this.cycle = 0
        this.history = []
        this.historyBalance = this.HISTORY_SIZE
        this.initSimState = this.getSimState()
    }

    /**
     * Sets a hand-set input between clock edges, e.g. `set("control", "sel", 1)` flips a
     * SwitchBank's `sel`, then settles so every output reflects it. Not a step: the cycle
     * and history stay where they are. Stepping back past a cycle restores the switches
     * as they were then; `reset()` keeps them as they are now.
     * @throws if `id` doesn't exist or can't be set by hand, or `key` isn't one of its inputs
     */
    set(id: string, key: string, value: number) {
        const def = this.defs.get(id)
        if (!def) throw new Error(`set("${id}"): no such component`)
        if (!def.set) throw new Error(`set("${id}"): this component can't be set by hand`)
        // all or nothing, like step(): if settling throws, nothing changes
        const before = this.getSimState()
        try {
            this.state.set(id, def.set(this.state.get(id), key, value))
            this.settle()
        } catch (e) {
            this.state = before.state
            this.values = before.values
            throw e
        }
    }

    get canBack(): boolean {
        return this.cycle > 0 && this.historyBalance > 0
    }

    get prevCycleIndex(): number {
        return (this.cycle - 1) % this.HISTORY_SIZE
    }

    get currCycleIndex(): number {
        return this.cycle % this.HISTORY_SIZE
    }

    back() {
        if (this.cycle < 1) throw new Error('Cannot call "back()" with a empty history!')
        if (this.historyBalance === 0) throw new Error('Cannot call "back()", exceeded history limit.')
        const h = this.history[this.prevCycleIndex]
        if (h === undefined || h === null) throw new Error('Called "back()" while simulator had no valid history!')
        const {state, values} = h
        this.state = state
        this.values = values
        this.history[this.prevCycleIndex] = null
        this.cycle -= 1
        this.historyBalance -= 1
    }

    /** Back to cycle 0. Hand-set inputs (see `set()`) keep their current values. */
    reset() {
        if (this.history.length < 1) return
        const state = structuredClone(this.initSimState.state)
        for (const [id, def] of this.defs)
            if (def.set) state.set(id, this.state.get(id))
        this.state = state
        this.values = new Map(this.initSimState.values)
        this.settle()
        this.cycle = 0
        this.history = []
        this.historyBalance = this.HISTORY_SIZE
    }

    private getSimState(): SimState {
        return {
            // using structuredClone instead of a simple shallow
            // copy in case state stores non-primitive
            state: structuredClone(this.state),
            values: new Map(this.values)
        }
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

type SimState = {
    state: Map<string, any>;
    values: Map<string, number>;
}

