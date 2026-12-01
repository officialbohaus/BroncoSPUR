# Checkpoints

See [[Scope]] for what each horizon contains, and [[API Contract]] for the interface between the sim and the UI. Updated Tue 12/1.

## Where things stand (Sat 11/28, late)

**Update Tue 12/1:** the MIPS layout is arranged on the grid, and the schematic visuals are the default ([[Decisions/UI|UI]], "Schematic visuals"): components draw what their control signals do, used wires and ports are highlighted, control wires are broken stubs, and the Control node shows its microcode word. What's left is today's trial, the projector test and the slides.

**Update Mon 11/30, morning:** the sim caught up. All six components, the disassembler and the hand-written `mips` preset are in, and the Mon noon gate test passes. The UI integration (section 4) is in too, apart from polishing the layout. What's left is Tuesday: the classmate trial, the projector test and the slides.

**The UI is ahead of schedule. The sim is behind, and is now the critical path.** Everything the UI can do without new sim components is built, and the remaining UI work for Dec 2 waits on the MIPS components and preset.

### Done

| Area | What exists |
|---|---|
| Sim core | `Simulator`: `step`, `back`, `canBack`, `reset`, `cycle`, history with a size cap, `get`, `inspect`, `load`. `describe` and `libraryTypes`. All tested. |
| Components | `Register`, `Adder`, `Constant`, `Mux2`, `Alu` (P&H codes, `zero`), the helper gates, `InstrMem`, `Slice`. All tested. |
| Presets | `stub` (PC, +4 adder, +8 ALU, mux), with a layout arranged on the canvas. |
| UI (Piper) | The React Flow canvas and visual registry. Port chips with values, collapsing and hex/bin/dec formats. Lime for values that changed on the last clock edge. Back / Step / Reset and the cycle chip. Hover and pinned wire values, and highlighting a port's wires on hover. The Inspector. Dragging nodes, plus Copy layout and Reset layout. Wires routed around nodes, with junction dots and wire jumps. See [[Code/Overview|Code]] for how it all works. |

### Not done

| Planned for | Item | Status |
|---|---|---|
| Sat (sim) | `RegFile`, `DataMem`, `SignExtend`, `ShiftLeft2`, `Control`, `AluControl` | ✅ Done Mon 11/30 morning |
| Sun (sim) | The MIPS preset, the demo program, the end-to-end test, the disassembler | ✅ Done Mon 11/30 morning |
| Sun (sim) | `circuitBuilder` | ✂️ Cut (first in the cut order); the preset is hand-written |
| Sun (UI) | State panel sections: PC and instruction, Registers, Data memory | ✅ Done Mon 11/30 |
| Mon (UI) | Integrating the preset, catching Step errors, the program selector (Demo, Sum loop) | ✅ Done Mon 11/30 |
| Mon (UI) | Change highlighting for registers and memory | ✅ Done Mon 11/30 |
| Mon (UI) | A−/A+ text sizing | ✅ Done Mon 11/30 |
| Mon (UI) | Refining the MIPS layout by dragging, then Copy layout | ✅ Done Mon 11/30 |
| Added Mon–Tue (UI) | Schematic visuals: control drawn inside the component, active highlighting, broken control wires, ports on the grid, selected-node wire glow | ✅ Done Tue 12/1, the default |
| Mon (UI) | "Show values" toggle, if the chips crowd the canvas | ✂️ Not needed: input chips start collapsed and slices have no chips |
| Tue | Light-theme fallback | ✅ Done Tue 12/1 (header **Light / Dark** button) |
| **Mon noon** | **Gate: the preset's end-to-end test passes** | **✅ Passed** (`test/presets/mips.test.ts`) |

## Decide first (Sun morning, before writing Control and DataMem)

**Decided Mon 11/30: all five proposals accepted as written** (see the [[API Contract]] change log). Kept below for the reasoning.

1. **What happens on an instruction outside the subset.** [[Decisions/Simulation Semantics|Simulation Semantics]] says a missing opcode or funct is a sim error. But components are evaluated on every settle, including:
   - in the `Simulator` constructor, before any program is loaded, when InstrMem outputs `0x00000000`, and
   - right after the last instruction executes, when the PC points past the program and InstrMem again outputs `0x00000000`.

   `0x00000000` is `sll $0, $0, 0` (opcode 0, funct 0), which isn't in the subset. If `Control` or `AluControl` throws on unknown codes, **`new Simulator(mips)` throws, and so does the final `step()` of every program.** Proposed rule: decoders never throw. An unknown opcode or funct decodes to all-zero signals (no register write, no memory write, no branch), so it behaves as a no-op, and the UI reports it as "unknown instruction" from the disassembler. Running into an unknown instruction becomes a Run-time error in Horizon 2, when Run exists.
