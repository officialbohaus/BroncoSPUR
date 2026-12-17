---
title: "Preflight review: 84-reorganise-ui"
---

**Range:** `main` 99c329f..28a005d (7 commits), issue #84 "Reorganise the UI code"
**Diff (code only, docs excluded):** 100 files, +2718 −2229. Most of it is moves: 36 files were renamed into feature folders, and `index.css` was split into seven stylesheets.
**Cost (cost tokens):** Standards 183,984 · Spec 246,342 · Bugs 818,676 · orchestration 1,277,832 (fixes 374,845 included) · build 10,151,685. Bugs = 8.1% of build; the whole review = 24.9%.

**Fixes:** S1–S9 in 2439ec5. Sp1 goes in the PR body. A style fingerprint after the fixes still matched the baseline in all six states (0 differences).

## Diagrams

### Folders: before and after

```mermaid
flowchart LR
  subgraph before["src/ui on main"]
    flat["~30 flat modules<br/>SimContext.ts · ComponentNode.tsx · ProgramStrip.tsx<br/>circuitFile.ts · fieldLink.ts · …"]
    proto["prototype/<br/>controlVisuals.tsx · memoryBodies · controlBody<br/>switchBody · activeWires · ControlBreak"]
    rbefore["routing/"]
    css["src/index.css (1,120 lines)"]
  end
  subgraph after["src/ui on the branch"]
    session["session/<br/>session.ts · SessionContext.ts · SessionProvider.tsx<br/>cycleRecord · changes · mode · program"]
    canvas["canvas/<br/>Canvas · ComponentNode · nodeLayout · WireEdge · ControlBreak<br/>routing/ · bodies/ (index · types · parts · shapeBodies · …)"]
    tracing["tracing/<br/>fieldTrace · fieldLink · activeWires · InstrTokens"]
    program["program/<br/>ProgramStrip · CardStack · Listing · cycleText"]
    panels["panels/<br/>Inspector · StatePanel · registers"]
    files["files/<br/>FileMenu · autosave · layout (was circuitFile) · layoutSource"]
    shared["shared/<br/>Icon · ValueText · format · measure · theme · cx"]
  end
  flat --> session & canvas & tracing & program & panels & files & shared
  proto --> canvas & tracing
  rbefore --> canvas
  css -->|"one .css per folder"| after
```

### SimContext split by change rate

Before: one context carried everything, so a hover re-rendered every reader.

```mermaid
flowchart TB
  subgraph before["main"]
    SP["SimProvider (SimContext.ts)<br/>sim · circuit · records · snapshots · error<br/>hover · pins · traces · formats · actions"]
    SP --> all["useSim(): Canvas, ComponentNode, WireEdge, Inspector,<br/>StatePanel, ProgramStrip, InstrTokens, switchBody"]
  end
```

After: a plain `Session` holds the simulation, and the provider holds only UI state, split by how often each part changes.

```mermaid
flowchart TB
  subgraph after["branch"]
    S["Session (session.ts)<br/>sim · circuit · epoch · snapshots · records<br/>step · back · reset · load · set · subscribe"]
    App["App: useState(() => new Session(…))"] --> S
    App --> P["SessionProvider<br/>hover · pins · formats<br/>clears pins when epoch changes"]
    P --> c1["SessionContext → useSession()"]
    S -. "useSyncExternalStore" .-> c2["useCycle(): sim · version · changed · records · canStep · error"]
    P --> c3["CanvasHoverContext → useCanvasHover()"]
    P --> c4["TracedFieldsContext → useTracedFields() / useFieldTraces()"]
    P --> c5["HoverActionsContext → useHoverActions()"]
    P --> c6["FormatsContext → useFormats()"]
  end
```

### ComponentNode and nodeLayout

```mermaid
flowchart LR
  CN["ComponentNode.tsx<br/>hooks · folded chips · control pulse<br/>body size · re-measure effect · markup"]
  CN -->|"node, ChipReads, collapsed"| chipsFor["chipsFor()<br/>which ports get chips, what they show"]
  CN -->|"NodeShape, chips"| layoutNode["layoutNode()<br/>size · padding · port offsets · insets · handleKey"]
  subgraph NL["canvas/nodeLayout.ts (pure, tested)"]
    chipsFor
    layoutNode
  end
```

## Decisions

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| S1 | Standards | Code pages give old flat test/ui paths | Fix | — |
| S2 | Standards | UI Architecture test list names trace.test.ts, misses new tests | Fix | — |
| S3 | Standards | session.ts doc comment says SessionContext.tsx | Fix | — |
| S4 | Standards | UI Overview sketch shows new Session inline | Fix | — |
| S5 | Standards | App.tsx autosave comment says what, not why (also Sp3) | Fix | — |
| S6 | Standards | cx helper half applied: 24 hand-built class strings | Fix: use cx everywhere | — |
| S7 | Standards | pushSnapshot/popSnapshot reused for cycle records | Fix: rename to pushCapped / popCapped | — |
| S8 | Standards | Session.record() returns a 0-or-1 array | Fix: return CycleRecord | undefined | — |
| S9 | Standards | ComponentNode looks up a port's component inline | Fix: componentOf in program.ts | — |
| Sp1 | Spec | No record of the dark/light screenshot check | Fix: verification section in the PR body | — |
| Sp2 | Spec | Session tests not asked for | Disregard: new code deserves tests | — |
| Sp3 | Spec | Stray App.tsx comment: folded into S5 | see S5 | — |
| Sp4 | Spec | libraryTypes test deleted with the function | Disregard: the test only covered the deleted function | — |
| Sp5 | Spec | nodeLayout also exports portsFor | Disregard: ComponentNode needs the port list | — |
| Sp6 | Spec | ChipReads.changed is a set, not a function | Disregard | — |

