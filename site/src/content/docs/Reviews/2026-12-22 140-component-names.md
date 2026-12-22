---
title: "Preflight review: 140-component-names (2026-12-22)"
---

- **Range:** `e6125d4` → `b62009b` on `140-component-names`: all three pull requests of issue #140 (#154, #155 and this one). Fixes in `79b47f9`.
- **Diff:** code only, 56 files, +1347 −592.
- **Cost** (price-weighted tokens): Standards 377k, Spec 331k, Bugs 369k, fixes 605k. Build 3,547k, across all three PRs. See the usage log.

Spec's finding 4 and Bugs' second are the same one, counted once as B2. Nothing found was on a common path. B1 and B2 were already on `main`.

## Diagrams

Who holds the open circuit, before and after:

```mermaid
flowchart LR
  subgraph Before
    app1["App<br/>layout, bends, program"] --> auto1["autosave"]
    app1 --> s1["Session<br/>circuit and run"]
    canvas1["Canvas<br/>its own bends"] --> app1
  end
  subgraph After
    canvas2["Canvas, ProgramPicker"] -- "edit(move, bend, rename, loadProgram…)" --> s2["Session<br/>document and run"]
    s2 -- onEdit --> auto2["autosave"]
    s2 --> view["CycleView<br/>cycle or null, problems"]
    view --> ui["canvas, panels, ProblemList"]
  end
```

The document and what the Session shows:

```mermaid
classDiagram
  class CircuitDocument {
    circuit: ReadonlyCircuit
    layout: Layout
    program?: LoadedProgram
  }
  class ComponentInstance {
    id: string
    type: string
    name?: string
    params?: object
  }
  class CycleView {
    cycle: Cycle | null
    problems: readonly Problem[]
  }
  class Session {
    document: CircuitDocument
    view: CycleView
    edit(change)
  }
  Session o-- CircuitDocument
  Session o-- CycleView
  CircuitDocument o-- ComponentInstance
```

Opening a circuit:

```mermaid
stateDiagram-v2
  [*] --> Refused: not a circuit, or unusable ids
  [*] --> Listed: other errors
  [*] --> Running: no errors
  [*] --> CannotStart: cycle 0 throws
  CannotStart --> Running: a program that starts
  Running --> Running: step, layout edit, rename
  Listed --> Listed: layout edit, rename
```

## Decisions

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| S1 | Standards | A docs page says Reset is never disabled | Fix | `79b47f9` |
| S2 | Standards | The docs describe the Inspector as it was | Fix | `79b47f9` |
| S3 | Standards | `rename` is missing from the file map | Fix | `79b47f9` |
| S4 | Standards | Three smaller out-of-date phrases | Fix | `79b47f9` |
| S5 | Standards | Live Edit promises highlighting that isn't built (#34) | Fix: say so in the page | `79b47f9` |
| S6 | Standards | Two scenario tests sit under the wrong heading | Fix | `79b47f9` |
| S7 | Standards | The same type is written out in three places | Fix: `ReadonlyCircuitFile` | `79b47f9` |
| S8 | Standards | Two tiny repeats | Disregard | — |
| S9 | Standards | Each drawn body checks for "no values" itself | Disregard | — |
| Sp1 | Spec | A wire can be neither drawn nor listed | Fix: list its other end | `79b47f9` |
| Sp2 | Spec | A saved circuit that can't be read is replaced without a word | Fix: say so | `79b47f9` |
| Sp3 | Spec | The Reset layout test checks two copies of four | Fix | `79b47f9` |
| Sp4 | Spec | Picking a program can throw with nothing shown | Folded into B2 | — |
| Sp5 | Spec | A Slice still looks like zeros when nothing can run | Fix: draw a plain line | `79b47f9` |
| B1 | Bugs | Picking a program overwrites another tab's saved work | Fix: save only when the circuit or layout changed | `79b47f9` |
| B2 | Bugs | Picking a program fails silently when the circuit can't start | Fix: load it and keep the problem listed | `79b47f9` |
| B3 | Bugs | No bend point on the second wire into an input | Disregard | — |
| B4 | Bugs | A cancelled bend drag shows a place that isn't saved | Fix: treat a cancel as letting go | `79b47f9` |

## Standards

# Standards review: 140-component-names

No layer or import breach found. The hard findings are all docs the change made untrue.

## Hard: documented standards

Rule for S1–S4: CONTRIBUTING.md, "Update the docs the change makes untrue."

**S1. Docs say Reset is never disabled; it now can be.**
`site/src/content/docs/Code/UI Architecture.md:52`: "Reset is never disabled". Code: `disabled={!cycle}` (`[src/ui/program/ProgramStrip.tsx:84](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/program/ProgramStrip.tsx#L84)`). Decisions/Circuit Document.md also says Reset is off, so the page is wrong, not the code.

