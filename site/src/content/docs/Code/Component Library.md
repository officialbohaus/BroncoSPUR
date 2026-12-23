---
title: "Component Library"
---

`src/sim/components/`, `src/sim/shared/`, `src/sim/library.ts`, `src/sim/component.ts`, `src/sim/bits.ts`, `src/sim/types.ts`, owned by Brad. What a component is, how the library exposes them, the bit helpers and the types. The components themselves are listed in the generated [Component Reference](Component%20Reference.md). For *why* components are factories returning a `ComponentDef`, read [Components](../Concepts/Components.mdx) first.

## A component in one paragraph

A component type is a **factory**: a function from a `params` object to a `ComponentDef`, made with `component`. It carries its `summary` and its `params` as data: what each one sets, its default and its limits. The def lists its `inputs` and `outputs` (name, bit width and what each carries), which inputs affect outputs in the same cycle (`combInputs`), an `evaluate(inputs, state) → outputs` function, and, if it holds state, `initState()` and `clock(inputs, state) → nextState`. It also says which inputs it used (`clockUses`, `outputUses`) and which outputs are control signals (`controlOutputs`). A def can also have a `load(words, base) → state` hook if it accepts a program. Defs hold no values; the [Simulator](Simulator.md) keeps all state and values.

```ts title="src/sim/components/State/Register.ts"
// Its doc comment is left out.
export default component({
    summary: 'A register: stores `d` on each clock edge, and outputs the stored value on `q`. Used as the PC.',
    params: {
        width: width('Width of `d` and `q`, in bits.'), // [!callout /width:/] A width is 1 to 32, and 32 by default.
        initial: number('The value it holds at cycle 0, and again after Reset.', { default: 0 }),
    },
    build: ({ width, initial }): ComponentDef<number> => ({
        inputs: [{ name: 'd', width, about: 'The value stored on the next clock edge.' }],
        outputs: [{ name: 'q', width, about: 'The stored value.' }],
        combInputs: [], // [!callout /combInputs/] q doesn't depend on d in the same cycle.
        initState: () => initial,
        evaluate: (_in, state) => ({ q: state }),
        clock: ({ d }) => d, // [!callout /clock/] On the edge, the next state is d.
        clockUses: () => ['d'],
    }),
})
```

## The components

Every component, with its params, defaults, ports and examples, is in the generated [Component Reference](Component%20Reference.md): it's generated from each component's own file, so it can't drift from the code. Each component lives in its own file, `src/sim/components/<Category>/<Type>.ts`; helpers shared by several (`ALU_OP` in `shared/aluOps.ts`, the decode tables in `shared/decodeTables.ts`, the two-input gate builder in `shared/gates.ts`) live in `src/sim/shared/`.

What each component does, including its gotchas (decoders never throwing, `Slice`'s `in` input being a keyword, `slt` needing the width), is in its file and so in the reference.

## The library

`library.ts` maps each type name to its factory. It's the generated index of `src/sim/components/` re-exported, so adding a type's file registers it ([Adding a Component](Adding%20a%20Component.md)):

```ts
export const library: Record<string, ComponentFactory> = components   // from components/index.ts
```

The `Simulator` instantiates every component the same way: `library[type](params)`, after checking that `params` has only keys the type declares. The factory checks each value against its limits. These expose the library to the UI without exposing `ComponentDef`'s internals:

- **`describe(type, params?)`** calls the factory and returns copies of its `inputs` and `outputs`. Params apply, so `describe('Slice', { hi: 25, lo: 21 })` reports a 5-bit `out`. Ports are therefore defined in exactly one place, the component, and the UI reads widths this way to draw handles and choose formats. Throws on an unknown type. For a circuit that may have errors, `tryDescribe(component)` in `checkCircuit.ts` gives `null` instead.
- **`describeType(type)`** gives its `summary` and `params`: each param's `kind`, `about`, `default` and limits. It's for a library that explains each component ([#31](https://github.com/officialbohaus/BroncoSPUR/issues/31)) and a form that edits one ([#33](https://github.com/officialbohaus/BroncoSPUR/issues/33)). `paramProblem` in `component.ts` says why a value isn't allowed. Throws on an unknown type.
- **Every type name** is `Object.keys(library)`. The UI's registry test walks it to check every type can be drawn.

Because `describe(type)` and two tests call factories with **no** params, every param has a default. That's why `Slice` defaults to the whole input instead of requiring `hi` and `lo`.

## Bit helpers (`bits.ts`)

| Helper | Does | Example |
|---|---|---|
| `mask(w)` | `2^w − 1`: the low `w` bits set | `mask(4)` = `0b1111` |
| `trunc(v, w)` | Keeps the low `w` bits, as an unsigned number | `trunc(-1, 8)` = 255 |
| `toSigned(v, w)` | Reads a `w`-bit value as two's complement | `toSigned(0xFFFC, 16)` = −4 |
| `bits(v, hi, lo)` | Bits `hi` down to `lo`, shifted down | `bits(0x8D090004, 31, 26)` = 0x23 |

JavaScript numbers are doubles, and its bitwise operators work on signed 32-bit integers. `trunc` ends with `>>> 0` to turn the result back into an unsigned number, which is what keeps every value in the sim unsigned.

## Types (`types.ts`)

`Port`, `ComponentDef`, `ComponentInstance` (`{ id, type, params? }`), `Wire` (`{ from, to }`), `Circuit` (`{ version: 1, components, wires }`), and the layout types: `ComponentPos`, `WirePoint`, `Layout` (`{ nodes, wires? }`) and `CircuitFile` (`Circuit & { layout }`). `CircuitDesign` is a `CircuitFile` whose component entries are checked against the library (`ComponentEntry`, from the generated index), for circuits written by hand. The [API Contract](../API%20Contract.md) lists them with their rules.

## Adding a component

See [Adding a Component](Adding%20a%20Component.md): one file that describes itself, a UI registry entry, and the generated index and reference sheet do the rest.
