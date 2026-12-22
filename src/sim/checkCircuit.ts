import { library } from './library.ts'
import { unknownParams, declaredParams } from './params.ts'
import type { Circuit, ComponentDef, ComponentInstance, Port, PortType, Wire } from './types.ts'

/** What kind of problem it is. Each code is described in the API Contract. */
export type ProblemCode =
    | 'bad-id' | 'duplicate-id' | 'unknown-type' | 'unknown-param' | 'bad-params'
    | 'missing-port' | 'wrong-direction' | 'width-mismatch' | 'driven-twice'
    | 'loop' | 'unconnected-input'

/**
 * One thing wrong with a circuit. An `error` stops it from simulating; a `warning` doesn't.
 * @example
 * { severity: 'error', code: 'width-mismatch', components: [],
 *   wires: [{ from: 'pc.q', to: 'mux.sel' }],
 *   message: 'The wire from "pc.q" to "mux.sel" doesn\'t fit: …' }
 */
export type Problem = {
    severity: 'error' | 'warning'
    code: ProblemCode
    /** One or two sentences for a person to read. */
    message: string
    /** The ids of the components at fault, for the canvas to highlight. */
    components: string[]
    /** The wires at fault, as the circuit has them. */
    wires: Wire[]
    /** For `unconnected-input`: the input with nothing wired to it, e.g. "add.b". */
    port?: string
}

/** Thrown by the Simulator for a circuit that has errors. */
export class CircuitError extends Error {
    /** Everything `checkCircuit` found, warnings included. */
    readonly problems: readonly Problem[]

    constructor(problems: readonly Problem[]) {
        super(problems.filter(p => p.severity === 'error').map(p => p.message).join('\n'))
        this.name = 'CircuitError'
        this.problems = problems
    }
}

/**
 * Everything wrong with a circuit, or an empty list. It never runs the circuit, so a fault
 * that depends on values (a misaligned address) shows only in `Simulator.start` or `step`.
 *
 * A mistake is reported once, at its cause: wires on a component that couldn't be read
 * aren't checked, since its ports aren't known.
 */
export function checkCircuit(circuit: Circuit): Problem[] {
    return analyze(circuit).problems
}

type PortInfo = { id: string; port: Port; type: PortType }

/** The checked circuit in the form the Simulator runs. Only complete when no problem is an error. */
export type Analysis = {
    problems: Problem[]
    /** Each component's definition, by id. */
    defs: Map<string, ComponentDef>
    /** Every port, by "id.port". */
    ports: Map<string, PortInfo>
    /** The output that drives each wired input. */
    driver: Map<string, string>
    /** Component ids, each after the ones whose outputs it needs in the same cycle. */
    order: string[]
}

/** `checkCircuit`, plus what it learned on the way, so the Simulator doesn't work it out again. */
export function analyze(circuit: Circuit): Analysis {
    const { defs, unreadable, problems } = readComponents(circuit.components)
    const ports = new Map<string, PortInfo>()
    for (const [id, def] of defs) {
        for (const port of def.inputs) ports.set(`${id}.${port.name}`, { id, port, type: 'input' })
        for (const port of def.outputs) ports.set(`${id}.${port.name}`, { id, port, type: 'output' })
    }

    const wires = checkWires(circuit.wires, ports, unreadable)
    const edges = wires.joining.flatMap((wire): Edge[] => {
        const from = ports.get(wire.from)!.id
        const { id: to, port } = ports.get(wire.to)!
        // Only an input that affects the outputs in the same cycle makes one component wait for another.
        return defs.get(to)!.combInputs.includes(port.name) ? [{ from, to, wire }] : []
    })
    const { order, stuck } = sortByEdges([...defs.keys()], edges)

    problems.push(...wires.problems, ...findLoops(stuck, edges), ...unconnectedInputs(ports, wires.touched))
    return { problems, defs, ports, driver: new Map(wires.joining.map(w => [w.to, w.from])), order }
}

const error = (code: ProblemCode, message: string, at: { components?: string[]; wires?: Wire[] }): Problem =>
    ({ severity: 'error', code, message, components: at.components ?? [], wires: at.wires ?? [] })

