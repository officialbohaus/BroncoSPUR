import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * Manual control: control signals set by hand instead of decoded from an instruction
 * (the switch bank in docs/BroncoSPUR/Decisions/Control Signals.md). One output per
 * signal, named after it, holding its value until it's set again: clock edges don't
 * change it. `signals` maps each name to its width, in port order; `initial` gives
 * starting values (missing ones start at 0).
 */
export default ({ signals = { out: 1 }, initial = {} }: {
    signals?: Record<string, number>
    initial?: Record<string, number>
} = {}): ComponentDef<Record<string, number>> => {
    const names = Object.keys(signals)
    return {
        inputs: [],
        outputs: names.map(name => ({ name, width: signals[name] })),
        combInputs: [],
        initState: () => Object.fromEntries(names.map(n => [n, trunc(initial[n] ?? 0, signals[n])])),
        evaluate: (_in, state) => ({ ...state }),
        set: (state, key, value) => {
            if (!(key in signals)) throw new Error(`SwitchBank: no signal "${key}" (has ${names.join(", ")})`)
            return { ...state, [key]: trunc(value, signals[key]) }
        },
    }
}