**S2. Inspector descriptions predate names, unreadable components and "–".**
- `Code/UI Architecture.md:91`: "Shows the selected component's id and registry type name". It now shows the name, with the id beside the type (`[src/ui/panels/Inspector.tsx:59](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/panels/Inspector.tsx#L59)`).
- `Code/UI Architecture.md:93`: inputs show a value "or 'unconnected'". A wired input without a value shows `NO_VALUE` (`[Inspector.tsx:50](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/panels/Inspector.tsx#L50)`). The "can't be read" view is missing.
- Same old wording: `[Decisions/UI.md:34](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/site/src/content/docs/Decisions/UI.md#L34)`, `[Glossary.md:184](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/site/src/content/docs/Glossary.md#L184)`.

**S3. `rename` is missing from the file map.**
`[Code/Overview.mdx:86](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/site/src/content/docs/Code/Overview.mdx#L86)` lists "move, bend, setLayout, loadProgram"; `rename` is at `[src/session/edits.ts:54](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/session/edits.ts#L54)`.

**S4. Smaller stale wording.**
- `Code/Nodes and Port Chips.md:41`: a node renders "its title, id and summary". It renders name, type and summary (`[src/ui/canvas/ComponentNode.tsx:150](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/canvas/ComponentNode.tsx#L150)`).
- `Code/Nodes and Port Chips.md:97`: "the id label" is now `NodeName` (`[src/ui/canvas/bodies/parts.tsx:24](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/canvas/bodies/parts.tsx#L24)`).
- `Decisions/Circuit Document.md:15`: "Refusing them, as today" is no longer today.

## Judgement calls

**S5. Culprit isn't highlighted.** Decisions/Live Edit.md:61 says an invalid circuit's "culprit is highlighted". `[src/ui/panels/ProblemList.tsx:25](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/panels/ProblemList.tsx#L25)` shows only `p.message`, not `components` or `wires`. Circuit Document.md doesn't promise highlighting, so this may be later work; the docs should say so.

**S6. Scenario tests split across describes.** CONTRIBUTING: use "the feature's title in the `describe`". "Renaming a component" and "A layout edit keeps the run" sit under `describe('Session.edit')` (`[test/session/edits.test.ts:103](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/test/session/edits.test.ts#L103)`), not "One circuit document" as in `[test/ui/files/autosave.test.ts:218](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/test/ui/files/autosave.test.ts#L218)`.

**S7. Data Clumps (possible).** `ReadonlyCircuit & { readonly layout: Layout }` is spelled out in `[src/session/document.ts:45](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/session/document.ts#L45)`, `[src/sim/tools/circuitFile.ts:12](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/sim/tools/circuitFile.ts#L12)` and `[src/ui/files/layoutSource.ts:20](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/files/layoutSource.ts#L20)`. A named `ReadonlyCircuitFile` would do.

**S8. Duplicated Code (possible).**
- `{ lines: [NO_VALUE], size: 'normal' as const }`: `[src/ui/canvas/WireEdge.tsx:54](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/canvas/WireEdge.tsx#L54)`, `[src/ui/canvas/nodeLayout.ts:125](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/canvas/nodeLayout.ts#L125)`.
- `component.name ?? component.id`: `[Inspector.tsx:26](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/panels/Inspector.tsx#L26)` and `:59`, repeating the rule in `nameOf`.

**S9. Repeated Switches (possible).** `hasValues ? … : NO_VALUE` recurs across the drawn bodies, e.g. `[memoryBodies.tsx:119](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/canvas/bodies/memoryBodies.tsx#L119)`, `[shapeBodies.tsx:92](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/canvas/bodies/shapeBodies.tsx#L92)`, `[controlBody.tsx:34](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/canvas/bodies/controlBody.tsx#L34)`, `[switchBody.tsx:42](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/canvas/bodies/switchBody.tsx#L42)`. Each new body must remember it. The fallbacks differ, so leaving it is defensible.

## Spec

# Spec review: #140, #128, #54 (e6125d4...b62009b)

Five findings. All 613 tests pass. UI code was read, not run.

## (a) Missing or partial

**1. A wire can be neither drawn nor listed. P3, confirmed by running it.**
Spec: "a list of all its problems"; pick 5: a wire with a missing end "is only in the list".
A wire from an unreadable component to a missing one (`zz.out → gone.x`) is dropped by `[src/ui/canvas/toFlow.ts:120](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/canvas/toFlow.ts#L120)` and skipped by `checkWires` (`[src/sim/checkCircuit.ts:180](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/sim/checkCircuit.ts#L180)`). A comment in `toEdges` accepts this; the decision note doesn't.