2. **DataMem with a misaligned address it isn't using.** For R-type instructions the ALU result still reaches `DataMem.addr` and can be any value, misaligned ones included. So DataMem must only throw on misalignment when `memRead` or `memWrite` is 1.
3. **Port names** for `RegFile`, `DataMem`, `Control` and `AluControl` (proposals below). The UI labels each control wire with the `Control` output's port name, so those should be the P&H names exactly (`RegDst`, `ALUSrc`, …).
4. **How the disassembler shows `beq`'s target**: the raw immediate as written in assembly (`beq $t0, $t1, -2`), or the absolute target address. Proposed: the immediate, since that's what the instruction word holds and what the datapath adds.
5. **Preloading data memory** for `lw`: a `DataMem` param such as `init: { [address]: word }`, so the preset can start with values in memory. `load()` stays for InstrMem only.

## What's left, in order

Each component needs, in the same change: the component, a library entry, unit tests, a UI registry entry (the registry test fails until it exists, which is intended) and a row in the [[API Contract]] port table. `Slice` (commit `7917172`) is the worked example.

### 1. The remaining components (Brad), Sun morning

The new ones go in `src/sim/components/wiring.ts` (bit wiring), `memory.ts` (RegFile, DataMem) and a new `control.ts`.

| Component | Ports (proposed) | Behavior | Notes |
|---|---|---|---|
| `SignExtend` | `in` (16) → `out` (32) | Copies bit 15 into bits 31–16 | Params `from = 16`, `to = 32`. Test `0x0004 → 0x00000004` and `0xFFFC → 0xFFFFFFFC`. |
| `ShiftLeft2` | `in` (32) → `out` (32) | `out = trunc(in << 2, 32)` | Feeds the branch adder. Test that the top bits drop off. |
| `RegFile` | `readReg1`, `readReg2`, `writeReg` (5 each), `writeData` (32), `regWrite` (1) → `readData1`, `readData2` (32) | Two combinational reads, one write on the clock edge when `regWrite` is 1. `$0` always reads 0. A read in the same cycle as a write returns the **old** value. | `combInputs: ['readReg1', 'readReg2']`, since the reads don't depend on the write inputs. State is `number[32]`; `inspect` returns it. Optional param `init` for starting values. |
| `DataMem` | `addr`, `writeData` (32), `memRead`, `memWrite` (1) → `readData` (32) | A combinational read when `memRead` is 1 (0 otherwise), and a write on the clock edge when `memWrite` is 1 | Sparse `Map` state, like InstrMem. Throws on misalignment only while reading or writing (decision 2). Param `init` (decision 5). |
| `Control` | `opcode` (6) → `RegDst`, `ALUSrc`, `MemtoReg`, `RegWrite`, `MemRead`, `MemWrite`, `Branch` (1 each), `ALUOp` (2) | Looks up the opcode in a decode table: R-type (0), `lw` (0x23), `sw` (0x2B), `beq` (0x04), `addi` (0x08) | The table is plain JSON in its own module ([[Decisions/Control Signals\|Control Signals]]). Don't-cares are `null`, simulated as 0. Unknown opcodes give all zeros (decision 1). Test each row against P&H Figure 4.18, plus `addi`. |
| `AluControl` | `ALUOp` (2), `funct` (6) → `op` (4) | `00` → add, `01` → sub, `10` + funct: `100000` add, `100010` sub, `100100` and, `100101` or, `101010` slt | Uses `ALU_OP` from `basic.ts`. Unknown → add (decision 1). |

`Concat` and `j` are out for Dec 2.

### 2. The disassembler (Brad), Sun

`disassemble(word: number): string` in `src/sim/tools/disassembler.ts`. It's a pure function used only for display.
- Covers `add sub and or slt lw sw beq addi`, with register names (`$t0`, `$zero`, …).
- Formats: `add $t2, $t0, $t1`, `lw $t1, 4($t0)`, `addi $t0, $zero, 5`, `beq $t0, $t1, -2` (decision 4). Immediates are signed decimal.
- Anything else returns `unknown 0x…` and never throws.
- Tests: one per instruction, negative immediates, `$zero`, and the unknown case. The words in `memory.test.ts`'s `PROGRAM` make good cases.

### 3. The MIPS preset (Brad), Sun, then the gate at Mon noon

