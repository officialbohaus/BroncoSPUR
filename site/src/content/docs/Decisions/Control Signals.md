---
title: "Control Signals"
---

Settled 2026-11-27.

## How is control implemented?

- **`Control` and `AluControl` components**, following P&H's two-level decode: the main control emits `ALUOp`, and `AluControl` maps `ALUOp` + funct to the 4-bit ALU code.
- Each component is parameterized by a **decode table**, stored as plain JSON in its own module (opcode/funct → signal values). The tables are data, so they serialize like everything else and keep the ISA swappable (multi-cycle, pipelined or RISC-V later).
- **Don't-cares:** `X` is stored as `null`, displayed as `X`, and simulated as 0.
- **Manual mode** (the Ideal tier as written in the proposal): a switch-bank component the user wires in *instead* of `Control` to set the signals by hand. *(Built 2026-12-08 as `SwitchBank`, first used for the PC incrementer's mux select. Switches are flipped between clock edges, Back restores them as they were on that cycle, and Reset keeps them.)*

## How is control rendered?

- Control wires are drawn thinner and in a separate color, like P&H's blue control lines.
- Each control wire has a permanent value label (e.g. `RegDst=1`), shown at all times, not just on hover. Labels with value 0 are dimmed, not hidden, and the color is amber (see [UI](UI.md)).
- A wire counts as control if the output it comes from is a control signal, as its component's `controlOutputs` says. *(Changed 2026-12-22, #139; it was every output of `Control`, `AluControl` and `SwitchBank`, which is still what those three list.)*
- A read-only side panel shows the decode table.

## How is control edited?

~~Not this semester. Editing the decode table is Stretch ("control signal specification").~~

*Changed 2026-12-09:* in Horizon 2, as part of custom instruction sets (story #46). Instructions and control signals are edited together in one table, one row per instruction and one column per signal; adding a signal adds a Control output. Where the instruction set lives (the circuit or Control's params) is still to be decided (#47).

## Dec 2 cut

- Kept: `Control`, `AluControl`, and the control-wire coloring and labels.
- Cut: the switch bank and the decode-table panel.
