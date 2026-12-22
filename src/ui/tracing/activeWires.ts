// Which inputs are actually used this cycle, so
// the wires feeding them can be highlighted ("active") and the rest dimmed.
//
// Works backwards from the clock edge. The roots are the inputs a stateful component
// consumes on the edge (pc.d always; writeReg/writeData only while regWrite is 1;
// addr/writeData only while memWrite is 1). From there, every output a used input is
// wired to is live, and a live output pulls in the inputs it depends on given this
// cycle's values: a mux uses `sel` and only the selected input, DataMem reads `addr`
// only while memRead is 1, an AND with a 0 input doesn't need the other one, and
// so on. A wire is active when the input it feeds is used.
//
// Production version: this belongs on ComponentDef (e.g. `uses(inputs)`), next to
// `evaluate`, so each component states its own dependencies.
import type { Cycle } from '#src/sim/cycle.ts'
import type { Values } from '#src/sim/types.ts'
import { perCycle } from '#src/session/perCycle.ts'

/** How one component type uses its inputs. */
type Uses = {
    /** Inputs consumed on the clock edge. */
    clock?(v: Values): string[]
    /** Inputs an output depends on. Missing: every input. */
    deps?(output: string, v: Values): string[]
}

/**
 * Per-type rules. A type that isn't here uses every input for every output and
 * consumes nothing on the clock edge. A new stateful type needs an entry.
 */
const RULES: Record<string, Uses> = {
    Register: { clock: () => ['d'], deps: () => [] },
    Constant: { deps: () => [] },
    Mux2: { deps: (_, v) => ['sel', v.sel ? 'b' : 'a'] },
    // A 0 input decides an AND on its own (Branch = 0 makes zero irrelevant). If both
    // are 0, `a` gets the credit: in MIPS that's Branch, the control signal.
    And: { deps: (_, v) => v.a === 0 ? ['a'] : v.b === 0 ? ['b'] : ['a', 'b'] },
    RegFile: {
        clock: v => v.regWrite ? ['regWrite', 'writeReg', 'writeData'] : ['regWrite'],
        deps: o => [o === 'readData1' ? 'readReg1' : 'readReg2'],
    },
    DataMem: {
        clock: v => v.memWrite ? ['memWrite', 'addr', 'writeData'] : ['memWrite'],
        deps: (_, v) => v.memRead ? ['memRead', 'addr'] : ['memRead'],
    },
    AluControl: { deps: (_, v) => v.ALUOp === 0b10 ? ['ALUOp', 'funct'] : ['ALUOp'] },
}

/** The inputs one of a component's outputs depends on, given its inputs' values. */
const inputsBehind = (type: string, output: string, inputs: Values): string[] =>
    RULES[type]?.deps?.(output, inputs) ?? Object.keys(inputs)

/** What's in use this cycle. */
type Activity = {
    /** Input ports ("id.port") used this cycle. */
    used: Set<string>
    /** Output ports ("id.port") whose value something uses this cycle. */
    live: Set<string>
}

/** Marks the clock-edge inputs used, then walks back through drivers and their dependencies. */
function compute(cycle: Cycle): Activity {
    const { components, wires } = cycle.circuit
    const driver = new Map(wires.map(w => [w.to, w.from]))
    const componentType = new Map(components.map(c => [c.id, c.type]))

    const used = new Set<string>()
    const liveOutputs = new Set<string>()
    const work: string[] = []
    const markUsed = (id: string, inputs: string[]) => {
        for (const name of inputs) {
            const ref = `${id}.${name}`
            if (used.has(ref)) continue
            used.add(ref)
            const src = driver.get(ref)
            if (src !== undefined && !liveOutputs.has(src)) { liveOutputs.add(src); work.push(src) }
        }
    }

    for (const [id, type] of componentType) {
        const clock = RULES[type]?.clock
        if (clock) markUsed(id, clock(cycle.inputs(id)))
    }
    while (work.length) {
        const [id, output] = work.pop()!.split('.')
        markUsed(id, inputsBehind(componentType.get(id)!, output, cycle.inputs(id)))
    }
    return { used, live: liveOutputs }
}

/**
 * The inputs of component `id` that its `output` depends on this cycle (the same rules
 * as above: a mux only its `sel` and selected input, and so on). Field tracing
 * (fieldTrace.ts) uses it to follow a value forward.
 */
export function dependencies(cycle: Cycle, id: string, output: string): string[] {
    const c = cycle.circuit.components.find(c => c.id === id)
    return c ? inputsBehind(c.type, output, cycle.inputs(id)) : []
}

/** The used inputs and live outputs of a cycle. Worked out once per cycle and shared by every wire and node. */
export const activity = perCycle(compute)

/** Every input port ("id.port") that is used this cycle. */
export const activeInputs = (cycle: Cycle) => activity(cycle).used

/** Whether a port is active: an input that is used, or an output that something uses. */
export const isActivePort = (a: Activity, port: string) => a.used.has(port) || a.live.has(port)