/**
 * Builds each component's definition. A component whose ports can't be trusted goes in
 * `unreadable` instead of `defs`: a wrong type or setting, or an id that names two components.
 */
function readComponents(components: readonly ComponentInstance[]) {
    const problems: Problem[] = []
    const defs = new Map<string, ComponentDef>()
    const unreadable = new Set<string>()
    const seen = new Set<string>()
    const repeated = new Set<string>()

    for (const component of components) {
        const { id } = component
        if (seen.has(id)) repeated.add(id)
        // One id is one mistake, however many components share it.
        else if (id === '') problems.push(error('bad-id', 'A component has an empty id.', { components: [id] }))
        else if (id.includes('.')) {
            problems.push(error('bad-id', `The component id "${id}" can't contain ".", which separates an id from a port.`, { components: [id] }))
        }
        seen.add(id)

        const { def, problems: found } = define(component)
        problems.push(...found)
        if (def) defs.set(id, def)
        else unreadable.add(id)
    }

    for (const id of repeated) {
        problems.push(error('duplicate-id', `More than one component has the id "${id}".`, { components: [id] }))
        unreadable.add(id)
    }
    for (const id of unreadable) defs.delete(id)
    return { problems, defs, unreadable }
}

/** One component's definition, or what's wrong with its type or settings. */
function define({ id, type, params }: ComponentInstance): { def?: ComponentDef; problems: Problem[] } {
    const at = { components: [id] }
    // hasOwn, because every object also has inherited names: library["toString"] is a function.
    if (!Object.hasOwn(library, type)) return { problems: [error('unknown-type', `"${id}" has an unknown type, "${type}".`, at)] }

    const factory = library[type]
    const unknown = unknownParams(factory, params)
    if (unknown.length > 0) {
        const declared = declaredParams(factory)
        const takes = declared.length > 0 ? `It takes ${declared.join(', ')}.` : 'It takes no settings.'
        return { problems: unknown.map(name => error('unknown-param', `"${id}" (${type}) has no setting called "${name}". ${takes}`, at)) }
    }

    let def: ComponentDef
    try {
        def = factory(params)
    } catch (e) {
        const reason = e instanceof Error ? e.message : String(e)
        return { problems: [error('bad-params', `The settings of "${id}" don't work. ${reason}`, at)] }
    }
    // Thrown, not listed: the mistake is in the component's own file, not in the circuit.
    for (const name of def.combInputs)
        if (!def.inputs.some(p => p.name === name)) throw new Error(`${type}: combInputs lists "${name}", which isn't an input`)
    return { def, problems: [] }
}

/**
 * Checks each wire. `joining` has the ones that run from an output to an input, even if the
 * widths differ. `touched` has every port a wire names, right or wrong, so that an input
 * whose wire is at fault isn't also called unconnected.
 */
function checkWires(wires: readonly Wire[], ports: ReadonlyMap<string, PortInfo>, unreadable: ReadonlySet<string>) {
    const problems: Problem[] = []
    const joining: Wire[] = []
    const touched = new Set<string>()
    const intoInput = new Map<string, Wire[]>()
    // The last ".", because an id with a "." in it is reported but still read.
    const idOf = (ref: string) => ref.slice(0, ref.lastIndexOf('.'))

    for (const { from, to } of wires) {
        const wire = { from, to }
        const name = `The wire from "${from}" to "${to}"`
        const report = (code: ProblemCode, message: string) => problems.push(error(code, message, { wires: [wire] }))
        touched.add(from).add(to)
        if (unreadable.has(idOf(from)) || unreadable.has(idOf(to))) continue

        const source = ports.get(from), dest = ports.get(to)
        if (!source || !dest) {
            const missing = [source ? null : from, dest ? null : to].filter(ref => ref !== null)
            report('missing-port', `${name} has nowhere to connect: there's no port ${missing.map(ref => `"${ref}"`).join(' or ')}.`)
            continue
        }
        if (source.type === 'input' && dest.type === 'output') {
            report('wrong-direction', `${name} runs backwards: a wire goes from an output to an input.`)
            continue
        }
        if (source.type === 'input') { report('wrong-direction', `${name} can't start at "${from}", which is an input.`); continue }
        if (dest.type === 'output') { report('wrong-direction', `${name} can't end at "${to}", which is an output.`); continue }

        joining.push(wire)
        intoInput.set(to, [...intoInput.get(to) ?? [], wire])
        const [out, into] = [source.port.width, dest.port.width]
        if (out !== into) report('width-mismatch', `${name} doesn't fit: "${from}" is ${bits(out)} wide, but "${to}" takes ${bits(into)}.`)
    }

    for (const [to, into] of intoInput)
        if (into.length > 1) {
            const sources = into.map(w => `"${w.from}"`).join(' and ')
            problems.push(error('driven-twice', `"${to}" has more than one wire into it, from ${sources}. An input takes one.`, { wires: into }))
        }
    return { problems, joining, touched }
}

