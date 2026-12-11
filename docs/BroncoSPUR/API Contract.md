# API Contract

The interface between the sim and the UI. It was frozen until Dec 2, with changes agreed by Brad (sim) and Piper (UI). *Since 2026-12-09* Brad decides changes alone; each is still recorded here with a date. This page expands the short list in [[Checkpoints]]. The rules behind it are in [[Decisions/Datamodel]], [[Decisions/Simulation Semantics]] and [[Decisions/UI]].

The **Status** columns describe the code as of 2026-11-30. ✅ means it exists and is tested, 🔨 means it's planned for the day shown, and ❓ means it's a proposal that hasn't been agreed yet (see [Open items](#open-items)).

## Rules that apply everywhere

- **Port references** are strings of the form `"componentId.portName"`, e.g. `"alu.out"`. Component ids can't contain `.`.
- **Values** are plain JS `number`s, **unsigned**, and already truncated to the port's width (a 32-bit value is between `0` and `0xFFFFFFFF`). The UI handles signed display with `toSigned(v, width)` from `#sim/bits`.
- **Errors** are thrown as plain `Error` with a readable message. Structured errors (a `code` plus the culprit's id) come in Horizon 2.
- **The UI never mutates sim objects.** Anything `inspect()` returns is a copy.
- **Import paths** use the `#sim/*` alias (`#sim/simulator`, `#sim/types`, `#sim/bits`, …).

## Data types (`#sim/types`)

```ts
type Port = { name: string; width: number }

type ComponentInstance = { id: string; type: string; params?: Record<string, any> }
type Wire = { from: string; to: string }            // "id.port" → "id.port", output → input, widths must match

type Circuit = { version: 1; components: ComponentInstance[]; wires: Wire[] }

type ComponentPos = { id: string; x: number; y: number; rotation?: 0 | 90 | 180 | 270 }
type WirePoint = { x: number; y: number }
type Layout = {
    nodes: Record<string, ComponentPos>             // keyed by component id
    wires?: Record<string, WirePoint[]>             // Horizon 2: bend points, keyed by the wire's `to` port
}

type CircuitFile = Circuit & { layout: Layout }     // what a template exports
```

| Type | Status | Notes |
|---|---|---|
| `Port`, `ComponentInstance`, `Wire`, `Circuit` | ✅ | |
| `ComponentPos`, `Layout`, `CircuitFile` | ✅ | The `Simulator` ignores `layout` entirely. |
| `WirePoint`, `Layout.wires` | ✅ | Hand-placed bend points, edited on the canvas in Edit mode (#16). The router passes each wire through its points in order; a wire with none has no entry, and a layout with none has no `wires`. |

### Layout rules

- **Coordinates** are React Flow pixels at 100% zoom, measured from the node's **top-left** corner. Bend points use the same coordinates.
- **Every component has exactly one `nodes` entry,** and there are no entries for ids that don't exist. Each entry's `id` matches its key. The Simulator can't check this, so every preset's tests do.
- **`rotation`** defaults to `0`. Nothing rotates for Dec 2.
- **Wire bend points are keyed by the destination port** (e.g. `"pc.d"`). An input has exactly one driver, so its `to` port identifies the wire. The points are in order from source to destination, and the editor snaps them to the 16px grid.

## `Simulator` (`#sim/simulator`)

```ts
const sim = new Simulator(circuit)          // a CircuitFile also works; layout is ignored
const sim = new Simulator(circuit, 50)      // optional: history buffer length (default 1000)
```

The constructor builds and settles the circuit, and sets `cycle` to 0. It throws on an unknown type, a duplicate or malformed id, a missing port, a width mismatch, an input driven twice, or a combinational loop.

| Member                      | Returns          | Status | What it does                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------- | ---------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sim.step()`                | `void`           | ✅      | Advances one clock edge. Every stateful component computes its next state from the current values, all states commit at once, then everything settles once. `cycle` goes up by 1, and the previous cycle is saved to history. **All or nothing:** if a component throws (e.g. a misaligned `DataMem` access), the sim is left exactly as it was and the error is rethrown, so the UI can show it and carry on. |
| `sim.back()`                | `void`           | ✅      | Restores the previous cycle's state and values. `cycle` goes down by 1. **Throws** if `canBack` is false: the UI must check `canBack` first, so reaching that point is a bug.                                                                                                                                                                                                                                  |
| `sim.canBack`               | `boolean`        | ✅      | A read-only getter: whether `back()` would succeed. False at cycle 0, after `reset()`, and once the last `HISTORY_SIZE` cycles have all been undone. The UI disables Back based on it.                                                                                                                                                                                                                         |
| `sim.reset()`               | `void`           | ✅      | Restores the initial state, clears the history and sets `cycle` to 0. **Does nothing at cycle 0**, so the UI never needs to disable Reset. It works at any cycle count, including past the history cap.                                                                                                                                                                                                        |
| `sim.cycle`                 | `number`         | ✅      | The current cycle. Read-only for the UI.                                                                                                                                                                                                                                                                                                                                                                       |
| `sim.HISTORY_SIZE`          | `number`         | ✅      | The history buffer length the sim was built with. Read-only.                                                                                                                                                                                                                                                                                                                                                   |
| `sim.get(port)`             | `number`         | ✅      | The value on an **output** port, e.g. `get("alu.out")`. **Throws** on a port that doesn't exist, and on an input port. To read an input, find its driving wire and call `get(wire.from)`.                                                                                                                                                                                                                      |
| `sim.load(words, base = 0)` | `void`           | ✅      | Loads a program: `words[i]` goes to byte address `base + 4i` in the circuit's program-holding component (`InstrMem`). Then it resets to cycle 0 with an empty history. The program becomes part of the initial state, so `reset()` keeps it, and loading again replaces it. **Throws** if `base` isn't word-aligned, or the circuit doesn't have exactly one component that accepts a program.                 |
| `sim.inspect<T>(id)`        | `T \| undefined` | ✅      | A copy of a component's state (changing it doesn't affect the sim). Returns `undefined` for stateless components. **Throws** on an unknown component id. The type parameter is only a cast for convenience, e.g. `inspect<Map<number, number>>("imem")`.                                                                                                                                                       |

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
libraryTypes(): string[]     // every valid `type`, used by the registry-coverage test
```

| Function | Status | Notes |
|---|---|---|
| `describe` | ✅ | Calls the type's own library factory and returns copies of its ports, so ports are defined only once, in the component. Params apply (`describe("Constant", { width: 3 })` gives a 3-bit output). Hides `ComponentDef`'s internals (`evaluate`, `clock`, `combInputs`, `load`). Throws on an unknown type. |
| `libraryTypes` | ✅ | The same as `Object.keys(library)`. |

### Port names the UI can rely on

| Type | Inputs | Outputs | Status |
|---|---|---|---|
| `Register` | `d` | `q` | ✅ |
| `Adder` | `a`, `b` | `sum` | ✅ |
| `Constant` | — | `out` | ✅ |
| `Mux2` | `a`, `b`, `sel` (1 bit; 0→`a`) | `out` | ✅ |
| `Alu` | `a`, `b`, `op` (4 bits, P&H codes) | `out`, `zero` (1 bit) | ✅ `ALU_OP` in `shared/aluOps.ts`: `and 0000`, `or 0001`, `add 0010`, `sub 0110`, `slt 0111` (signed). `zero` is 1 when `out` is 0. Throws on an unknown op. |
| `And`, `Or`, `Xor`, `Nand`, `Nor`, `Xnor`, `Not` | see the [[Code/Component Reference\|Component Reference]] | `out` | ✅ |
| `InstrMem` | `addr` (32, word-aligned) | `instr` (32) | ✅ Reads `0` at unloaded addresses and throws on a misaligned address. Filled by `sim.load()`. |
| `Slice` | `in` (`width`, default 32) | `out` (`hi − lo + 1`) | ✅ Params `hi`, `lo` (inclusive bit range) default to the whole input. Throws unless 0 ≤ lo ≤ hi < width. Taps instruction fields, e.g. `{ hi: 25, lo: 21 }` for `rs`. |
| `SignExtend` | `in` (16) | `out` (32) | ✅ Params `from` = 16, `to` = 32. |
| `ShiftLeft2` | `in` (32) | `out` (32) | ✅ `in << 2`, top bits dropped. |
| `RegFile` | `readReg1`, `readReg2`, `writeReg` (5 each), `writeData` (32), `regWrite` (1) | `readData1`, `readData2` (32) | ✅ Writes on the clock edge. `$0` reads 0. A same-cycle read returns the old value. Param `init: { [reg]: value }`. |
| `DataMem` | `addr`, `writeData` (32), `memRead`, `memWrite` (1) | `readData` (32) | ✅ `readData` is 0 unless `memRead` is 1. Writes on the clock edge. Throws on a misaligned address only while reading or writing. Param `init: { [byte address]: word }`. Not filled by `load()`. |
| `Control` | `opcode` (6) | `RegDst`, `ALUSrc`, `MemtoReg`, `RegWrite`, `MemRead`, `MemWrite`, `Branch` (1 each), `ALUOp` (2) | ✅ P&H names exactly. The table is in `components/decodeTables.ts`. An unknown opcode gives all zeros and **never throws**. |
| `AluControl` | `ALUOp` (2), `funct` (6) | `op` (4) | ✅ An unknown funct or `ALUOp` gives add and **never throws**. |

**Control outputs** are every output of `Control` and `AluControl`. The UI styles any wire from them as a control wire. See "Arbitrary control sources" in [[Decisions/UI]] for what changes once other sources exist.

## Programs and disassembly

```ts
disassemble(word: number): string        // e.g. 0x8D090004 → "lw $t1, 4($t0)"
```

| Item | Status | Notes |
|---|---|---|
| `disassemble` (`#sim/tools/disassembler`) | ✅ | A pure function. Covers `add sub and or slt lw sw beq addi`, and returns `"unknown 0x…"` (8 hex digits) for anything else instead of throwing. Immediates are signed decimal, and `beq` shows its raw word offset (`beq $t0, $t1, -2`). `REG_NAMES` is exported too. |
| Current instruction | UI | `disassemble(inspect("imem").get(get("pc.q")))` |
| End of program | UI | Step is disabled when `get("pc.q") > max(inspect("imem").keys())`. |
| Program loading | ✅ | `sim.load(words)`. Switching programs in the UI means calling `load()` again on the same `Simulator`. |

## Templates

```ts
import { stub } from "#src/templates/stub"     // CircuitFile: PC, +4 adder, +8 ALU, mux
import { mips } from "#src/templates/mips"     // CircuitFile: single-cycle MIPS, replaces stub Mon 11/30
```

| Item | Status | Notes |
|---|---|---|
| `stub` | ✅ | 8 components and 9 wires. With `sel = 0` it counts by 4 through `pcAdd`; with `sel = 1` it counts by 8 through `alu`. It covers fan-out (`pc.q`), a stateful node (`pc`), narrow wires (`aluOp` 4-bit, `sel` 1-bit) and a feedback loop. **It has no control wires**, because there's no `Control` yet. |
| `mips` | ✅ | 23 components and 44 wires: P&H Figure 4.17 without jump. `dmem` starts with `mem[0x0] = 8`. The layout is a first arrangement by column, to be refined by dragging and Copy layout. Demo programs are in `#src/presets/programs` (`demo`, `programs`), each with its expected final registers and memory. |

## Circuit files (`#sim/tools/circuitFile`)

```ts
circuitJson(circuit: CircuitFile): string     // the file's text: { version, components, wires, layout }, pretty-printed
parseCircuit(text: string): CircuitFile        // reads it back; throws a readable Error
```

| Function | Status | Notes |
|---|---|---|
| `circuitJson` | ✅ | Writes only the four file keys, so anything else on the object (a template's name, say) never reaches the file. |
| `parseCircuit` | ✅ | **Strict about the circuit:** throws on text that isn't JSON, a missing or wrong shape, a `version` other than 1 (saying when it's newer), and anything `new Simulator()` throws on, with that message. **Forgiving about the layout:** it may be missing or leave components out (the editor places them), entries for unknown ids are dropped, each entry's `id` comes from its key, and malformed wire bend points are dropped. Used by the editor's Import and its autosave (Decisions/Sharing.md). |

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
- 2026-11-30: The five "Decide first" items from [[Checkpoints]] are accepted: decoders never throw (unknown → all-zero control, add for the ALU); `DataMem` checks alignment only while reading or writing; `Control` outputs use the P&H names; `beq` disassembles with its raw offset; `DataMem` takes `init`. All six remaining components, `disassemble` and the `mips` preset are delivered.
- 2026-11-30: `step()` is all or nothing: a throw leaves state, values, cycle and history unchanged. `mips` replaces `stub` in the UI.
- 2026-12-10: Circuit files (#14): `circuitJson` and `parseCircuit` are added in `#sim/tools/circuitFile`. They live on the sim side because the file format is this contract. No existing type or member changes.
- 2026-12-11: `Layout.wires` is used: bend points are edited on the canvas, autosaved, exported, and written by Copy layout (#16). The shape is unchanged.
