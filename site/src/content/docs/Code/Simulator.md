---
title: "Simulator"
---

`src/sim/simulator.ts`, owned by Brad. The `Simulator` turns a `Circuit` into something that runs: it builds every component, works out an evaluation order, settles the wire values, and steps the clock with a rewindable history. Its public API is specified in the [API Contract](../API%20Contract.md); the rules behind it are in [Simulation Semantics](../Decisions/Simulation%20Semantics.md). This page explains how it works inside.

## What it keeps

| Field | Type | Holds |
|---|---|---|
| `defs` | `Map<id, ComponentDef>` | Each component's definition, from `library[type](params)` |
| `state` | `Map<id, any>` | Each stateful component's current state (a Register's number, a memory's `Map`); `undefined` for stateless ones |
| `ports` | `Map<"id.port", { port, type }>` | Every port with its width and whether it's an input or an output |
| `values` | `Map<"id.port", number>` | The current value of every **output** port |
| `driver` | `Map<"id.port", "id.port">` | For each connected input, the output that drives it |
| `order` | `string[]` | Component ids in evaluation order (topological) |
| `history` | `(SimState \| null)[]` | A ring buffer of past `{ state, values }` snapshots |
| `historyBalance` | `number` | How many `back()` calls the buffer can still serve |
| `initSimState` | `SimState` | The cycle-0 snapshot that `reset()` restores |
| `cycle`, `HISTORY_SIZE` | `number` | The current cycle; the buffer length (default 1000) |

Only outputs have stored values. An input's value is always its driver's value, read on demand (`readInputs`).

## Building: the constructor

`new Simulator(circuit, historyLength = 1000)` runs four steps, and any of them can throw a readable `Error`:

1. **`instantiate`**: for each component, checks the id (no `.`, no duplicates), looks up its factory in `library` (unknown type → error), calls it with `params`, stores the def and its `initState()`, and registers its ports. It also checks every name in `combInputs` is a real input.
2. **`connect`**: for each wire, `parseWire` checks both ends exist, the source is an output, the destination is an input, and the widths match exactly. Then it records `driver[to] = from`, refusing an input that already has a driver.
3. **`topoSort`**: orders the components so each one is evaluated after everything it combinationally depends on (see below). A combinational loop is an error that names the components involved.
4. **`settle`** once, then sets `cycle = 0`, an empty history and the cycle-0 snapshot.

## Evaluation order

Not every wire is a same-cycle dependency. A `Register`'s `q` output depends only on its stored state, not on its `d` input in the same cycle. Each `ComponentDef` says which inputs affect its outputs immediately through `combInputs` (the Register's is `[]`; the Adder's is `['a', 'b']`).

`topoSort` builds a graph with an edge from component A to component B only when A drives one of B's **combinational** inputs, then runs Kahn's algorithm: repeatedly take a component with no remaining incoming edges. This is why feedback through a register (the PC loop in every datapath) is fine, while a loop through only combinational parts is rejected: its components never reach zero incoming edges, and are listed in the error.

## Settling

`settle()` walks `order` once. For each component it reads its inputs (`readInputs`: each input gets its driver's value, or 0 if unconnected or not computed yet), calls `evaluate(inputs, state)`, and stores every output **truncated to the port's width** (`trunc`). An output the component forgot to return reads as 0. Because the order is topological, one pass is enough; there's no iterating to a fixed point.

## Stepping the clock

`step()` is a real edge-triggered clock in two phases:

1. **Compute**: for every component with a `clock` function, compute its next state from the *current* settled inputs and its current state. Nothing is written yet.
2. **Commit**: write all the next states at once, then `settle()` once.

Because nothing is committed until every next state is computed, the order components are visited in doesn't matter. Two registers swapping values (A→B, B→A) works, and there's a test for exactly that.

Before stepping, the current `{ state, values }` is saved into the history buffer.

## History, back and reset

`history` is a **ring buffer** of `HISTORY_SIZE` slots, indexed by `cycle % HISTORY_SIZE`:

- `step()` saves a snapshot at the current cycle's slot, then advances.
- `back()` restores the snapshot in the previous cycle's slot (state **and** values, so no settle is needed), clears that slot, and decrements `cycle`. It **throws** if `canBack` is false; the UI checks first.
- `historyBalance` counts how many `back()`s the buffer can still serve. It goes down with each `back()` and back up (to at most `HISTORY_SIZE`) with each `step()`, so after many steps you can go back exactly `HISTORY_SIZE` cycles.
- `canBack` is `cycle > 0 && historyBalance > 0`.
- `reset()` restores `initSimState` (state cloned with `structuredClone`, values copied), sets `cycle = 0` and clears the history. It does nothing if there's no history (at cycle 0), and it works however far past the cap you've stepped.

Snapshots store values as well as state. (The original plan in [Simulation Semantics](../Decisions/Simulation%20Semantics.md) said values would be recomputed after restoring; storing them avoids a settle on every `back()`.)

## Loading a program

`load(words, base = 0)` puts a program into the one component whose def has a `load` hook (`InstrMem`):

1. `base` must be word-aligned, and there must be exactly one component that accepts a program.
2. It clones the cycle-0 state, replaces that component's state with `def.load(words, base)`, settles, and makes the result the new cycle-0 state (`initSimState`), with an empty history.

So the program survives `reset()`, and loading again replaces it.

## Reading values

- **`get("alu.out")`** returns an output's current value. It throws for an input port (read the output that drives it instead) and for an unknown port.
- **`inspect<T>("pc")`** returns a `structuredClone` of a component's state, or `undefined` if it's stateless, and throws for an unknown id. Changing the copy can't affect the sim. Shapes per component are in the [API Contract](../API%20Contract.md).

## Errors

Every error is a plain `Error` with a message naming the culprit, e.g. `wire[pc.q -> add.c]: port add.c doesn't exist` or `Combinational loop: … a, b`. Structured errors (a code plus the culprit's id, for highlighting in an editor) are planned in #8.

## Tests

`test/sim/simulator.test.ts` covers:
- **running** small PC circuits (through an Adder, and through the ALU)
- **the two-phase clock**: "all registers sample their inputs before any output updates" (the swap case), and a value advancing exactly one register per cycle
- **`back`**: `canBack`, walking back through every cycle, throwing at cycle 0 without changing anything, recomputing the same future after stepping forward again
- **`reset`**: restoring every register, clearing history, being a no-op at cycle 0, matching a freshly built simulator
- **the history cap**: the default of 1000, exactly `CAP` backs, wrapping the ring buffer three times over and still serving the most recent cycles, earning undo budget back by stepping, reused slots holding new state, and reset beyond the cap
- **`get`** (unknown and input ports throw), and building a register fed by a later component
- **`inspect`**: a register's state through steps and backs, `undefined` for stateless components

`load()` and InstrMem are tested in `test/sim/memory.test.ts`. See [Testing](Testing.md).
