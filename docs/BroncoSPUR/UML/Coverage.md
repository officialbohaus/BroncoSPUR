# UML coverage

The accounting for the UML diagrams: which diagrams exist, what each shows, and which code each covers. When code changes, look up the changed files in **By code** to find the diagrams to update. If changed code has no diagram, or its diagram no longer fits, check **Gaps**.

Mermaid diagrams, one per file, in a folder for each kind:

- `Package/`: what depends on what
- `Class/`: data shapes and who owns what
- `Sequence/`: what happens, in what order, across modules
- `State/`: what states something can be in and what moves it between them

Every diagram file names the code it covers, the commit it was last checked against, and links each claim to the source as `file:line`. The `update-uml` skill keeps them current: it runs in each feature PR, after preflight-review.

**Baseline:** built from `main` at `00076ea` (2026-12-11).

## Diagrams

| Diagram | Kind | Shows | Covers | Checked against |
|---|---|---|---|---|
| [[UML/Package/System\|System]] | Package | The modules of sim, UI and templates, and the imports that cross between them | `App.tsx`, `src/ui/` top level and `routing/`, `src/sim/` top level and `components/`, `src/templates/` | `00076ea` |
| [[UML/Class/Sim Core Types\|Sim Core Types]] | Class | `ComponentDef`, `Circuit`/`CircuitFile`/`Layout`, `Simulator`'s API | `src/sim/types.ts`, `src/sim/simulator.ts` | `00076ea` |
| [[UML/Sequence/Step\|Step]] | Sequence | One clock edge from key or button to re-render, with the error path | `mode.ts` `pressKey`, `SimContext.ts` `step`, `simulator.ts` `step`/`settle` | `00076ea` |
| [[UML/State/Workbench Modes\|Workbench Modes]] | State | Simulate/Edit, and Ready/Error/Ended while stepping | `mode.ts`, `App.tsx` mode, `SimContext.ts` `canStep`, `program.ts` `atProgramEnd` | `00076ea` |

## By code

Coverage: **Full** = the diagram shows this code's role and main shapes; **Partial** = it appears, but a diagram leaves out a part a reader would need; **None** = no diagram shows it.

| Code | Diagrams | Coverage |
|---|---|---|
| `src/App.tsx` | System, Workbench Modes | Partial: open, import, export and autosave aren't drawn |
| `src/sim/types.ts` | Sim Core Types | Full |
| `src/sim/simulator.ts` | Sim Core Types, Step | Partial: construction (`instantiate`, `connect`, `topoSort`), `back`, `reset`, `load`, `set` not sequenced |
| `src/sim/library.ts`, `components/index.ts` | System | Partial: shown as a box only |
| `src/sim/components/*/` | — | None (each type is documented in Component Reference) |
| `src/sim/params.ts`, `bits.ts`, `shared/` | — | None |
| `src/sim/tools/` | — | None |
| `src/templates/` | System | Partial |
| `src/ui/SimContext.ts` | System, Step, Workbench Modes | Partial: `SimView`'s shape and its hover, pin and format state aren't drawn |
| `src/ui/mode.ts` | Step, Workbench Modes | Full |
| `src/ui/program.ts` | Workbench Modes | Partial |
| `src/ui/Canvas.tsx`, `toFlow.ts`, `registry.ts` | System | Partial: rendering a circuit onto the canvas isn't sequenced; `Visual` isn't drawn |
| `src/ui/routing/`, `WireEdge.tsx`, `bends.ts` | System | Partial: routing and bend-point editing aren't drawn |
| `src/ui/autosave.ts`, `circuitFile.ts`, `layoutSource.ts` | System | Partial: `Store` and the save/restore flow aren't drawn |
| `src/ui/changes.ts`, `cycleRecord.ts` | — | None |
| `src/ui/` panels (`Inspector`, `StatePanel`, `ProgramStrip`, `FileMenu`, `ComponentNode`) | — | None |
| `src/ui/` helpers (`format`, `theme`, `dotGrid`, `measure`, `portGrid`, `fieldLink`, `fieldTrace`, `registers`, `defaultLayout`, `ValueText`, `Icon`, `InstrTokens`) | — | None (leaves; not expected to need a diagram) |
| `src/ui/prototype/` | — | None (throwaway prototype code) |
| `scripts/` | — | None |

## Gaps

Central parts with no diagram, or only a partial one. Each is a proposal only: Brad decides whether a diagram gets made.

| Gap | Proposed diagram | Why | Status |
|---|---|---|---|
| Opening, importing, exporting and autosaving a circuit | Sequence: `Open and Save` | Crosses App, `autosave`, `circuitFile` and localStorage; several bugs in the #14 and #16 reviews lived in this flow | Proposed |
| Circuit to canvas, and wire routing | Sequence: `Render and Route` | `toFlow` → React Flow → `useWireRoutes` → libavoid → `WireEdge` is the UI's main pipeline, and the component rework (#18) will change it | Proposed |
| UI data shapes | Class: `UI Core Types` | `SimView`, `Visual`, `Store`/`OpenCircuit`, `CycleRecord` are what UI code passes around, and none is drawn | Proposed |
| Building a `Simulator` | Sequence: `Build Simulator` | `instantiate` → `connect` → `topoSort` → first `settle` is where a bad circuit is rejected | Proposed |
| Sim internals and the component build | Package: `Sim` | `components/`, `shared/`, `tools/` and the `gen:components` generator aren't shown | Proposed |
