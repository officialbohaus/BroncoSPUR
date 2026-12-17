---
title: "UML coverage"
sidebar:
  order: 0
---

The accounting for the UML diagrams: which diagrams exist, what each shows, and which code each covers. When code changes, look up the changed files in **By code** to find the diagrams to update. If changed code has no diagram, or its diagram no longer fits, check **Gaps**.

Mermaid diagrams, one page per subject, in a folder for each kind:

- `Package/`: what depends on what
- `Class/`: data shapes and who owns what
- `Sequence/`: what happens, in what order, across modules
- `State/`: what states something can be in and what moves it between them

A page that covers several separate things opens with an overview diagram, then gives each thing a section with its own diagram (Open and Save, UI Core Types, Sim). Every diagram file names the code it covers, the commit it was last checked against, and links each claim to the source as `file:line`. The `update-uml` skill keeps them current: it runs in each feature PR, after preflight-review.

**Baseline:** built from `main` at `00076ea` (2026-12-11). The five gap diagrams were added at `3fecbd7`.

## Diagrams

| Diagram | Kind | Shows | Covers | Checked against |
|---|---|---|---|---|
| [System](Package/System.md) | Package | The modules of sim, UI and templates, and the imports that cross between them | `App.tsx`, `src/ui/` top level and `routing/`, `src/sim/` top level, `components/`, `tools/`, `src/templates/` | `3fecbd7` |
| [Sim](Package/Sim.md) | Package | Inside `src/sim/`, and the generator that writes the component index. Overview, then Core, Components, Tools | all of `src/sim/`, `scripts/gen-components.ts`, `scripts/components/`, `scripts/new-component.ts`, `vite.config.ts` | `c16ffa9` |
| [Sim Core Types](Class/Sim%20Core%20Types.md) | Class | `ComponentDef`, `Circuit`/`CircuitFile`/`Layout`, `Simulator`'s API | `src/sim/types.ts`, `src/sim/simulator.ts` | `3fecbd7` |
| [UI Core Types](Class/UI%20Core%20Types.md) | Class | `OpenCircuit`, `Store`, `Template`, `SimView`, `CycleRecord`, `Visual`, `ComponentData`, `WireData`. Overview, then Saving, Simulating, Canvas | `SimContext.ts`, `autosave.ts`, `registry.ts`, `toFlow.ts`, `cycleRecord.ts`, `changes.ts`, `templates/index.ts` | `c16ffa9` |
| [Build Simulator](Sequence/Build%20Simulator.md) | Sequence | `new Simulator(circuit)`, and every place it rejects a circuit | `simulator.ts` constructor through `topoSort`, `params.ts`, `library.ts` | `3fecbd7` |
| [Step](Sequence/Step.md) | Sequence | One clock edge from key or button to re-render, with the error path | `mode.ts` `pressKey`, `SimContext.ts` `step`, `simulator.ts` `step`/`settle` | `3fecbd7` |
| [Open and Save](Sequence/Open%20and%20Save.md) | Sequence | Opening from the picker, a file or the last visit; autosave; export. Overview, then one section per action | `App.tsx` `App` and `importFile`, `autosave.ts`, `FileMenu.tsx`, `sim/tools/circuitFile.ts` | `c16ffa9` |
| [Render and Route](Sequence/Render%20and%20Route.md) | Sequence | Circuit → React Flow nodes and edges → libavoid routes → drawn wires | `Canvas.tsx`, `toFlow.ts`, `registry.ts`, `routing/`, `WireEdge.tsx` | `3fecbd7` |
| [Workbench Modes](State/Workbench%20Modes.md) | State | Simulate/Edit, and Ready/Error/Ended while stepping | `mode.ts`, `App.tsx` mode, `SimContext.ts` `canStep`, `program.ts` `atProgramEnd` | `3fecbd7` |

## By code

Coverage: **Full** = the diagram shows this code's role and main shapes; **Partial** = it appears, but a diagram leaves out a part a reader would need; **None** = no diagram shows it.

