# Checkpoints

See [[Scope]] for what each horizon contains.

## Horizon 1: Dec 2 presentation

| Day | Sim | UI (Brad, taken over from Piper on 11/28) |
|---|---|---|
| **Fri 11/27** | Fix the `step()` bug and add a two-register swap test. Fix the `#sim/*` alias typo in `package.json`. Move the ALU to P&H codes and add a `zero` output. Freeze the UI-facing API (below). Hand Piper the stub preset. | React Flow setup. Render `Circuit` + `layout` as boxes with port handles and edges. |
| **Sat 11/28** | RegFile, InstrMem, DataMem, SignExtend, ShiftLeft2, Slice, Control, AluControl, each with unit tests | Carry over Fri's canvas work. Visual registry with the two node tiers. Theme tokens from the mockup, in `rem`. Connect Step and Reset to the sim. Hover values with click-to-pin. Control-wire styling and labels (amber, dimmed at 0). |
| **Sun 11/29** | `circuitBuilder`, the full preset, the demo program in hex, **the end-to-end test**, the disassembler, `back()` | Per-port format toggle. State panel with collapsible sections (PC and instruction, Registers and Data memory with header toggles) and change highlighting. Inspector for the selected node. Connect Back once `back()` lands. |
| **Mon 11/30** | **Gate: the preset's end-to-end test passes by noon.** Then both of us add layout to the preset. | Integrate the preset. Program selector. Disable Step at the end of the program. A−/A+ text sizing (Compact/Default/Projector). Shapes if there's time. |
| **Tue 12/1** | One classmate tries it for about 15 minutes. Fixes, rehearsal, slides. | Same, plus a projector test during rehearsal. Switch to the light-theme fallback if it washes out. |
| **Wed 12/2** | Present | Present |

UI layout and rules are in [[Decisions/UI]].

**If the UI falls behind,** cut in this order:
1. Shapes.
2. A−/A+ sizing. Fall back to browser zoom.
3. The Data memory section.
4. The per-port toggle. Keep the default formats.

The Inspector stays, because it's what the demo uses to point at one component.

**Fallback if the gate fails:** demo the stub circuit stepping in the UI, and show the MIPS preset through its passing unit tests as "the preset in progress."

### UI-facing API (frozen until Dec 2)

The full contract, with types, return shapes and status, is in [[API Contract]].

```ts
new Simulator(circuit)
sim.step(); sim.back(); sim.reset()
sim.cycle                       // number
sim.get("alu.out")              // value on any output port
sim.inspect("rf")               // a component's state, read-only (regs array, memory Map, PC value)
disassemble(word): string       // separate pure function
```

The UI works out the current instruction as `disassemble(inspect("imem")[pc])`.

### Stub preset (delivered Sat 11/28)

`src/presets/stub.ts`: a PC, a +4 adder, a +8 ALU and a mux, as a `CircuitFile`. The UI builds against it until the full preset replaces it on Monday. Details are in [[API Contract]].

## Horizon 2: Refinement after Dec 2

These items aren't scheduled yet. The order follows the original plan:
1. Editor: place, wire and param editing, rebuild the sim on structural edits, structured error highlighting
2. Assembler, `j` (plus `Concat` and the jump mux), the Run button
3. Decode-table panel and the manual switch bank
4. JSON export/import plus localStorage autosave
5. CI (lint, test and build on each PR) and auto-deploy to GitHub Pages from `main`
6. Usability session with 2–3 classmates, then fix the worst problem found
7. Online project docs: publish the API contract and decision notes as shareable web pages
