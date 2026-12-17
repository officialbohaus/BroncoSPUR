---
title: "UML advocate report: 84-reorganise-ui"
---

UML Advocate · level 3 (default: the UML folder has no `README.md` giving a level)

**Mode:** report only. Brad asked for this run to save its report for later and not start docs-director or uml-director. No diagram was read closely, judged or changed. The page list below comes from the coverage ledger (`UML/Coverage.md`) and a search of the pages for old names and paths.
**Range:** `main` 99c329f..2439ec5 (the last code commit), issue #84 "Reorganise the UI code"
**Diagram tool:** Mermaid (from `Coverage.md`)

## What changed

| Thing | Kind | Change | Evidence |
|---|---|---|---|
| `src/ui` folder layout: `session/`, `canvas/` (`routing/`, `bodies/`), `tracing/`, `program/`, `panels/`, `files/`, `shared/` | module | changed | 36 renames in f39dce5 |
| `prototype/` folder → `canvas/bodies/` (`bodyFor`, `BodyDef`, table in `bodies/index.ts`), `tracing/activeWires.ts`, `canvas/ControlBreak.tsx` | module | renamed | f39dce5 |
| `src/ui/circuitFile.ts` → `src/ui/files/layout.ts` | module | renamed | f39dce5 |
| `src/sim/tools/circuitBuilder.ts` | module | removed | 68869e6 |
| Unused exports (`libraryTypes`, `KNOWN_TAGS`, `fieldTrace` and others) | module | removed or unexported | 68869e6 |
| `index.css` → one stylesheet per UI folder | module | changed | 9170aab (no diagram shows CSS) |
| `type:Session`: a plain class owning the sim, snapshots, cycle records, `epoch`, `version`, error; actions `step`, `back`, `reset`, `load`, `set`, `dismissError`, `subscribe` | type | added (replaces `SimView`'s owner) | `src/ui/session/session.ts`, c8d7989 |
| `type:CycleView`: what `useCycle()` returns (`sim`, `version`, `changed`, `records`, `canStep`, `error`) | type | added (replaces `SimView`) | `session.ts` |
| `SimContext` / `SimProvider` / `useSim` | module | removed | c8d7989 |
| Session contexts and hooks: `useSession`, `useCycle`, `useCanvasHover`, `useTracedFields`, `useHoverActions`, `useFormats`, plus `useFieldTraces` | module | added | `session/SessionContext.ts`, `tracing/fieldLink.ts` |
| `SessionProvider`: hover, pins and formats; clears pins when the Session's `epoch` changes | module | added | `session/SessionProvider.tsx` |
| `scenario:step`: key or button → `Session.step` → `notify` → `useSyncExternalStore` re-render | flow | changed | `session.ts`, `SessionContext.ts`, `App.tsx` `useClockKeys` |
| `scenario:reset-or-load`: `restart` moves `epoch`, the provider clears pins on the next render | flow | changed | `session.ts`, `SessionProvider.tsx` |
| Workbench `canStep` / error: now `Session.canStep` and `CycleView.error`; `StepError` component in `App.tsx` | state | changed | c8d7989 |
| `canvas/nodeLayout.ts`: `chipsFor`, `layoutNode`, `portsFor`, `ChipReads`, `NodeShape`, `NodeLayout` | module | added (split from `ComponentNode`) | 2a67887 |
| `program/CardStack.tsx`, `program/Listing.tsx`, `program/cycleText.ts` | module | added (split from `ProgramStrip`) | 28a005d |
| `pushSnapshot`/`popSnapshot` → `pushCapped`/`popCapped`; `componentOf` in `session/program.ts` | module | renamed / added | 2439ec5 |

Leaf or outside: tests, docs, CSS, `shared/cx.ts`.

## Pages it affects

Every UML link into `src/ui/` now points at a path that no longer exists, so each page below needs its links moved even where its drawing still holds.

| Page | Why it's stale | Likely work |
|---|---|---|
| [UI Core Types](../UML/Class/UI%20Core%20Types.md) | Draws `SimView` and `SimContext`, names `useSim`; 8 links into old `src/ui/` paths. `Session`, `CycleView` and the split contexts aren't drawn | Redraw the Simulating section around `Session` and `CycleView`; move links |
| [System](../UML/Package/System.md) | Shows `src/ui/` as a flat top level plus `routing/`; names `SimContext`, `SimView`, `useSim` | Redraw the UI side as the feature folders; move links |
| [Step](../UML/Sequence/Step.md) | Sequences `SimContext.step`; 3 old links | Re-sequence through `Session.step`, `notify` and `useCycle` |
| [Workbench Modes](../UML/State/Workbench%20Modes.md) | Names `SimContext`'s `canStep`; 4 old links | Point at `Session.canStep` and `CycleView.error`; move links |
| [Build Simulator](../UML/Sequence/Build%20Simulator.md) | Names `SimContext` and `useSim` as the caller of `new Simulator`; 1 old link | The caller is now `new Session(…)` in Workbench |
| [Open and Save](../UML/Sequence/Open%20and%20Save.md) | 8 links to `src/ui/autosave.ts`, `FileMenu.tsx` and others at old paths; `circuitFile.ts` is now `files/layout.ts` | Move links; check names |
| [Render and Route](../UML/Sequence/Render%20and%20Route.md) | 7 links to `Canvas.tsx`, `toFlow.ts`, `registry.ts`, `routing/`, `WireEdge.tsx` at old paths | Move links; `ComponentNode` now sizes itself through `nodeLayout` if the page shows that |
| [Sim](../UML/Package/Sim.md) | Draws `circuitBuilder.ts` (deleted); links into `src/ui/prototype/` | Drop the box; move the link |

## Coverage ledger rows to change

`Coverage.md`'s **Diagrams** "Covers" column and its **By code** table name the old flat paths throughout. Rows to rewrite:

- `src/ui/SimContext.ts` → `src/ui/session/session.ts`, `SessionContext.ts`, `SessionProvider.tsx`. Still Partial: `load`, `set` and `back` aren't sequenced.
- `src/ui/circuitFile.ts` → `src/ui/files/layout.ts`.
- `src/sim/tools/circuitBuilder.ts`: remove.
- `src/ui/prototype/` (None, throwaway) → now real code in `canvas/bodies/`, `tracing/activeWires.ts`, `canvas/ControlBreak.tsx`: decide whether it stays None.
- The panels row: `ComponentNode` now has a pure, tested `canvas/nodeLayout.ts`; `ProgramStrip` now has `CardStack` and `Listing`.
- Every other `src/ui/<file>` row: add its folder.

## Possible new pages (proposals only; Brad decides)

- **Sequence: Session actions.** `back`, `reset`, `load` and `set`, and how pins clear on an epoch change. The ledger already lists these as missing from `SimContext`'s coverage.
- **Class or package: the session contexts.** Which hook each component reads, and why hover is split from traces. It's the main design decision of the hub phase, and the decision diagrams drawn for it live only in the conversation.

## Not done in this run

Brad asked for report only, so these are left for a later run:

- Neither director was started. Nothing was judged against level 3 or signed off.
- No diagram, caption or ledger row was edited.
- No run was logged to `runs.jsonl` or `usage-log.md`, because a report-only run would skew the figures.

To run it properly later, start from the table above as the change brief's **Changed things**. The context: #84 is a pure reorganisation with no behaviour change, apart from the Session design signed off on 2026-12-16.
