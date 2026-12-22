import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * Manual control: control signals set by hand instead of decoded from an instruction. One
 * output per signal, named after it, which keeps its value until it's set again. On the
 * canvas each signal is a switch to click.
 *
 * @param [signals={ out: 1 }] The signals, in port order: each one's name and width in
 *    bits.
 * @param [initial={}] Starting values, by signal name. Signals not listed start at 0.
 * @port out With the default `signals`, the one 1-bit output. In general there's one
 *    output per signal, named after it and as wide as `signals` says.
 * @behavior Its state is each signal's value. `Simulator.set(cycle, id, name, value)` changes one
 *    between clock edges (the canvas's switches call it); the value is truncated to the
 *    signal's width, and a name that isn't a signal throws. Clock edges don't change the
 *    values. Back restores the values a cycle had; Reset keeps the current ones.
 * @example { id: 'control', type: 'SwitchBank', params: { signals: { sel: 1, ALUOp: 2 } } }
 * @note Every output is a control signal, like Control's (`controlOutputs`), so its wires are
 *    drawn as amber control wires.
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
        controlOutputs: names,
        initState: () => Object.fromEntries(names.map(n => [n, trunc(initial[n] ?? 0, signals[n])])),
        evaluate: (_in, state) => ({ ...state }),
        set: (state, key, value) => {
            if (!(key in signals)) throw new Error(`SwitchBank: no signal "${key}" (has ${names.join(", ")})`)
            return { ...state, [key]: trunc(value, signals[key]) }
        },
    }
}
