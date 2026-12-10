# Decisions

The design decisions for BroncoSPUR. Each note records what was settled, why, and what was cut for the Dec 2 demo. What's in scope overall is in [[Scope]]; the day-by-day plan is in [[Checkpoints]]; the interface between the sim and the UI is in [[API Contract]].

## The decisions

| Decision | What was settled | Dec 2 |
|---|---|---|
| [[Abstraction Level]] | Block level: registers, ALU, muxes, memories. Gates exist only as small helpers. MIPS subset `add sub and or slt lw sw beq j addi`. | `j` is cut, along with `Concat` and the jump mux. |
| [[Simulation Semantics]] | One global clock. `step()` computes every next state, commits them together, then settles once. Back restores saved state. Memories are sparse and word-aligned. | Step, Back, Reset and the value display are kept. Run, structured errors and rebuilding are cut. |
| [[Control Signals]] | P&H two-level decode: `Control` and `AluControl`, each driven by a decode table stored as data. Control wires are thin, in their own color, and always labeled. | The switch bank and the decode-table panel are cut. |
| [[Datamodel]] | One versioned JSON file per circuit: `{ version, components, wires, layout }`. Bit fields use `Slice`/`Concat`. The MIPS template is built with `circuitBuilder`. | No assembler; demo programs are hex words plus the disassembler. |
| [[Sharing]] | JSON export/import and localStorage autosave. Share-by-link is deferred. | All cut. |
| [[Tech Stack]] | Frontend only: React, TypeScript, Vite, Vitest, React Flow. Feature branches, PRs, CI, GitHub Pages. | No CI or Pages; the demo runs from `npm run dev`. |
| [[Component Registration]] | One file per component under a category folder; the type name is the file name. A generated, typed index replaces the hand-kept `library.ts` map. Each component documents itself in required doc-comment tags, from which the reference sheet is generated. | Added after the demo (2026-12-09). |
| [[Live Edit]] | Simulate and Edit modes. Edits mid-run keep the cycle and carry state across; each behaviour change starts a revision. Action undo for single changes, revision undo across cycles; Back stays for cycles. | Added after the demo (2026-12-09). |
| [[UI]] | The Figma mockup is the Horizon 2 vision. The Dec 2 screen is a view-only canvas with a state panel, Inspector, hover and pinned values with a per-port format toggle, and amber control wires. | This note *is* the Dec 2 screen. |

## Why the project is shaped this way

These ideas came before the individual decisions and run through all of them:

- **Frontend only this semester.** No server keeps it simple and means it can be hosted for free (GitHub Pages) so anyone can try it from a link. A backend can come later if it's used for teaching.
- **Circuits are plain, versioned JSON.** If a whole design serializes cleanly, saving, sharing by link and loading instructor-made starter circuits are each a small feature later instead of a rewrite.
- **Ship a prebuilt MIPS single-cycle datapath.** Students learn most by stepping through a working datapath before building their own, and it makes a strong demo.
- **Make what's happening visible.** Values on wires, control signals for the current instruction, and stepping forward and back are what turn a simulator into a teaching tool.
- **Keep the instruction set pluggable.** Decoding and control live in their own modules (decode tables are data), so multi-cycle, pipelined or RISC-V variants are contained changes later.

The original plan built the editor before simulation. That order was reversed to **sim core → editor → MIPS preset → visualization**, so every UI feature can be checked against real behavior. See [[Scope]].
