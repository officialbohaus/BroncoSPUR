---
title: "Simulator"
---

`src/sim/simulator.ts`, owned by Brad. The `Simulator` turns a `Circuit` into something that runs: it builds every component, works out an evaluation order, and turns one `Cycle` into the next. It keeps no current cycle and no history: each `Cycle` (`src/sim/cycle.ts`) is a finished, read-only object, and the UI's `Session` keeps the list of them. Its public API is specified in the [API Contract](../API%20Contract.md); the rules behind it are in [Simulation Semantics](../Decisions/Simulation%20Semantics.md). This page explains how it works inside.

## What it keeps

| Field | Type | Holds |
|---|---|---|
| `defs` | `Map<id, ComponentDef>` | Each component's definition, from `library[type](params)` |
| `ports` | `Map<"id.port", { port, type }>` | Every port with its width and whether it's an input or an output |
| `driver` | `Map<"id.port", "id.port">` | For each connected input, the output that drives it |
| `order` | `string[]` | Component ids in evaluation order (topological) |
| `circuit` | `Circuit` | The circuit as given, which every cycle carries |

And what each `Cycle` holds:

| Field | Type | Holds |
|---|---|---|
| `number` | `number` | The cycle's number, from 0 |
| `circuit` | read-only `Circuit` | The circuit it ran on |
| `values` | `ReadonlyMap<"id.port", number>` | The value of every **output** port |
| `states` | `ReadonlyMap<id, unknown>` | Each stateful component's state (a Register's number, a memory's `Map`); `undefined` for stateless ones |

Only outputs have stored values. An input's value is always its driver's value, read on demand: `readInputs` in `cycle.ts` collects a component's inputs, for the simulator as it settles and for `cycle.inputs()` after.

## Building: the constructor

`new Simulator(circuit)` runs three steps, and any of them can throw a readable `Error`:

1. **`instantiate`**: for each component, checks the id (no `.`, no duplicates), looks up its factory in `library` (unknown type → error), calls it with `params`, stores the def, and registers its ports. It also checks every name in `combInputs` is a real input.
2. **`connect`**: for each wire, `parseWire` checks both ends exist, the source is an output, the destination is an input, and the widths match exactly. Then it records `driver[to] = from`, refusing an input that already has a driver.
3. **`topoSort`**: orders the components so each one is evaluated after everything it combinationally depends on (see below). A combinational loop is an error that names the components involved.

Nothing has run yet. **`start(words?, base = 0)`** makes cycle 0: every component's `initState()`, settled once. A fault that only shows in the values, such as a misaligned address, throws here.

## Evaluation order

Not every wire is a same-cycle dependency. A `Register`'s `q` output depends only on its stored state, not on its `d` input in the same cycle. Each `ComponentDef` says which inputs affect its outputs immediately through `combInputs` (the Register's is `[]`; the Adder's is `['a', 'b']`).

`topoSort` builds a graph with an edge from component A to component B only when A drives one of B's **combinational** inputs, then runs Kahn's algorithm: repeatedly take a component with no remaining incoming edges. This is why feedback through a register (the PC loop in every datapath) is fine, while a loop through only combinational parts is rejected: its components never reach zero incoming edges, and are listed in the error.

## Settling

`settle(number, states)` makes a `Cycle` from component states. It walks `order` once. For each component it reads its inputs (`readInputs`: each input gets its driver's value, or 0 if unconnected or not computed yet), calls `evaluate(inputs, state)`, and stores every output **truncated to the port's width** (`trunc`). An output the component forgot to return reads as 0. Because the order is topological, one pass is enough; there's no iterating to a fixed point.

## Stepping the clock

`step(cycle)` returns the next cycle. It's a real edge-triggered clock in two phases:

1. **Compute**: for every component with a `clock` function, compute its next state from the given cycle's settled inputs and state.
2. **Settle**: make the new cycle from all the next states at once.

Because every next state is computed from the same finished cycle, the order components are visited in doesn't matter. Two registers swapping values (A→B, B→A) works, and there's a test for exactly that.

If a component throws, there's simply no new cycle. The one given is untouched, so there's nothing to undo.

## Going back, and Reset

Going back isn't the simulator's job: whoever holds an earlier cycle can use it again. The `Session` keeps the list, so Back drops the last cycle (see [UI Architecture](UI%20Architecture.md)).

`reset(first, now)` gives cycle 0 again: `first`, which `start` returned, but with the hand-set inputs (a `SwitchBank`'s signals) as they are in `now`.

`set(cycle, id, key, value)` changes one hand-set input between clock edges. It returns a new cycle with the same number.

**Cycles share state.** A component that didn't change keeps the same state object from one cycle to the next, and nothing is copied. So a component must return new state, never change the state it was given: that would rewrite cycles already run. `test/sim/readOnly.test.ts` runs every stateful component in the library and fails if one does.

## Loading a program

`start(words, base = 0)` puts a program into the one component whose def has a `load` hook (`InstrMem`): `base` must be word-aligned, and there must be exactly one component that accepts a program. The program is part of cycle 0, so it survives `reset()`; loading another is another `start()`.

## Reading values

These are on the `Cycle`:

- **`get("alu.out")`** returns an output's value. It throws for an input port and for an unknown port.
- **`input("alu.a")`** returns an input's value, or `undefined` when nothing is wired to it (the component itself reads 0). It throws for an output port and for an unknown port.
- **`inputs("alu")`** returns all of a component's inputs by name, as the component reads them: an unconnected one is 0. It throws for an unknown component.
- **`inspect<T>("pc")`** returns a component's state, or `undefined` if it's stateless, and throws for an unknown id. It isn't a copy, so it's typed read-only. Shapes per component are in the [API Contract](../API%20Contract.md).

## Errors

Every error is a plain `Error` with a message naming the culprit, e.g. `wire[pc.q -> add.c]: port add.c doesn't exist` or `Combinational loop: … a, b`. Structured errors (a code plus the culprit's id, for highlighting in an editor) are planned in #8.

## Tests

`test/sim/simulator.test.ts` covers:
- **running** small PC circuits (through an Adder, and through the ALU)
- **the two-phase clock**: "all registers sample their inputs before any output updates" (the swap case), and a value advancing exactly one register per cycle
- **`reset`**: restoring every register, changing nothing at cycle 0, matching a freshly built simulator
- **a throwing step** leaving the cycle it was given unchanged
- **`get`** (unknown and input ports throw), and building a register fed by a later component
- **`input`**: the driver's value, `undefined` when unconnected
- **`inputs`**: all of a component's inputs, 0 when unconnected, empty for a component without inputs
- **`inspect`**: a register's state on each cycle, `undefined` for stateless components

Programs and InstrMem are tested in `test/sim/memory.test.ts`, and Back and its limit in `test/ui/session/history.test.ts`. See [Testing](Testing.md).