| Code | Diagrams | Coverage |
|---|---|---|
| `src/App.tsx` | System, Open and Save, Workbench Modes | Full |
| `src/sim/types.ts` | Sim Core Types | Full |
| `src/sim/simulator.ts` | Sim Core Types, Build Simulator, Step | Partial: `back`, `reset`, `load` and `set` aren't sequenced |
| `src/sim/library.ts`, `params.ts` | Sim, Build Simulator | Full |
| `src/sim/components/index.ts` | Sim | Full |
| `src/sim/components/*/` | Sim | Partial: shown as one box (each type is documented in Component Reference) |
| `src/sim/bits.ts`, `shared/` | Sim | Partial: shown as boxes |
| `src/sim/tools/circuitFile.ts` | Sim, Open and Save, Build Simulator | Full |
| `src/sim/tools/disassembler.ts`, `circuitBuilder.ts` | Sim | Partial: shown as boxes |
| `src/templates/` | System, UI Core Types | Partial: the programs and the stub template aren't drawn |
| `src/ui/SimContext.ts` | System, UI Core Types, Step, Workbench Modes | Partial: `load`, `set` and `back` aren't sequenced |
| `src/ui/mode.ts` | Step, Workbench Modes | Full |
| `src/ui/program.ts` | Workbench Modes | Partial |
| `src/ui/autosave.ts` | Open and Save, UI Core Types | Full |
| `src/ui/circuitFile.ts` | Open and Save | Partial: `withPositions`, `withBends` and `circuitName` are named in calls but not drawn |
| `src/ui/layoutSource.ts` | — | None |
| `src/ui/Canvas.tsx`, `toFlow.ts`, `registry.ts` | System, Render and Route, UI Core Types | Full |
| `src/ui/routing/`, `WireEdge.tsx` | System, Render and Route | Full |
| `src/ui/bends.ts` | Render and Route | Partial: adding, moving and removing a bend point isn't sequenced |
| `src/ui/changes.ts`, `cycleRecord.ts` | UI Core Types | Partial: shapes only; how a snapshot and a record are taken isn't drawn |
| `src/ui/FileMenu.tsx` | Open and Save | Full |
| `src/ui/` panels (`Inspector`, `StatePanel`, `ProgramStrip`, `ComponentNode`) | — | None |
| `src/ui/` helpers (`format`, `theme`, `dotGrid`, `measure`, `portGrid`, `fieldLink`, `fieldTrace`, `registers`, `defaultLayout`, `ValueText`, `Icon`, `InstrTokens`) | — | None (leaves; not expected to need a diagram) |
| `src/ui/prototype/` | — | None (throwaway prototype code) |
| `scripts/gen-components.ts`, `scripts/components/`, `scripts/new-component.ts` | Sim | Partial: shown as boxes |
| `site/` (the docs site: config, link plugin, `src/docs-pipeline.mjs`, `src/sidebar.json`), `scripts/convert-wikilinks.mjs` | — | None |
| `site/tools/docs-editor/` (the docs editor: `server/`, `app/`, `shared/`), `test/tools/docs-editor/` | — | None in this library; [Docs Editor](../Code/Docs%20Editor.md) has its own flowchart and page-state diagram |

## Gaps

Central parts with no diagram, or only a partial one. Each is a proposal only: Brad decides whether a diagram gets made.

| Gap | Proposed diagram | Why | Status |
|---|---|---|---|
| Opening, importing, exporting and autosaving a circuit | Sequence: `Open and Save` | Crosses App, `autosave`, `circuitFile` and localStorage; several bugs in the #14 and #16 reviews lived in this flow | Made (#75) |
| Circuit to canvas, and wire routing | Sequence: `Render and Route` | `toFlow` → React Flow → `useWireRoutes` → libavoid → `WireEdge` is the UI's main pipeline, and the component rework (#18) will change it | Made (#75) |
| UI data shapes | Class: `UI Core Types` | `SimView`, `Visual`, `Store`/`OpenCircuit`, `CycleRecord` are what UI code passes around, and none was drawn | Made (#75) |
| Building a `Simulator` | Sequence: `Build Simulator` | `instantiate` → `connect` → `topoSort` → first `settle` is where a bad circuit is rejected | Made (#75) |
| Sim internals and the component build | Package: `Sim` | `components/`, `shared/`, `tools/` and the `gen:components` generator weren't shown | Made (#75) |
