# Component Library

`src/sim/components/`, `src/sim/library.ts`, `src/sim/bits.ts`, `src/sim/types.ts`, owned by Brad. What each component does, how the library exposes them, and the checklist for adding one. For *why* components are factories returning a `ComponentDef`, read [[Concepts/Components|Components]] first.

## A component in one paragraph

A component type is a **factory**: a function from a `params` object to a `ComponentDef`. The def lists its `inputs` and `outputs` (name and bit width), which inputs affect outputs in the same cycle (`combInputs`), an `evaluate(inputs, state) → outputs` function, and, if it holds state, `initState()` and `clock(inputs, state) → nextState`. A def can also have a `load(words, base) → state` hook if it accepts a program. Defs hold no values; the [[Code/Simulator|Simulator]] keeps all state and values.

```ts
export const register = ({ width = 32, initial = 0 } = {}): ComponentDef<number> => ({
    inputs: [{ name: 'd', width }],
    outputs: [{ name: 'q', width }],
    combInputs: [],                    // q doesn't depend on d in the same cycle
    initState: () => initial,
    evaluate: (_in, state) => ({ q: state }),
    clock: ({ d }) => d,               // on the edge, the next state is d
})
```

## The components

| Type | File | Params | Inputs → Outputs | Behavior |
|---|---|---|---|---|
| `Adder` | `basic.ts` | `width` = 32 | `a`, `b` → `sum` | `a + b`, wrapping at the width |
| `Constant` | `basic.ts` | `value` = 0, `width` = 32 | → `out` | Always `value` (truncated) |
| `Register` | `basic.ts` | `width` = 32, `initial` = 0 | `d` → `q` | Stores `d` on each clock edge; `q` is the stored value. Used as the PC. |
| `Mux2` | `basic.ts` | `width` = 32 | `a`, `b`, `sel` (1) → `out` | `sel ? b : a` |
| `Alu` | `basic.ts` | `width` = 32 | `a`, `b`, `op` (4) → `out`, `zero` (1) | P&H codes in `ALU_OP`: and `0000`, or `0001`, add `0010`, sub `0110`, slt `0111` (signed). `zero` is 1 when `out` is 0. Throws on an unknown `op`. |
| `And` `Or` `Xor` `Nand` `Nor` `Xnor` | `gates.ts` | `width` = 32, or `widthA`/`widthB` | `a`, `b` → `out` | Bitwise; a narrower input is zero-extended and `out` is as wide as the wider input. Helpers only, e.g. `Branch AND Zero` ([[Decisions/Abstraction Level\|Abstraction Level]]). |
| `Not` | `gates.ts` | `width` = 32 | `a` → `out` | Bitwise NOT |
| `InstrMem` | `memory.ts` | none | `addr` (32) → `instr` (32) | Combinational read of a sparse `Map` (byte address → word); unloaded addresses read 0, misaligned addresses throw. Filled by `sim.load()` through its `load` hook. |
| `Slice` | `wiring.ts` | `width` = 32, `hi`, `lo` (default: whole input) | `in` → `out` (`hi − lo + 1`) | `bits(in, hi, lo)`: P&H's "Instruction [25–21]". Throws unless 0 ≤ lo ≤ hi < width. |

| `SignExtend` | `wiring.ts` | `from` = 16, `to` = 32 | `in` (`from`) → `out` (`to`) | Copies bit `from − 1` into the upper bits: `0xFFFC → 0xFFFFFFFC`. |
| `ShiftLeft2` | `wiring.ts` | `width` = 32 | `in` → `out` | `in << 2`, dropping the bits shifted off the top. Feeds the branch adder. |
| `RegFile` | `memory.ts` | `init` = `{ [reg]: value }` | `readReg1`, `readReg2`, `writeReg` (5), `writeData` (32), `regWrite` (1) → `readData1`, `readData2` (32) | Two combinational reads; writes on the clock edge when `regWrite` is 1. `$0` always reads 0, and a same-cycle read returns the old value. State is `number[32]`. |
| `DataMem` | `memory.ts` | `init` = `{ [byte address]: word }` | `addr`, `writeData` (32), `memRead`, `memWrite` (1) → `readData` (32) | Sparse `Map` like `InstrMem`. Reads only while `memRead` is 1 (0 otherwise); writes on the clock edge while `memWrite` is 1. Misaligned addresses throw only while reading or writing. |
| `Control` | `control.ts` | `table` = `MIPS_CONTROL` | `opcode` (6) → `RegDst`, `ALUSrc`, `MemtoReg`, `RegWrite`, `MemRead`, `MemWrite`, `Branch` (1), `ALUOp` (2) | Looks the opcode up in a decode table (`decodeTables.ts`). Don't-cares (`null`) simulate as 0. An unknown opcode gives all zeros. Never throws. |
| `AluControl` | `control.ts` | none | `ALUOp` (2), `funct` (6) → `op` (4) | `00` → add, `01` → sub, `10` → by funct (add sub and or slt). Anything unknown → add. Never throws. |
| `SwitchBank` | `control.ts` | `signals` = `{ out: 1 }` (name → width), `initial` = `{}` | → one output per signal, named after it | Control set by hand: the manual switch bank from [[Decisions/Control Signals\|Control Signals]]. Holds each value across clock edges. Its `set` hook lets `sim.set(id, signal, value)` change one between edges; `reset()` keeps the switches as they are. Drawn as a column of switches you click on the canvas. |