- **`circuitBuilder` is optional.** It's empty, and writing `src/presets/mips.ts` as plain JSON, like `stub.ts`, is enough for Dec 2. Skip it if time is short.
- **Components** (about 22): `pc`, `four`, `pcAdd`, `imem`; Slices `opcode` [31:26], `rs` [25:21], `rt` [20:16], `rd` [15:11], `imm` [15:0], `funct` [5:0]; `control`, `regDstMux` (5-bit `Mux2`), `regs`, `signExt`, `aluSrcMux`, `aluControl`, `alu`, `dmem`, `memToRegMux`, `shl2`, `branchAdd`, `branchAnd` (1-bit `And`), `pcSrcMux`.
- **Wires** (about 45): follow P&H Figure 4.17 without the jump logic.
- **Layout:** drag the components into place on the canvas, then Copy layout into the preset. Leave at least ~40px between columns, or the router squeezes parallel wires together (see [[Decisions/UI|UI]], "Wire routing").
- **Demo program** in `src/presets/programs.ts`, as hex words with the assembly in comments. It should cover the demo script: an `addi` setup, an `add`, an `lw`, an `sw`, and a **taken** `beq`. Write down the expected final registers and memory next to it.
- **End-to-end test** in `test/presets/mips.test.ts`: load the program, step until the PC passes the last instruction (with a cycle cap), and assert the final registers and memory. Add the same layout checks the stub has. **This is the Mon noon gate.**

### 4. UI integration (Piper), Mon

- **Swap the stub for `mips`** in `App.tsx`. This is the first circuit with real control wires, so check the amber styling, the always-on labels and dimming at 0.
- **Catch sim errors in Step:** if `step()` throws, show a message instead of crashing the page.
- **Program selector** in the header: `sim.load(words)`, then clear the pin and restart change tracking (as `reset()` already does).
- **State panel sections** ([[Decisions/UI|UI]], "Left panel"):
  - PC and current instruction: `0x0040_0008  lw $t1, 4($t0)`, or `— end of program —`.
  - Registers: all 32 as name/number (`$t0 / 8`), with one format toggle.
  - Data memory: touched addresses only. It starts collapsed and opens the first time an `lw`/`sw` touches memory.
- **Change highlighting for registers and memory:** extend `src/ui/changes.ts` to snapshot `inspect("regs")` and `inspect("dmem")` each cycle, the same way it does for outputs.
- **A−/A+ sizing** (Compact / Default / Projector): set the root font size. All interface text is already in `rem`.
- Possibly a **"show values" toggle**, if the port chips crowd the full MIPS canvas.

### 5. Tue 12/1

- One classmate tries it for about 15 minutes. Fix the worst problem they hit.
- Projector test during rehearsal. Switch to the light theme (header **Light / Dark** button) if the dark theme washes out.
- About three slides: the problem → the architecture and the seam between sim and UI → the roadmap.
- Time the demo script ([[Scope]]): load the preset, step through `add`, then `lw` (pointing out the Control node's microcode word, the lit control chips and the memory read), a taken `beq`, and Back once.

### 6. Wed 12/2: present

## If things slip

**Cut in this order:**
1. `circuitBuilder`: hand-write the preset.
2. A−/A+ sizing: fall back to browser zoom.
3. The Data memory section of the panel.
4. The light-theme fallback: dim the room instead. *(built Tue 12/1, so no longer at risk)*
5. The program selector: ship one program.

The Inspector stays, because it's what the demo uses to point at one component. The per-port format toggle is already built.

**Fallback if the Mon noon gate fails:** demo the stub stepping in the UI, and show the MIPS preset through its passing unit tests as "the preset in progress."

## Horizon 2: Refinement after Dec 2

These items aren't scheduled yet. The order follows the original plan:
1. Editor: place, wire and param editing, rebuild the sim on structural edits, structured error highlighting
2. Assembler, `j` (plus `Concat` and the jump mux), the Run button
3. Decode-table panel and the manual switch bank
4. JSON export/import plus localStorage autosave
5. CI (lint, test and build on each PR) and auto-deploy to GitHub Pages from `main`
6. Usability session with 2–3 classmates, then fix the worst problem found
7. Online project docs: publish the API contract and decision notes as shareable web pages

Added during the UI work:
- Hand-placed wire bend points (`Layout.wires`), editable on the canvas and exported by Copy layout
- Wire routing in a Web Worker, if routing a larger circuit makes dragging choppy
- Saving dragged layouts between reloads
