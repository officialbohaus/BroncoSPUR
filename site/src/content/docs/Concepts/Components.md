---
title: "Components"
---

How a component is defined, instantiated and brought to life. This was moved here from the long comment in `src/sim/components/basic.ts`.

## Four pieces

| Piece | What it is | Holds state? |
|---|---|---|
| `ComponentDef` | The internal logic of a component type: its ports, `evaluate`, and optionally `clock` / `initState`. Comparable to a class in Java. | No |
| Factory (`adder`, `register`, …) | A function that takes a `params` object and returns a `ComponentDef`. Comparable to a constructor. | No |
| `ComponentInstance` | A JSON object `{ id, type, params? }` that puts one specific component in a circuit. | No |
| `Simulator` | Takes a `Circuit` (`ComponentInstance[]` + `Wire[]`), looks up each `type` in `library`, calls the factory with `params`, and keeps every instance's state and port values in its own Maps. | **Yes** |

Why have instances at all? Picture two registers in one circuit. Their logic is identical (the same `ComponentDef`), but they are different parts of the circuit. If they shared state, there would be no point in having two. A `ComponentInstance` wraps the logic in a unique `id`, and that id names its ports (`pc.q`, `add.a`).

`Circuit`, `Wire`, `ComponentInstance` and the `params` are all plain JSON. None of them hold values. That keeps circuits portable, so they can be saved, shared or loaded as presets. It also means the same `Circuit` can run in several simulators at once without data leaking between them. **A `Circuit` is just data; it takes a `Simulator` to give it life.**

## Why factories take one `params` object

The simulator instantiates every component in the same generic way: `library[type](params)`. It can't know what arguments each component type wants. If factories took separate positional arguments, the simulator would need special code for every one. Instead, every factory takes a single object and pulls out the fields it cares about:

```ts
export const comp = ({ width = 32, options = 0, initial = 1 } = {}): ComponentDef => ({ ... })
```

That destructuring does two things:
1. It names the parameters the `ComponentDef`'s methods will use.
2. It gives each one a default, in case the JSON leaves it out.

So you only specify what differs from the default:

```ts
comp({ width: 16 })   // width = 16, options = 0, initial = 1
```

The trailing `= {}` gives the params object *itself* a default. Without it, a JSON instance with no `params` field (`{ id: 'add', type: 'Adder' }`) would call `adder(undefined)`, and destructuring `undefined` throws. With it, you can just write:

```ts
comp()                // all defaults
```

The trade-off: nothing guarantees at compile time that `params` has the right fields. The defaults are what keep missing fields safe at runtime.

## The fields of a `ComponentDef`

```ts
export const comp = ({ width = 32, initial = 0 } = {}): ComponentDef<number> => ({
    inputs:  [{ name: 'in1', width }],   // input ports: name + bit width
    outputs: [{ name: 'out1', width }],  // output ports
    combInputs: ['in1'],                 // inputs that can change outputs in the same cycle
    initState: () => initial,            // optional: state at cycle 0
    evaluate: ({ in1 }, state) => ({ out1: in1 + state }),  // inputs + state → outputs
    clock: ({ in1 }, state) => state + in1,                 // optional: inputs + state → next state
})
```

### `inputs` / `outputs`

The names and bit widths of the component's ports. Any destructured param can be used here, so a component can have ports of different widths:

```ts
const comp = ({ w1 = 32, w2 = 16 } = {}) => ({
    inputs: [{ name: 'in1', width: w1 }, { name: 'in2', width: w2 }],
    ...
})
```

A wire's two ends must have exactly the same width.

### `combInputs`

The inputs that affect the outputs *within the same cycle* (combinational paths). The simulator uses them to topologically sort components, so that each component is evaluated after the components feeding it. A register lists none, because its output depends only on its stored state. That's why loops through a register are allowed, while a loop made purely of combinational paths is an error.

### `initState?: () => S`

The initial state. `S` is any JS value that persists between cycles. Components without state leave this out.

### `evaluate(inputs, state): Values`

Computes the outputs from the current inputs and state. It receives **one object** containing every input port by name (destructure it: `({ a, b }) => ...`). It returns an object whose keys are the output port names. The simulator truncates each output to its port's width.

### `clock?(inputs, state): S`

What happens on the clock edge. It returns the *next* state, computed from the current inputs and state. Components without it are purely combinational. See [Simulation Semantics](../Decisions/Simulation%20Semantics.md) for how all clocks commit together.
