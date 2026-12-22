---
title: "Simulation Semantics"
---

Settled 2026-11-27.

## Clock

There is one global clock, and `step()` has two phases:
1. Every stateful component computes its next state from the *current* settled values.
2. All of those states are committed at once.

Then `settle()` runs once. This is real edge-triggered behavior: the order of components in the loop doesn't matter.

> The current `step()` commits and settles *inside* the per-component loop. Fixing it is on the Fri 11/27 list, together with a two-register swap test (A→B, B→A).

## Step back

Before each `step()`, a snapshot of the `state` map is saved with `structuredClone`. `back()` restores that snapshot and then settles. Wire values are never stored, because they can always be recomputed from state. History is capped at about 1000 cycles. *Revised 2026-12-09:* with live edit, history becomes a stack of per-revision cycle arrays sharing that cap; see [Live Edit](Live%20Edit.md).

*Revised 2026-12-22 (#138):* each cycle is a finished, read-only `Cycle` holding its values and state, and a step makes a new one instead of changing the last. Back returns to the earlier `Cycle` itself, so nothing is copied or settled again. The `Session` in the UI keeps the list, still capped at 1000 cycles back, and the simulator keeps none. In exchange, a component must never change the state it's given; a test checks every one.

## Memory and register file

- **InstrMem / DataMem:** state is a sparse `Map<address, word>`. Addresses are byte addresses, and only word-aligned access is allowed: a misaligned address is a sim error. There is no byte or half-word access. DataMem writes on the clock edge.
- **RegFile:** two combinational read ports and one write port that writes on the clock edge. `$0` is hardwired to zero. A read in the same cycle as a write returns the *old* value.

## Halting and errors

- **Run** steps until the PC points past the last loaded instruction, capped at about 10k cycles. (A zero word can't be used as the stop signal, because `0x00000000` is a valid instruction: `sll $0,$0,0`.)
- **Reset** restores the initial state and reloads the program.
- *Revised 2026-11-30:* decoders never throw. An opcode missing from the decode table gives all-zero control signals (a no-op), and an unknown funct makes the ALU add. InstrMem reads `0x00000000` before a program is loaded and past its end, and settle runs then too, so throwing would break the constructor and the last step. The disassembler shows the word as `unknown`. Running into an unknown instruction becomes a Run-time error in Horizon 2, when Run exists.
- DataMem checks alignment only while `memRead` or `memWrite` is 1, because the ALU result reaches its address on every instruction.
- Construction errors are structured: a `code` plus the offending `componentId` or wire, so the editor can highlight the culprit. Unconnected inputs are **warnings** that don't stop the build. *Built 2026-12-22 (#8):* `checkCircuit` lists every problem at once, each reported only at its cause, and a loop names only the components in it. The codes are in the [API Contract](../API%20Contract.md#problems-simcheckcircuit).

## Displaying values

*Revised 2026-11-28. This replaces "no format toggle." Full rules are in [UI](UI.md).*

- Wires of 5 bits or fewer default to binary, and wider wires default to hex.
- Every wire wider than 1 bit has a toggle that cycles hex → binary → decimal. The choice is stored per driving port.
- Binary is grouped in 4s. Decimal is signed for 32- and 16-bit values.
- The Registers and Data memory panels each have one toggle, defaulting to hex plus signed decimal.

## Rebuilding

*Revised 2026-12-09: see [Live Edit](Live%20Edit.md).* Structural edits (adding or removing a component or wire, changing a param) rebuild the `Simulator` from the JSON. An edit at cycle 0 just replaces the circuit. An edit at a later cycle is a **live edit**: it keeps the current cycle and carries each component's state across by component ID, instead of resetting to cycle 0. Layout-only edits don't trigger a rebuild.

## Dec 2 cut

- Run is cut.
- Structured errors and warnings are cut; the preset is fixed, so plain errors are enough.
- Rebuilding is cut, since there's no editing.
- Step, Back, Reset and the display rule are kept.
