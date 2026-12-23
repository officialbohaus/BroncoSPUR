// Which inputs are actually used this cycle, so the UI can highlight the wires feeding them
// ("active") and dim the rest.
//
// Works backwards from the clock edge. The roots are the inputs a component's clock edge uses
// (pc.d always; writeReg/writeData only while regWrite is 1). From there, every output a used
// input is wired to is live, and a live output pulls in the inputs it depends on given this
// cycle's values: a mux uses `sel` and only the selected input, and so on. A wire is active
// when the input it feeds is used. Each component says which inputs it uses, in its own
// definition (`clockUses` and `outputUses`, src/sim/types.ts); this only follows the wires.
import type { Cycle } from '#src/sim/cycle.ts'
import { perCycle } from './perCycle.ts'

/** What's in use this cycle. */
type Activity = {
    /** Input ports ("id.port") used this cycle. */
    used: Set<string>
    /** Output ports ("id.port") whose value something uses this cycle. */
    live: Set<string>
}

/** Marks the clock-edge inputs used, then walks back through drivers and what they depend on. */
function compute(cycle: Cycle): Activity {
    const { components, wires } = cycle.circuit
    const driver = new Map(wires.map(w => [w.to, w.from]))

    const used = new Set<string>()
    const live = new Set<string>()
    const work: string[] = []
    const markUsed = (inputs: string[]) => {
        for (const input of inputs) {
            if (used.has(input)) continue
            used.add(input)
            const source = driver.get(input)
            if (source !== undefined && !live.has(source)) { live.add(source); work.push(source) }
        }
    }

    for (const { id } of components) markUsed(cycle.usedByClock(id))
    while (work.length) markUsed(cycle.usedByOutput(work.pop()!))
    return { used, live }
}

/** The used inputs and live outputs of a cycle. Worked out once per cycle and shared by every wire and node. */
export const activity = perCycle(compute)

/** Every input port ("id.port") that is used this cycle. */
export const activeInputs = (cycle: Cycle) => activity(cycle).used

/** Whether a port is active: an input that is used, or an output that something uses. */
export const isActivePort = (a: Activity, port: string) => a.used.has(port) || a.live.has(port)
