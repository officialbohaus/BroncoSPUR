# Checkpoints

See [[Scope]] for what each horizon contains.

## Horizon 1: Dec 2 presentation

| Day | Brad (sim) | Piper (UI) |
|---|---|---|
| **Fri 11/27** | Fix the `step()` bug and add a two-register swap test. Fix the `#sim/*` alias typo in `package.json`. Move the ALU to P&H codes and add a `zero` output. Freeze the UI-facing API (below). Hand Piper the stub preset. | React Flow setup. Render `Circuit` + `layout` as boxes with port handles and edges. |
| **Sat 11/28** | RegFile, InstrMem, DataMem, SignExtend, ShiftLeft2, Slice, Control, AluControl, each with unit tests | Connect the toolbar (Step/Back/Reset) to the sim. Hover values. Control-wire styling and labels. |
| **Sun 11/29** | `circuitBuilder`, the full preset, the demo program in hex, **the end-to-end test**, the disassembler, `back()` | State panel with change highlighting. Polish. |
| **Mon 11/30** | **Gate: the preset's end-to-end test passes by noon.** Then both of us add layout to the preset. | Integrate the preset. Shapes if there's time. |
| **Tue 12/1** | One classmate tries it for about 15 minutes. Fixes, rehearsal, slides. | Same |
| **Wed 12/2** | Present | Present |

**Fallback if the gate fails:** demo the stub circuit stepping in the UI, and show the MIPS preset through its passing unit tests as "the preset in progress."

### UI-facing API (frozen until Dec 2)

```ts
new Simulator(circuit)
sim.step(); sim.back(); sim.reset()
sim.cycle                       // number
sim.get("alu.out")              // value on any output port
sim.inspect("rf")               // a component's state, read-only (regs array, memory Map, PC value)
disassemble(word): string       // separate pure function
```

The UI works out the current instruction as `disassemble(inspect("imem")[pc])`.

### Stub preset (handed to Piper on Fri 11/27)

The existing PC + adder + ALU test circuit, as `Circuit` + `layout` JSON. Piper builds against it until the full preset replaces it on Monday.

## Horizon 2: Refinement after Dec 2

These items aren't scheduled yet. The order follows the original plan:
1. Editor: place, wire and param editing, rebuild the sim on structural edits, structured error highlighting
2. Assembler, `j` (plus `Concat` and the jump mux), the Run button
3. Decode-table panel and the manual switch bank
4. JSON export/import plus localStorage autosave
5. CI (lint, test and build on each PR) and auto-deploy to GitHub Pages from `main`
6. Usability session with 2–3 classmates, then fix the worst problem found
