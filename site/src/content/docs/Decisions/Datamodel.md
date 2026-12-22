---
title: "Datamodel"
---

Settled 2026-11-27.

## Circuit file

Each circuit is one versioned JSON file: `{ version, components, wires, layout }`.
- `components` and `wires` are what the `Simulator` reads. A component may have a `name`, which only the screen uses (#140).
- `layout` holds editor data: x/y, rotation and wire bend points, keyed by component id. **The `Simulator` ignores it entirely**, and sim tests never touch positions.

**Contract:** the `Circuit` and `layout` shape is the seam between the sim and the editor, detailed in [API Contract](../API%20Contract.md). Changes are recorded there with a date (Brad decides them since 2026-12-09). *(2026-12-09)* Component entries become typed per component type ([Component Registration](Component%20Registration.md)); that's a type-level change only, and the JSON shape is unchanged.

## Bit fields

Bit fields are handled by `Slice` (`hi`, `lo`) and `Concat` components. `Wire` stays `{from, to}`, and widths must still match exactly.
- The editor draws these components as small taps labeled like P&H's `Instruction [25–21]`.
- The rejected alternative was slicing on the wire itself (`"ir.instr[25:21]"`). It would have complicated wire parsing, width checking and rendering.

## Visual metadata

Each component type's shape, size, port sides and port order live in an **editor-side registry keyed by `type`**, not in `ComponentDef`. A test checks that every `library` key has a registry entry. How component types themselves are added and documented is in [Component Registration](Component%20Registration.md).

## Authoring the template

The MIPS template is built in TypeScript with `src/sim/tools/circuitBuilder.ts`, a small fluent API (`b.add('pc','Register').wire('pc.q','imem.addr')`) that emits `Circuit` JSON. End-to-end tests run the preset without the editor. Its `layout` is arranged once and then committed.

> **Superseded (#84):** the MIPS template is written by hand. `circuitBuilder.ts` was never used and was deleted.

## Programs

- The **disassembler** comes first. It produces the "current instruction" display.
- Then a **two-pass assembler** for the subset, with:
  - labels
  - register names (`$t0`, `$8`)
  - `#` comments
  - decimal and hex immediates, range-checked
  - no pseudo-instructions or directives
- Assembler errors are structured, with line numbers.
- 2–3 example programs are bundled.

## Dec 2 cut

- No assembler: the demo programs are bundled as hex words, with the disassembler for readability.
- The preset's layout is hard-coded through the builder.
