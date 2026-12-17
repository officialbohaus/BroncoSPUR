---
title: "Abstraction Level"
---

Settled 2026-11-27.

## Decision

The tool works at the **block level**. Users wire together registers, the ALU, muxes, memories and so on. Gates (AND/OR/NOT) exist only as small helpers, such as `Branch AND Zero` → PCSrc. Nobody builds a datapath out of gates. Datapath courses teach at the block level, and gate-level simulation is a different (and bigger) product.

## Component library

| Component | Notes |
|---|---|
| `Register` | Used as the PC |
| `Adder` | |
| `Mux2` | |
| `Alu` | P&H 4-bit ALU-control codes: `0000` and, `0001` or, `0010` add, `0110` sub, `0111` slt. Has a `zero` output. `mod` is removed. |
| `Constant` | |
| Gates | Helpers only |
| `InstrMem`, `DataMem` | See [Simulation Semantics](Simulation%20Semantics.md) |
| `RegFile` | See [Simulation Semantics](Simulation%20Semantics.md) |
| `SignExtend`, `ShiftLeft2` | |
| `Slice` (`hi`, `lo`), `Concat` | Bit fields. See [Datamodel](Datamodel.md) |
| `Control`, `AluControl` | P&H two-level decode, both driven by decode tables. See [Control Signals](Control%20Signals.md) |

## Instruction subset (MIPS single-cycle template)

`add sub and or slt lw sw beq j addi`. This is the Patterson & Hennessy subset plus `addi`, which makes test programs much easier to write.

**Dec 2 cut:** `j` is dropped, along with `Concat`, the jump mux and the jump-address logic. Custom components are Stretch.
