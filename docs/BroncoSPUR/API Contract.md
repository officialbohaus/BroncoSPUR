# API Contract

The interface between the sim (Brad) and the UI (Piper). **Frozen until Dec 2:** any change needs both of you to agree, and is recorded here with a date. This page expands the short list in [[Checkpoints]]. The rules behind it are in [[Decisions/Datamodel]], [[Decisions/Simulation Semantics]] and [[Decisions/UI]].

The **Status** columns describe the code as of 2026-11-28. ✅ means it exists and is tested, 🔨 means it's planned for the day shown, and ❓ means it's a proposal that hasn't been agreed yet (see [Open items](#open-items)).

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

type NodeLayout = { x: number; y: number; rotation?: 0 | 90 | 180 | 270 }
type Layout = Record<string, NodeLayout>            // keyed by component id

type CircuitFile = Circuit & { layout: Layout }     // what a preset exports
```

| Type | Status | Notes |
|---|---|---|
| `Port`, `ComponentInstance`, `Wire`, `Circuit` | ✅ | |
| `NodeLayout`, `Layout`, `CircuitFile` | 🔨 Sat | The `Simulator` ignores `layout` entirely. Wire bend points are left for Horizon 2. |

## `Simulator` (`#sim/simulator`)

```ts
const sim = new Simulator(circuit)   // a CircuitFile also works; layout is ignored
```

The constructor builds and settles the circuit, and sets `cycle` to 0. It throws on an unknown type, a duplicate or malformed id, a missing port, a width mismatch, an input driven twice, or a combinational loop.

| Member | Returns | Status | What it does |
|---|---|---|---|
| `sim.step()` | `void` | ✅ (the commit fix is open) | Advances one clock edge. Every stateful component computes its next state from the current values, all states commit at once, then everything settles once. `cycle` goes up by 1. |
| `sim.back()` | `void` | 🔨 Sun (written; fixes pending) | Restores the previous cycle's state and values. `cycle` goes down by 1. **Throws** if `canBack` is false: the UI must check `canBack` first, so reaching that point is a bug. |
| `sim.reset()` | `void` | 🔨 Sat | Restores the initial state, which reloads the program, clears the history and sets `cycle` to 0. |
| `sim.cycle` | `number` | ✅ | The current cycle. Read-only for the UI. |
| `sim.canBack` | `boolean` | 🔨 Sun (written) | A read-only getter: whether `back()` would succeed. False at cycle 0, after `reset()`, or once the history (~1000 cycles) runs out. The UI disables Back based on it. |
| `sim.get(port)` | `number` | ✅ | The value on an **output** port, e.g. `get("alu.out")`. For an input port, find its driving wire and call `get(wire.from)`. **Pitfall:** an unknown port currently returns `0` instead of throwing. |
| `sim.inspect(id)` | see below | 🔨 Sat | A read-only copy of a component's state. Returns `undefined` for stateless components. |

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
| `describe` | ❓ Sat | Hides `ComponentDef`'s internals (`evaluate`, `clock`, `combInputs`) from the UI. Throws on an unknown type. |
| `libraryTypes` | ❓ Sat | The same as `Object.keys(library)`. |

### Port names the UI can rely on

| Type | Inputs | Outputs | Status |
|---|---|---|---|
| `Register` | `d` | `q` | ✅ |
| `Adder` | `a`, `b` | `sum` | ✅ |
| `Constant` | — | `out` | ✅ |
| `Mux2` | `a`, `b`, `sel` (1 bit; 0→`a`) | `out` | ✅ |
| `Alu` | `a`, `b`, `op` (4 bits, P&H codes) | `out`, `zero` (1 bit) | 🔨 Sat. Today the input is still named `func` (3 bits) and `zero` isn't computed. |
| `And`, `Or`, `Xor`, `Nand`, `Nor`, `Xnor`, `Not` | see `gates.ts` | `out` | ✅ |
| `RegFile`, `InstrMem`, `DataMem`, `SignExtend`, `ShiftLeft2`, `Slice`, `Control`, `AluControl` | added to this table when each lands | | 🔨 Sat |

**Control outputs** are every output of `Control` and `AluControl`. The UI styles any wire from them as a control wire. See "Arbitrary control sources" in [[Decisions/UI]] for what changes once other sources exist.

## Programs and disassembly

```ts
disassemble(word: number): string        // e.g. 0x8D090004 → "lw $t1, 4($t0)"
```

| Item | Status | Notes |
|---|---|---|
| `disassemble` (`#sim/tools/disassembler`) | 🔨 Sun | A pure function. Covers `add sub and or slt lw sw beq addi`, and returns `"unknown 0x…"` for anything else instead of throwing. |
| Current instruction | UI | `disassemble(inspect("imem").get(get("pc.q")))` |
| End of program | UI | Step is disabled when `get("pc.q") > max(inspect("imem").keys())`. |
| Program loading | ❓ | See open item 1. |

## Presets

```ts
import { stub } from "#src/presets/stub"     // CircuitFile: PC + adder + ALU
import { mips } from "#src/presets/mips"     // CircuitFile: single-cycle MIPS, replaces stub Mon 11/30
```

| Item | Status |
|---|---|
| `stub` | 🔨 Sat (was due Fri) |
| `mips` | 🔨 Sun, with its layout on Mon |

## Who does what (UI side)

These are deliberately **not** sim features:
- **Change highlighting.** The UI records `{pc, regs, mem}` after each `step()`, removes the last entry on `back()` and clears the list on `reset()`. "Changed" means a difference between the current entry and the one before it.
- **Value formatting**, the per-port format toggle and pinning.
- **Control-wire classification and dimming**, done when converting the circuit to React Flow nodes and edges.
- **Layout.** Positions are only read from `CircuitFile.layout`.

## Open items

These need both of you to agree before Sat evening:
1. **How programs are loaded.** The proposal is that the program lives in `InstrMem`'s params (`{ words: number[], base: 0x00400000 }`) and that switching programs means building a new `Simulator` from a copy of the preset with different params. That needs no new API, and `reset()` reloads the program automatically. The alternative is `sim.load(words)`.
2. **`describe` / `libraryTypes`** vs. the UI importing `library` directly. The proposal is the wrapper, so `ComponentDef` stays free to change.
3. **Should `get()` on an unknown port throw?** The proposal is yes, so typos in the preset or layout show up immediately.

## Change log

- 2026-11-28: First version.
- 2026-11-28: `back()` throws instead of returning `false`, and `canBack` is a getter. Brad decided; the open item on whether to have `canBack` at all is closed.