**Decoders never throw.** `InstrMem` reads `0x00000000` before a program is loaded and past its end, and every settle evaluates `Control` and `AluControl`, so an unknown code has to decode to something harmless. `0x00000000` is opcode 0 (R-type) with funct 0, which runs as `add $0, $0, $0`, a no-op because `$0` ignores writes.

Two implementation notes worth knowing:
- `Slice`'s input is called `in`, a JavaScript keyword, so `evaluate` renames it while destructuring: `({ in: v }) => …`.
- `Alu`'s `ALU_FN` table takes the width as a third argument because `slt` compares signed values, which needs to know where the sign bit is.

## The library

`library.ts` maps each type name to its factory:

```ts
export const library: Record<string, (params?: any) => ComponentDef> = {
    Adder: c.adder, Constant: c.constant, Register: c.register, Mux2: c.mux2, Alu: c.alu,
    InstrMem: m.instrMem, Slice: w.slice, SignExtend: w.signExtend, ShiftLeft2: w.shiftLeft2,
    RegFile: m.regFile, DataMem: m.dataMem, Control: ctl.control, AluControl: ctl.aluControl, SwitchBank: ctl.switchBank,
    And: g.and, Or: g.or, /* … */ Not: g.not,
}
```

The `Simulator` instantiates every component the same way: `library[type](params)`. Two functions expose the library to the UI without exposing `ComponentDef`'s internals:

- **`describe(type, params?)`** calls the factory and returns copies of its `inputs` and `outputs`. Params apply, so `describe('Slice', { hi: 25, lo: 21 })` reports a 5-bit `out`. Ports are therefore defined in exactly one place, the component, and the UI reads widths from here to draw handles and choose formats. Throws on an unknown type.
- **`libraryTypes()`** lists every type name. The UI's registry test uses it to check every type can be drawn.

Because `describe(type)` and two tests call factories with **no** params, every factory must work with defaults. That's why `Slice` defaults to the whole input instead of requiring `hi` and `lo`.

## Bit helpers (`bits.ts`)

| Helper | Does | Example |
|---|---|---|
| `mask(w)` | `2^w − 1`: the low `w` bits set | `mask(4)` = `0b1111` |
| `trunc(v, w)` | Keeps the low `w` bits, as an unsigned number | `trunc(-1, 8)` = 255 |
| `toSigned(v, w)` | Reads a `w`-bit value as two's complement | `toSigned(0xFFFC, 16)` = −4 |
| `bits(v, hi, lo)` | Bits `hi` down to `lo`, shifted down | `bits(0x8D090004, 31, 26)` = 0x23 |

JavaScript numbers are doubles, and its bitwise operators work on signed 32-bit integers. `trunc` ends with `>>> 0` to turn the result back into an unsigned number, which is what keeps every value in the sim unsigned.

## Types (`types.ts`)

`Port`, `ComponentDef`, `ComponentInstance` (`{ id, type, params? }`), `Wire` (`{ from, to }`), `Circuit` (`{ version: 1, components, wires }`), and the layout types: `ComponentPos`, `WirePoint`, `Layout` (`{ nodes, wires? }`) and `CircuitFile` (`Circuit & { layout }`). The [[API Contract]] lists them with their rules.

## Adding a component

Every new component needs all of these in the same change. `Slice` (commit `7917172`) is the worked example.

1. **The factory**, in the file for its family, with defaults for every param (see above). Validate params in the factory so a bad instance fails when the circuit is built.
2. **A library entry** in `library.ts`.
3. **Unit tests** in `test/sim/`, with real instruction words where possible, port widths checked through `describe()`, and at least one test inside a real `Simulator`.
4. **A UI registry entry** in `src/ui/registry.ts`: its title, card or pill, and which side each port goes on. `test/ui/registry.test.ts` fails until this exists, and checks the entry places exactly the ports `describe()` reports. See [[Code/Nodes and Port Chips|Nodes and Port Chips]].
5. **A row in the [[API Contract]]'s port table**, since the UI relies on the port names.

Then run `npx vitest run test/sim test/ui/registry.test.ts`.
