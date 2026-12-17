---
title: "Scope"
---

Settled 2026-11-27. Decision notes are in [Decisions](../Decisions/Overview.md). The schedule is in [Checkpoints](Checkpoints.md).

## Where this differs from the proposal

The proposal has three tiers:
- **Minimum:** a drawing aid.
- **Ideal:** stepping, with control signals set by hand.
- **Stretch:** custom components, custom ASM, control automation, benchmarking.

Its timeline builds the canvas first and simulation last. We reversed that order: **sim core → editor → MIPS preset → visualization**. The simulator was already mostly built. Building the UI on a working core means every UI feature can be checked against real behavior.

The semester target is the **Ideal tier plus a prebuilt MIPS single-cycle datapath** as the demo. All Stretch items are deferred. *(Changed 2026-12-09: custom ASM and control signal specification moved into Horizon 2 as custom instruction sets.)*

The presentation deadline is **Wed Dec 2**, with refinement possibly continuing afterward. Scope is therefore split into two horizons.

## Horizon 1: Dec 2 presentation

**What's shown:** a fixed MIPS single-cycle preset on a React Flow canvas that you can step through but not edit.

**In:**
- Step, Back and Reset (on-screen buttons only, with Step stopping at the end of the program)
- Wire values on hover, which can be pinned by clicking, with a per-port hex/binary/decimal toggle (format rule in [Decisions/Simulation Semantics](../Decisions/Simulation%20Semantics.md))
- Control signals in a separate color (amber), dimmed when unused or 0. *(Changed 2026-12-01: drawn as broken wires whose entry chip names the signal and its value, rather than full wires with labels; see [Decisions/UI](../Decisions/UI.md), "Schematic visuals".)*
- *(Added 2026-11-30)* Components draw what their control signals do (the mux's switch, the ALU's operation, the slice's bit range, the Control node's microcode word), and the wires and ports used this cycle are highlighted
- *(Added 2026-12-01)* A light theme as the projector fallback, switched from the header
- A side panel with collapsible sections: an Inspector for the selected node (port values and state), PC and the current (disassembled) instruction, registers, and touched data memory. Changes from the last step are highlighted.
- A program selector and an interface text-size control (Compact / Default / Projector)
- Screen layout and visual rules: [Decisions/UI](../Decisions/UI.md)
- Instruction subset: `add sub and or slt lw sw beq addi`
- 1–2 bundled demo programs as hex words, plus the disassembler

**Out (moved to Horizon 2):**
- Editing circuits
- The `j` instruction, along with `Concat` and the jump mux
- The assembler
- Structured errors and unconnected-input warnings
- The decode-table panel
- The manual control switch bank
- The Run button
- CI and GitHub Pages (the demo runs from `npm run dev`)
- The full usability session (replaced by one classmate trying it Tue 12/1)

**Presentation:** a live demo backed by about three slides (problem → architecture and the sim/editor seam → roadmap). The demo script:
1. Load the preset.
2. Step through `add`.
3. Step through `lw`, pointing out the Control node's microcode word, the lit control chips and the memory read.
4. Step through a taken `beq`.
5. Step back once.

The script still needs timing once the slot length is known.

## Horizon 2: Refinement after Dec 2

Everything in the decision notes, including:
- An editor for building datapaths (place components, wire them, edit params, rebuild on structural edits)
- The two-pass assembler
- `j`
- Structured errors with the culprit highlighted
- The decode-table view
- The manual switch bank
- Run (halts past the end of the program, 10k-cycle cap)
- JSON export/import plus localStorage autosave
- CI and GitHub Pages
- The full usability session
- Online project docs: publish the API contract and decision notes as shareable web pages (the [API Contract](../API%20Contract.md) already has a private draft page)
- *(Added 2026-12-09)* Custom instruction sets: define instruction formats (opcode length and fields), instructions, control signals and the decode table, with the assembler and disassembler following the definition (story #46)

**Still deferred:** custom component design, benchmarking, share-by-link, and multi-cycle, pipelined or RISC-V variants.

## What "done" means

1. Vitest end-to-end tests run each example program on the preset and assert final register and memory values.
2. Every library component has unit tests.
3. A usability session: 2–3 classmates each get a scripted task with no help, and the worst problem they hit gets fixed.

For Dec 2, (1) and (2) apply to everything shipped, and (3) is cut down to a single classmate trial.

## Ownership

*Changed 2026-12-09:* after the presentation, ownership is no longer split. **Brad owns the whole project and makes all decisions**; contributions are open, and work is tracked as GitHub issues (see [Checkpoints](Checkpoints.md)).

Up to Dec 2 the work was split, and the credit stands:
- **Brad:** sim core, components, `circuitBuilder`, the preset, assembler/disassembler.
- **Piper:** built the UI: the canvas, the visual registry, panels and visualization.

The seam between sim and UI is still the `Circuit` JSON (plus `layout`), spelled out in [API Contract](../API%20Contract.md). Changes to it are recorded there with a date.
