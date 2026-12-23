---
title: "API Contract"
---

The interface between the sim and the UI. Changes to it are made by pull request like any other, and each one is recorded in the [change log](#change-log) with a date. The rules behind it are in [Decisions/Datamodel](Decisions/Datamodel.md), [Decisions/Simulation Semantics](Decisions/Simulation%20Semantics.md) and [Decisions/UI](Decisions/UI.md).

## Rules that apply everywhere

- **Port references** are strings of the form `"componentId.portName"`, e.g. `"alu.out"`. Component ids can't contain `.`.
- **Values** are plain JS `number`s, **unsigned**, and already truncated to the port's width (a 32-bit value is between `0` and `0xFFFFFFFF`). The UI handles signed display with `toSigned(v, width)` from `#sim/bits`.
- **Errors** are thrown as `Error` with a readable message. A circuit that can't be built throws a `CircuitError`, which also lists its [problems](#problems-simcheckcircuit).
- **Cycles are read-only.** Nothing a `Cycle` gives may be changed: cycles share their state. The types enforce it.
- **Import paths** use the `#sim/*` alias (`#sim/simulator`, `#sim/types`, `#sim/bits`, …).

## Data types (`#sim/types`)

```ts id="types"
type Port = { name: string; width: number; about?: string } // [!ref] `about`: what the port carries.

type ComponentInstance = { id: string; type: string; name?: string; params?: Record<string, any> }
// [!ref] `"id.port"` → `"id.port"`: an output to an input. The two ports' widths must match.
type Wire = { from: string; to: string }

type Circuit = { version: 1; components: ComponentInstance[]; wires: Wire[] }

type ComponentPos = { id: string; x: number; y: number; rotation?: 0 | 90 | 180 | 270 }
type WirePoint = { x: number; y: number }
type Layout = {
    readonly nodes: Readonly<Record<string, Readonly<ComponentPos>>> // [!ref] Keyed by component id.
    readonly wires?: Readonly<Record<string, readonly WirePoint[]>> // [!ref] Bend points, keyed by the wire's `to` port.
}

type CircuitFile = Circuit & { layout: Layout } // [!ref] What a template exports.
```

| Type | Notes |
|---|---|
| `Port`, `Wire`, `Circuit` | |
| `ComponentInstance` | `name` is what the screen shows instead of the id. The `Simulator` ignores it, and two components may share one. |
| `ComponentPos`, `Layout`, `CircuitFile` | The `Simulator` ignores `layout` entirely. |
| `WirePoint`, `Layout.wires` | Hand-placed bend points, edited on the canvas in Edit mode (#16). The router passes each wire through its points in order; a wire with none has no entry, and a layout with none has no `wires`. |

### Layout rules

- **Coordinates** are React Flow pixels at 100% zoom, measured from the node's **top-left** corner. Bend points use the same coordinates.
- **Every component has exactly one `nodes` entry,** and there are no entries for ids that don't exist. Each entry's `id` matches its key. The Simulator can't check this, so every preset's tests do.
- **`rotation`** defaults to `0`. Nothing rotates yet (#73).
- **Wire bend points are keyed by the destination port** (e.g. `"pc.d"`). An input has exactly one driver, so its `to` port identifies the wire. The points are in order from source to destination, and the editor snaps them to the 16px grid.

## `Simulator` (`#sim/simulator`)

```ts
const sim = new Simulator(circuit)          // a CircuitFile also works; layout is ignored
let cycle = sim.start(words)                // cycle 0, with a program if given
cycle = sim.step(cycle)                     // cycle 1; the old one is untouched
cycle.get('pc.q')
```

The constructor checks and orders the circuit. If the check finds an error, it throws a `CircuitError` listing every [problem](#problems-simcheckcircuit). Warnings don't stop it. The `Simulator` holds no current cycle and no history: every method returns a new `Cycle` and leaves the one it was given as it was.

| Member | Returns | What it does |
|---|---|---|
| `sim.start(words?, base = 0)` | `Cycle` | Cycle 0, with every component in its initial state. With a program, `words[i]` goes to byte address `base + 4i` in the circuit's program-holding component (`InstrMem`). **Throws** if a component throws on its first values (e.g. a misaligned address), `base` isn't word-aligned, or a program is given and the circuit doesn't have exactly one component that accepts one. |
| `sim.step(cycle)` | `Cycle` | The next cycle: one clock edge. Every stateful component computes its next state from the same values, then everything settles once. **Throws** if a component throws (e.g. a misaligned `DataMem` access); `cycle` is untouched, so the UI can show the error and carry on. |
| `sim.set(cycle, id, key, value)` | `Cycle` | `cycle` with one hand-set input changed (a `SwitchBank` signal) and everything settled to match. Its number stays the same. **Throws** if the component doesn't exist or can't be set by hand, or has no input `key`. |
| `sim.reset(first, now)` | `Cycle` | Cycle 0 again: `first`, which `start` returned, with the hand-set inputs as they are in `now`. |

## Problems (`#sim/checkCircuit`)

```ts
checkCircuit(circuit: Circuit): Problem[]      // everything wrong with it; empty when nothing is

type Problem = {
  severity: 'error' | 'warning'                // an error stops it from simulating; a warning doesn't
  code: ProblemCode
  message: string                              // for a person to read
  components: string[]                         // ids at fault, to highlight
  wires: Wire[]                                // wires at fault, to highlight
  port?: string                                // unconnected-input only, e.g. "add.b"
}

class CircuitError extends Error { problems: readonly Problem[] }   // what new Simulator() throws
```

| Code | When | Points at |
|---|---|---|
| `bad-id` | An id is empty or contains `.` | the component |
| `duplicate-id` | Several components share an id (one problem per id) | that id |
| `unknown-type` | The type isn't in the library | the component |
| `unknown-param` | A param the type doesn't declare (one problem per param) | the component |
| `bad-params` | A param's value is outside its limits, or the component refuses the combination, e.g. a width of 0, or a `Slice` of bits 40 to 0 from a 32-bit input | the component |
| `missing-port` | A wire names a port that doesn't exist | the wire |
| `wrong-direction` | A wire doesn't run from an output to an input | the wire |
| `width-mismatch` | A wire's two ends have different widths | the wire |
| `driven-twice` | An input has more than one wire, even if some of them are faulty | all of those wires |
| `loop` | Components feed each other with no register between them (one problem per loop) | the components in the loop, and the wires between them |
| `unconnected-input` | **Warning.** Nothing is wired to an input, so it reads 0 | the component, and `port` |
| `cannot-start` | The circuit can be built, but cycle 0 throws. Added by the `Session` when `start` throws, never by `checkCircuit` | nothing |

`checkCircuit` never runs the circuit, so a fault that depends on values, such as a misaligned address, is thrown by `start` or `step` instead. A mistake is listed once, at its cause: a wire's end on a component whose type or params are wrong isn't checked until that is fixed. The wire's other end still is (`missing-port`, `wrong-direction`), and the wire still counts towards `driven-twice`.

`tryDescribe(component)` gives a component's ports as [`describe`](#component-descriptions-simlibrary) does, or `null` when it has a wrong type or params, by the same test as `checkCircuit`. It also gives `controlOutputs`, the names of the outputs that are control signals. Use it for a circuit that may have errors.

`checkCircuit` **throws** a plain `Error` only when a component's own file is wrong (its `combInputs` names something that isn't an input, or its `controlOutputs` something that isn't an output).

## `Cycle` (`#sim/cycle`)

One finished, read-only cycle. Going back means using an earlier one again; the `Session` keeps the list.

| Member | Returns | What it gives |
|---|---|---|
| `cycle.number` | `number` | The cycle's number, from 0. |
| `cycle.circuit` | read-only `Circuit` | The circuit it ran on. |
| `cycle.get(port)` | `number` | The value on an **output** port, e.g. `get("alu.out")`. **Throws** on a port that doesn't exist, and on an input port. |
| `cycle.input(port)` | `number \| undefined` | The value on an **input** port, e.g. `input("alu.a")`: its driver's value, or `undefined` when nothing is wired to it (the component itself reads 0). **Throws** on a port that doesn't exist, and on an output port. |
| `cycle.inputs(id)` | `Values` | **All** of a component's inputs by name, as the component reads them, e.g. `inputs("alu")` → `{ a: 5, b: 3, op: 2 }`. One with nothing wired to it is 0; `input` tells the two apart. **Throws** if `id` isn't in the circuit. |
| `cycle.usedByOutput(port)` | `string[]` | The inputs an output depends on this cycle, e.g. `usedByOutput("mux.out")` → `["mux.sel", "mux.b"]` while `sel` is 1. **Throws** on a port that isn't an output. |
| `cycle.usedByClock(id)` | `string[]` | The inputs the next clock edge uses in a component, e.g. `usedByClock("pc")` → `["pc.d"]`. Empty for a component with no clock. **Throws** if `id` isn't in the circuit. |
| `cycle.inspect<T>(id)` | read-only `T \| undefined` | A component's state, not a copy. Returns `undefined` for stateless components. **Throws** on an unknown component id. The type parameter is only a cast for convenience, e.g. `inspect<Map<number, number>>("imem")`. |
| `cycle.values`, `cycle.states` | `ReadonlyMap` | Every output's value by `"id.port"`, and every component's state by id, for comparing whole cycles. |

### `inspect(id)` return shapes

| Component type | Returns |
|---|---|
| `Register` (e.g. the PC) | `number` |
| `RegFile` | `number[]` with length 32, where index = register number and `[0]` is always `0` |
| `InstrMem`, `DataMem` | `Map<number, number>`: byte address → 32-bit word. It's sparse and its keys are word-aligned. |
| Everything else | `undefined` |

## Component descriptions (`#sim/library`)

The UI needs every component's ports and widths to draw handles and choose value formats. Port side and order come from the UI's own registry.

```ts
describe(type: string, params?: Record<string, any>): { inputs: Port[]; outputs: Port[] }
describeType(type: string): { summary: string; params: Record<string, ParamSpec> }

// The whole numbers allowed: any, unless there are limits. `step` allows only its multiples.
type Limits = { min?: number; max?: number; step?: number }

// `defaultText` is always there when the default is a function.
type ParamSpec = { about: string; defaultText?: string } & (
    | ({ kind: 'number'; default: number | ((params) => number) } & Limits)
    | { kind: 'map'; default: object | ((params) => object); keys?: Limits; values?: Limits }
    | { kind: 'table'; default: object | ((params) => object) }
)
```

| Function | Notes |
|---|---|
| `describe` | Calls the type's own library factory and returns copies of its ports (`name`, `width`, and `about`: what it carries), so ports are defined only once, in the component. Params apply (`describe("Constant", { width: 3 })` gives a 3-bit output). Hides `ComponentDef`'s internals (`evaluate`, `clock`, `combInputs`, `load`). Throws on an unknown type. |
| `describeType` | What the type is: its summary, and each param's `kind` (`number`, `map` or `table`), `about`, `default` and limits (`min`, `max`, `step`; for a map, `keys` and `values`). A map with `keys` takes only keys written in plain decimal: `"8"`, not `"0x8"` or `"08"`. A default that follows another param is a function of the params, with `defaultText` to show for it. Throws on an unknown type. |
| `libraryTypes` | Removed (#84). Only tests used it; they read `Object.keys(library)` instead. |

### Port names the UI can rely on

| Type | Inputs | Outputs | Notes |
|---|---|---|---|
| `Register` | `d` | `q` | |
| `Adder` | `a`, `b` | `sum` | |
| `Constant` | — | `out` | |
| `Mux2` | `a`, `b`, `sel` (1 bit; 0→`a`) | `out` | |
| `Alu` | `a`, `b`, `op` (4 bits, P&H codes) | `out`, `zero` (1 bit) | `ALU_OP` in `shared/aluOps.ts`: `and 0000`, `or 0001`, `add 0010`, `sub 0110`, `slt 0111` (signed). `zero` is 1 when `out` is 0. Throws on an unknown op. |
| `And`, `Or`, `Xor`, `Nand`, `Nor`, `Xnor`, `Not` | see the [Component Reference](Code/Component%20Reference.md) | `out` | |
| `InstrMem` | `addr` (32, word-aligned) | `instr` (32) | Reads `0` at unloaded addresses and throws on a misaligned address. Filled by `sim.start(words)`. |
| `Slice` | `in` (`width`, default 32) | `out` (`hi − lo + 1`) | Params `hi`, `lo` (inclusive bit range) default to the whole input. Throws unless 0 ≤ lo ≤ hi < width. Taps instruction fields, e.g. `{ hi: 25, lo: 21 }` for `rs`. |
| `SignExtend` | `in` (16) | `out` (32) | Params `from` = 16, `to` = 32. |
| `ShiftLeft2` | `in` (32) | `out` (32) | `in << 2`, top bits dropped. |
| `RegFile` | `readReg1`, `readReg2`, `writeReg` (5 each), `writeData` (32), `regWrite` (1) | `readData1`, `readData2` (32) | Writes on the clock edge. `$0` reads 0. A same-cycle read returns the old value. Param `init: { [reg]: value }`. |
| `DataMem` | `addr`, `writeData` (32), `memRead`, `memWrite` (1) | `readData` (32) | `readData` is 0 unless `memRead` is 1. Writes on the clock edge. Throws on a misaligned address only while reading or writing. Param `init: { [byte address]: word }`. Not filled by `start()`. |
| `Control` | `opcode` (6) | `RegDst`, `ALUSrc`, `MemtoReg`, `RegWrite`, `MemRead`, `MemWrite`, `Branch` (1 each), `ALUOp` (2) | P&H names exactly. The table is in `src/sim/shared/decodeTables.ts`. An unknown opcode gives all zeros and **never throws**. |
| `AluControl` | `ALUOp` (2), `funct` (6) | `op` (4) | An unknown funct or `ALUOp` gives add and **never throws**. |

**Control outputs** are the outputs a component lists in `controlOutputs`. Today `Control`, `AluControl` and `SwitchBank` list all of theirs. The UI styles any wire from a control output as a control wire.

## Programs and disassembly

```ts
disassemble(word: number): string        // e.g. 0x8D090004 → "lw $t1, 4($t0)"
```

| Item | Notes |
|---|---|
| `disassemble` (`#sim/tools/disassembler`) | A pure function. Covers `add sub and or slt lw sw beq addi`, and returns `"unknown 0x…"` (8 hex digits) for anything else instead of throwing. Immediates are signed decimal, and `beq` shows its raw word offset (`beq $t0, $t1, -2`). `REG_NAMES` is exported too. |
| Current instruction | In the UI. `disassemble(cycle.inspect("imem").get(cycle.get("pc.q")))` |
| End of program | In the UI. Step is disabled when `cycle.get("pc.q") > max(cycle.inspect("imem").keys())`. |
| Program loading | `sim.start(words)`. Switching programs in the UI means calling `start()` again on the same `Simulator`. |

## Templates

```ts
import { stub } from "#src/templates/stub"     // CircuitFile: PC, +4 adder, +8 ALU, mux
import { mips } from "#src/templates/mips"     // CircuitFile: single-cycle MIPS, the default template
```

| Item | Notes |
|---|---|
| `stub` | 8 components and 9 wires. With `sel = 0` it counts by 4 through `pcAdd`; with `sel = 1` it counts by 8 through `alu`. It covers fan-out (`pc.q`), a stateful node (`pc`), narrow wires (`aluOp` 4-bit, `sel` 1-bit) and a feedback loop. **It has no control wires**, because there's no `Control` yet. |
| `mips` | 23 components and 43 wires: P&H Figure 4.17 without jump. `dmem` starts with `mem[0x0] = 8`. The layout is a first arrangement by column, to be refined by dragging and Copy layout. Demo programs are in `#src/templates/programs` (`demo`, `programs`), each with its expected final registers and memory. |

## Circuit files (`#sim/tools/circuitFile`)

```ts
circuitJson(circuit: CircuitFile): string     // the file's text: { version, components, wires, layout }, pretty-printed
parseCircuit(text: string): CircuitFile        // reads it back; throws a readable Error
```

| Function | Notes |
|---|---|
| `circuitJson` | Writes only the four file keys, so anything else on the object (a template's name, say) never reaches the file. |
| `parseCircuit` | **Throws** on text that isn't JSON, a missing or wrong shape, a `version` other than 1 (saying when it's newer), and ids that are empty, repeated or contain `.`. **Any other error is let through**, so the circuit can be opened and fixed: pass the result to `checkCircuit` before building a `Simulator`. **Forgiving about the layout:** it may be missing or leave components out (the editor places them), entries for unknown ids are dropped, each entry's `id` comes from its key, and malformed wire bend points are dropped. Used by the editor's Import and its autosave (Decisions/Sharing.md). |

## Who does what (UI side)

These are deliberately **not** sim features:
- **Change highlighting.** The UI records `{pc, regs, mem}` after each `step()`, removes the last entry on `back()` and clears the list on `reset()`. "Changed" means a difference between the current entry and the one before it.
- **Value formatting**, the per-port format toggle and pinning.
- **Control-wire classification and dimming**, done when converting the circuit to React Flow nodes and edges.
- **Layout.** Positions are only read from `CircuitFile.layout.nodes`.

## Open items

None. All three were decided on 2026-11-28 (see the change log).

## Change log

- 2026-11-28: First version.
- 2026-11-28: `back()` throws instead of returning `false`, and `canBack` is a getter.
- 2026-11-28: History implemented. The constructor takes an optional history buffer length (default 1000), exposed as `HISTORY_SIZE`. `canBack` goes false once the buffer is used up. `reset()` does nothing at cycle 0 and works past the cap.
- 2026-11-28: `Layout` reshaped to `{ nodes, wires? }` so wire bend points can be added later without breaking the UI. `ComponentPos.rotation` is optional. Layout rules added. `stub` delivered.
- 2026-11-28: Open items decided:
  1. Programs load with `sim.load(words, base = 0)`, not through `InstrMem` params. A component opts in with an optional `load` hook on its `ComponentDef`.
  2. `describe` and `libraryTypes` are added and read the library directly.
  3. `get()` throws on unknown and input ports.

  `InstrMem` is added.
- 2026-11-28: `inspect()` implemented. It throws on an unknown id. The ALU moves to P&H 4-bit codes: input `func` is renamed to `op`, `zero` is a computed 1-bit output, and `slt` is added. The stub's `aluOp` is now 4 bits.
- 2026-11-30: The five "Decide first" items from [Checkpoints](History/Checkpoints.md) are accepted: decoders never throw (unknown → all-zero control, add for the ALU); `DataMem` checks alignment only while reading or writing; `Control` outputs use the P&H names; `beq` disassembles with its raw offset; `DataMem` takes `init`. All six remaining components, `disassemble` and the `mips` preset are delivered.
- 2026-11-30: `step()` is all or nothing: a throw leaves state, values, cycle and history unchanged. `mips` replaces `stub` in the UI.
- 2026-12-10: Circuit files (#14): `circuitJson` and `parseCircuit` are added in `#sim/tools/circuitFile`. They live on the sim side because the file format is this contract. No existing type or member changes.
- 2026-12-11: `Layout.wires` is used: bend points are edited on the canvas, autosaved, exported, and written by Copy layout (#16). The shape is unchanged.
- 2026-12-22: Read-only cycles (#138). `start`, `step`, `set` and `reset` each return a new `Cycle`, which has `get`, `inspect` and the new `input`. `load(words)` becomes `start(words)`. `back`, `canBack`, `cycle` and `HISTORY_SIZE` leave the `Simulator`: the `Session` keeps the list of cycles. `inspect` returns the state itself, typed read-only, instead of a copy.
- 2026-12-22: `cycle.inputs(id)` is added: all of a component's inputs at once, with 0 for unconnected ones (#138, #129).
- 2026-12-22: Structured problems (#8). `checkCircuit`, `Problem` and `CircuitError` are added in `#sim/checkCircuit`. `new Simulator()` throws a `CircuitError` listing every problem instead of an `Error` for the first one, and the messages are reworded. An empty component id is now always an error.
- 2026-12-22: The circuit document (#140). `Layout` is typed read-only. `new Simulator()`, `checkCircuit`, `circuitJson` and `start(words)` also accept read-only arguments. Nothing that worked before changes.
- 2026-12-22: Broken circuits open (#140). `parseCircuit` returns a circuit with errors instead of throwing, except for unusable ids. `tryDescribe` and the problem code `cannot-start` are added.
- 2026-12-22: `ComponentInstance` gets an optional `name` (#140). `parseCircuit` keeps it, trimmed, drops a blank one and throws on one that isn't text.
- 2026-12-22: `checkCircuit` also lists a wire on a component that can't be read when its other end is missing or runs the wrong way (#140). Such a wire used to be skipped.
- 2026-12-22: Components say which inputs they use (#139). `cycle.usedByOutput(port)` and `cycle.usedByClock(id)` are added, and `tryDescribe` also gives `controlOutputs`. Nothing that worked before changes.
- 2026-12-22: Params have limits, and components describe themselves as data (#139). `describeType` is added, and ports have `about`. **A value outside its limits is now an error** (`bad-params`): a width must be a whole number from 1 to 32, and other values whole numbers. A key of `RegFile`'s or `DataMem`'s `init` must be in plain decimal (`"8"`, not `"0x8"`). A gate's `widthA: 0` or `widthB: 0` used to mean "the same as `width`"; leave it out instead.