**2. #54's silent fallback remains for saved text that can't be parsed. P3, from reading.**
Spec (#54): "I should be told it can't be opened and why".
The renamed-type case is fixed. If `parseCircuit` still throws, `[src/ui/files/autosave.ts:87](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/ui/files/autosave.ts#L87)` swallows the reason, the default template opens, and `[src/App.tsx:120](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/App.tsx#L120)` still lists the import.

**3. The "Reset layout" test skips part of its scenario. P3.**
Spec: "every copy of the layout is the template's again".
`[test/ui/files/autosave.test.ts:252](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/test/ui/files/autosave.test.ts#L252)` checks the autosave and the reopened document, not the open Session's document or Export.

## (b) Not asked for

None worth acting on.

## (c) Looks implemented, but wrong

**4. Picking a program can throw with nothing shown. P2, throw confirmed by running it.**
Spec: "Picking a program is an edit"; "A broken circuit stays open".
A circuit with one InstrMem and a misaligned constant address now opens (`cannot-start`) with the program picker shown. Picking another program throws inside `edit` (`src/session/session.ts`), and `[src/App.tsx:169](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/App.tsx#L169)` doesn't catch it, so the choice is lost. No test covers this.

**5. A Slice still draws zeros when nothing can run. P3, from reading.**
Spec: "Values read "–", not 0".
`sliceBody` (`src/ui/canvas/bodies/shapeBodies.tsx`) uses `input('in') ?? 0`: its digits show "–", but its bit strip looks like an input of 0.

## Scenarios

All five have a test of the same name.

| Scenario | Tests it? |
|---|---|
| Moving a component | Document, Export, autosave; canvas left to a manual check |
| A layout edit keeps the run | Yes |
| Reset layout | Partly (finding 3) |
| A broken circuit stays open | Yes, at Session level |
| Renaming a component | Yes |

#140's "the current cycle stays on screen" is replaced by pick 4, so it isn't a finding.

## Bugs

# Bugs: 140-component-names (e6125d4...b62009b)

4 findings: 1 × P2, 3 × P3. No P0 or P1.

## P2 · Picking a program overwrites another tab's saved work · [src/App.tsx:86](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/App.tsx#L86), src/ui/files/autosave.ts `onEdit`

**Scenario:** Given the app open in tabs A and B, and I move components (or import a circuit) in A. When I only pick another program in B, then A's work should stay saved, since the program isn't autosaved. But B writes its whole stale autosave, and A's layout or imported circuit is gone after a reload.

**Evidence:**
- `onEdit` saves on any new document: `if (session.document === last) return … save(last)`. `loadProgram` makes a new document although nothing saved has changed.
- `remember` returns a new entry built on that tab's own copy (`{ ...autosave, open: name, layouts }`), so `useEffect(() => saveAutosave(autosave), [autosave])` writes it.
- Before this diff, `choose()` called only `setProgramIndex` and `session.load`, and wrote nothing.

**Confidence:** Confirmed. A script with two Sessions sharing one store lost A's layout.

```mermaid
sequenceDiagram
    participant A as Tab A
    participant S as localStorage
    participant B as Tab B
    A->>S: load
    B->>S: load
    A->>S: move(pc) saved
    B->>B: edit(loadProgram)
    B->>S: ✗ writes B's stale entry, A's move is lost
```

## P3 · Picking a program fails silently when the circuit can't start · [src/App.tsx:169](https://github.com/officialbohaus/BroncoSPUR/blob/b62009b604562aa396c9b0bfde87d1d52ee7b5c9/src/App.tsx#L169), src/session/session.ts `edit`

**Scenario:** Given an imported circuit whose InstrMem address settles misaligned (Constant 2 → `im.addr`), listed as `cannot-start`. When I pick another program, then I should be told it failed. But the handler throws, and nothing new is shown.

**Evidence:** `this.first = this.sim.start(after.program?.words)` is not wrapped in `attempt`, and the picker's `onChange` calls `session.edit(loadProgram(…))` with no catch. Import used to refuse such files.

**Confidence:** Confirmed that `edit` throws `InstrMem: misaligned address 0x2` with `view.error` null. The on-screen result is read from the code.

## P3 · A bend point can't be added to the second wire into an input · src/ui/canvas/Canvas.tsx `addBend`, src/session/edits.ts `bend`

**Scenario:** Given an open circuit with two data wires into `r.d` (`driven-twice`). When I double-click the second in Edit mode, then it should get a bend point. But nothing happens.

**Evidence:** `toEdges` gives it the id `` `${w.to}#${nth}` ``. `addBend` passes `edge.id` to `bend`, which ignores it: `!document.circuit.wires.some(w => w.to === to)`.

**Confidence:** Confirmed. `bend('r.d#2', …)` returned the same document.

## P3 · A cancelled bend drag shows a position that is never saved · src/ui/canvas/WireEdge.tsx `BendHandles`, src/ui/canvas/Canvas.tsx `dragged`

**Scenario:** Given a bend point being dragged by touch. When the browser cancels the pointer, then the point should go back or be saved. But the canvas keeps showing the new place while Export and the autosave have the old one. Editing another wire's bend makes it jump back.

**Evidence:** Only `onPointerUp` calls `change(…, true)`, which clears `dragged`; there is no `onPointerCancel`. Before, the canvas's own `bends` kept the point, and the next layout edit saved it.

**Confidence:** Plausible. It depends on the browser sending `pointercancel` here. `.bend-handle` sets no `touch-action`; I didn't test on a touch device.