Bugs: no findings.

## Standards

# Standards review: 84-reorganise-ui

No hard code-standard breaches found; lint/tsc clean. 9 findings: 4 doc-staleness (hard: docs say a file is somewhere it isn't), 5 judgement calls.

## Docs left describing old paths (hard, Code/ pages)

1. **Stale test paths after the test/ui regroup.** Code pages still cite flat `test/ui/*.test.ts`:
   - `docs/BroncoSPUR/Code/UI Architecture.md:59` `test/ui/changes.test.ts` (now `test/ui/session/`), `:72` `test/ui/fieldTrace.test.ts` (now `tracing/`).
   - `docs/BroncoSPUR/Code/Adding a Component.md:73,132` and `Nodes and Port Chips.md:26` `test/ui/registry.test.ts` (now `test/ui/canvas/`).
   - `docs/BroncoSPUR/Code/Wire Routing.md:79` `test/ui/bends.test.ts` (now `canvas/`).
2. **UI Architecture "Tests" list is wrong**, `docs/BroncoSPUR/Code/UI Architecture.md:125`: names `trace.test.ts` (does not exist) and omits the new `session/session.test.ts` and `canvas/nodeLayout.test.ts`.
3. **Wrong file name in a doc comment**, `[src/ui/session/session.ts:37](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/ui/session/session.ts#L37)`: "SessionContext.tsx"; the file is `SessionContext.ts`.
4. **UI Overview sketch vs code**, `docs/BroncoSPUR/Code/UI Overview.md:36`: `<SessionProvider session={new Session(circuit, program)}>` reads as a new Session per render; code holds it in `useState` (`[src/App.tsx:93](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/App.tsx#L93)`). Minor; say "created once".

UML: pages naming SimContext / `src/ui/*` flat paths are stale (known, handled separately).

## Owner's why-comment rule (judgement)

5. `[src/App.tsx:39](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/App.tsx#L39)` `// triggers on changes to autosave entry` says *what* the effect does, not *why* it is an effect here. Rule: a small implementation choice carries a one-line why-comment.

## Baseline smells (judgement)

6. **Duplicated Code / half-applied helper**: `src/ui/shared/cx.ts` is new, but 24 hand-built class strings remain, e.g. `[src/ui/canvas/bodies/parts.tsx:29](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/ui/canvas/bodies/parts.tsx#L29)` ``className={`body-cell-value${changed ? ' body-flash' : ''}`}``, `[src/ui/program/ProgramStrip.tsx:25](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/ui/program/ProgramStrip.tsx#L25)`, `[src/ui/panels/StatePanel.tsx:30](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/ui/panels/StatePanel.tsx#L30),65,108`, `[src/ui/program/Listing.tsx:63](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/ui/program/Listing.tsx#L63),71`. Either use `cx` throughout or note why not.
7. **Mysterious Name**: `[src/ui/session/session.ts:91](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/ui/session/session.ts#L91),101` `pushSnapshot(this.records, ...)` / `popSnapshot(this.records)` reuse snapshot helpers for cycle records; the name hides that they are generic capped-stack ops. Rename (e.g. `pushCapped`).
8. **Mysterious Name**: `[src/ui/session/session.ts:166](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/ui/session/session.ts#L166)` `private record(): CycleRecord[]` returns a 0-or-1 array, then callers unwrap `r[0]` (`:90-91`, `:126-127`). Return `CycleRecord | undefined`.
9. **Feature Envy**: `[src/ui/canvas/ComponentNode.tsx:54-57](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/ui/canvas/ComponentNode.tsx#L54-L57)` `isControl` looks up the component by splitting the port id and scanning `circuit.components`; the same "component of a port" lookup belongs beside `driverOf` in `session/program.ts`.

## Spec

# Spec review: 84-reorganise-ui (main 99c329f..28a005d)

The plan is followed closely. The folder layout and the test/ui mirror are in place. prototype/ is gone, and protoFor/Proto are now bodyFor/BodyDef with the table in `canvas/bodies/index.ts`, so no eslint-disable is left. circuitFile.ts became files/layout.ts, circuitBuilder.ts is deleted, Overview.md is fixed, there is one stylesheet per folder, and `pv-` classes were renamed. Session and its six hooks plus useFieldTraces exist, and useSim/SimContext are gone. The provider clears pins on an epoch change, which matches the old reset/load. "Session" is in the glossary. CardStack and Listing are verbatim moves. 6 findings, all low or medium.

## (a) Missing or partial

1. **Screenshot check not shown** (medium). Spec: "When ... Simulate/Edit are screenshotted dark and light; Then ... the screenshots match." The commits (9170aab, f1f1220, c8d7989, 2a67887) report only "computed styles match the baseline in six app states". Nothing records screenshots of Simulate and Edit in both themes. The proof belongs in the PR body or `docs/BroncoSPUR/Reviews/`.

## (b) Not asked for

2. **New Session tests** (low). Spec: "tests for node size only". `test/ui/session/session.test.ts` (81 lines, 7 tests) is new. The tests are harmless, but the spec asked for new tests only in nodeLayout. Together with nodeLayout.test.ts they explain the jump to 478 tests.
3. **Stray comment** (trivial). `[src/App.tsx:39](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/App.tsx#L39)`: `// triggers on changes to autosave entry`. It was added in c8d7989 above an effect this change does not touch, and it is not part of the Session work.

## (c) Implemented, but looks wrong

4. **A test was deleted** (low). Spec: "every test passes unchanged" and "library types ... moved into tests". `libraryTypes()` was not moved into a test. It was inlined as `Object.keys(library)` at `[test/sim/library.test.ts:18](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/test/sim/library.test.ts#L18)`, and its own `group('libraryTypes')` test (main `[test/sim/library.test.ts:39](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/test/sim/library.test.ts#L39)`) was deleted. All other test edits are import paths, comment paths, or the helper moves that were signed off (sideOf, fieldTrace), except one more: a max-len rewrap that adds a `Wire` type in `test/ui/canvas/routing/route.test.ts`.
5. **A third function in nodeLayout** (low). Spec: "two functions chipsFor and layoutNode". `[src/ui/canvas/nodeLayout.ts:92](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/ui/canvas/nodeLayout.ts#L92)` also exports `portsFor`, which [ComponentNode.tsx:89](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/ui/canvas/ComponentNode.tsx#L89) uses.
6. **ChipReads is not all functions** (low). Spec: "ChipReads as functions". `[src/ui/canvas/nodeLayout.ts:88](https://github.com/officialbohaus/BroncoSPUR/blob/28a005d892079ab08d27caf0e8f9d5a16785f131/src/ui/canvas/nodeLayout.ts#L88)` has `changed: ReadonlySet<string>`, a field, next to the function members.

Worst: #1. The spec's own acceptance check, screenshots in dark and light, has no evidence in the branch.

## Bugs

# Bugs review: 84-reorganise-ui vs main

**No bugs found.**

The app runs in the browser (Vite, React 19). Everything below was traced by hand against `main`, and checked with `tsc -b` (clean), `vitest run --dir test` (478/478 pass), `vite build` (succeeds) and `eslint src` (clean).

## What was checked

- **SimContext → Session / SessionProvider.** Step, Back, Reset, load, set and dismissError each do the same as before:
  - an error leaves the cycle where it was, and `version` doesn't move;
  - Back clears the error;
  - restart resets the snapshots and records and moves `version` on;
  - `set` replaces only the last snapshot and record.
  - `canStep` is worked out in `view()` after every notify. No sim mutation skips `notify`; every caller goes through Session actions.
  - Reset and load still clear the wire pin and the field pins, now through the epoch: `setState` during render in SessionProvider. That runs before its children render, so no child sees stale pins. Hover state isn't cleared, same as main.
  - `useClockKeys` gets a stable Session whose `canStep` getter reads the current view. Main's listener closed over a `view` that could go stale between renders, so this is no worse.
  - The per-version caches (`activity`, `traceFields`) are keyed by sim identity plus `version`. Each circuit gets a new Session and so a new sim, so caches can't collide across circuits.
- **Re-render coverage.** Every component that reads `sim` during render now subscribes through `useCycle()`: Listing, CardStack, StepControls, ClockStrip, panels, WireEdge, ComponentNode and the `useTraced` users. Nothing reads mutable sim state through `useSession()` alone. React Flow's memoised nodes still update, because `useSyncExternalStore` gets through `memo`.
- **ComponentNode → nodeLayout.ts.** The constants map one to one (`ROW_INSET` 6, `ROW_GAP` 8). So do the `across`/`along`/`pitch`/height/minWidth formulas, port offsets, `portX`/`portY` fallbacks, insets, the handle key, Handle type, and the control pulse tracking.
- **Stylesheet split.** Old and new rule sets are identical once `pv-` is renamed to `body-`.
  - Where two rules share a class and a property, I compared their order and specificity. No reversal changes which rule wins on the same element. Every reversal found is either at a different specificity or in a different container.
  - `@xyflow/react/dist/style.css` still loads after the app's `.react-flow__*` rules, as on main. `bodies.css` now loads before it, but it has no selectors that compete with xyflow's.
- **Unused-export sweep and dead code.** `libraryTypes`, `fieldTrace`, `KNOWN_TAGS`, the empty `circuitBuilder.ts`: the typecheck is clean, and no script, workflow or config refers to an old `src/ui/...` path.
- **ProgramStrip split.** CardStack and Listing are identical apart from imports and hooks.