const bits = (n: number) => `${n} bit${n === 1 ? '' : 's'}`

/** A wire that makes `to` wait for `from` within a cycle. */
type Edge = { from: string; to: string; wire: Wire }

/**
 * Orders the components so each comes after the ones it waits for (Kahn's algorithm:
 * repeatedly take one that waits for nothing left). `stuck` has those in a loop or after one.
 */
function sortByEdges(ids: string[], edges: readonly Edge[]): { order: string[]; stuck: string[] } {
    // Sets, so several wires between the same two components count once.
    const next = new Map(ids.map(id => [id, new Set<string>()]))
    for (const { from, to } of edges) next.get(from)!.add(to)
    const waitingFor = new Map(ids.map(id => [id, 0]))
    for (const after of next.values())
        for (const id of after) waitingFor.set(id, waitingFor.get(id)! + 1)

    const order = ids.filter(id => waitingFor.get(id) === 0)
    // `order` grows as it's walked, so it's also the queue.
    for (const id of order)
        for (const after of next.get(id)!) {
            waitingFor.set(after, waitingFor.get(after)! - 1)
            if (waitingFor.get(after) === 0) order.push(after)
        }
    return { order, stuck: ids.filter(id => waitingFor.get(id)! > 0) }
}

/**
 * The separate loops among the `stuck` components. Two components are in the same loop when
 * each can be reached from the other; one that only comes after a loop can't reach back.
 */
function findLoops(stuck: readonly string[], edges: readonly Edge[]): Problem[] {
    const reachable = new Map(stuck.map(id => [id, reachableFrom(id, edges)]))
    const problems: Problem[] = []
    const done = new Set<string>()
    for (const id of stuck) {
        if (done.has(id) || !reachable.get(id)!.has(id)) continue
        const loop = stuck.filter(other => reachable.get(id)!.has(other) && reachable.get(other)!.has(id))
        for (const member of loop) done.add(member)
        const names = loop.map(member => `"${member}"`).join(', ')
        const message = loop.length === 1
            ? `${names} feeds its own input in a loop, with no register to break it.`
            : `${names} feed each other in a loop, with no register to break it.`
        const wires = edges.filter(e => loop.includes(e.from) && loop.includes(e.to)).map(e => e.wire)
        problems.push(error('loop', message, { components: loop, wires }))
    }
    return problems
}

/** Every component that `start` leads to. It includes `start` itself only if there's a way back. */
function reachableFrom(start: string, edges: readonly Edge[]): Set<string> {
    const found = new Set<string>()
    const queue = [start]
    for (const id of queue)
        for (const { from, to } of edges)
            if (from === id && !found.has(to)) {
                found.add(to)
                queue.push(to)
            }
    return found
}

function unconnectedInputs(ports: ReadonlyMap<string, PortInfo>, touched: ReadonlySet<string>): Problem[] {
    return [...ports].filter(([ref, { type }]) => type === 'input' && !touched.has(ref)).map(([ref, { id }]) => ({
        severity: 'warning', code: 'unconnected-input', message: `Nothing is wired to "${ref}", so it reads 0.`,
        components: [id], wires: [], port: ref,
    }))
}
