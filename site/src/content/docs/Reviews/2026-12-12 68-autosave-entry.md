---
title: "Preflight review: 68-autosave-entry"
---

- **Range:** `main..68-autosave-entry`, 00076ea..00e2cad (1 commit), issues #68, #60, #55
- **Diff (code only):** 6 files, +309 −288
- **Cost (cost tokens):** build 2,653,779 · Standards 180,308 · Spec 138,587 · Bugs 176,276 · orchestration 1,258,323 (fixes 185,638 included). Bugs = 6.6% of build; all three reviewers = 18.7%; with orchestration = 66.1%.

**Summary:** Standards 7 (worst: S1, UI Architecture.md still describes the old Reset and autosave). Spec 3 (Sp1 folded into S4, Sp3 folded into B3; the one left is Sp2, a docstring saying the imported layout is left out until arranged). Bugs 3, all P3 (worst: B3, a save with an unknown version is read as version 1 and loses every template's bend points).

## Diagrams

### The autosave's shape, before and after

Before (main):

```mermaid
classDiagram
    class Store {
        open: string | null
        layouts: Record~template, Positions~
        bends: Record~template, Bends~
        imported: name, file | null
    }
    class OpenCircuit {
        name
        circuit: CircuitFile
        programs
        template: number | null
    }
    note for Store "imported.file is overwritten with the arranged circuit (#55)"
```

After (68-autosave-entry):

```mermaid
classDiagram
    class AutosaveEntry {
        version: 2
        open: string | null
        layouts: Record~template, Layout~
        imported: name, file, layout? | null
    }
    class OpenCircuit {
        name
        circuit: CircuitFile
        home: CircuitFile
        programs
        template: number | null
    }
    class Layout {
        nodes: Record~id, ComponentPos~
        wires?: Record~toPort, WirePoint[]~
    }
    AutosaveEntry --> Layout : per template
    AutosaveEntry --> Layout : imported, as arranged
    OpenCircuit --> Layout : circuit.layout
```

### Arranging and Reset, before and after

Before: two callbacks out of the canvas, and Reset sent the home layout back up.

```mermaid
sequenceDiagram
    participant C as Canvas
    participant A as App
    participant S as autosave.ts
    C->>A: onMove(positions)
    A->>S: remember(withPositions(...))
    C->>A: onBends(bends)
    A->>S: remember(withBends(...))
    C->>A: onReset(positions, bends)
    Note over A: home = open.circuit for an import (lost after reopen, #55)
```

After: one `onLayout`, and Reset goes to `open.home`.

```mermaid
sequenceDiagram
    participant C as Canvas
    participant A as App
    participant S as autosave.ts
    C->>A: onLayout(layoutOf(nodes, bends))
    A->>S: remember(open with withLayout(circuit, layout))
    C->>A: onReset()
    alt template
        A->>S: forget(name)
    else imported
        A->>S: remember(open with circuit = home)
    end
```

### Reading a saved entry

```mermaid
flowchart LR
    T[localStorage text] --> P{parses as an object?}
    P -- no --> E[EMPTY_AUTOSAVE]
    P -- yes --> V{version 2?}
    V -- yes --> L2[validLayout per known template]
    V -- no --> L1["validLayout({ nodes: positions, wires: bends[name] })"]
    L2 --> I[imported: name, file, layout?]
    L1 --> I
    I --> O[openFrom: withLayout onto the code or parsed circuit]
```

## Decisions

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| S1 | Standards | UI Architecture.md still says Reset puts *the template's* positions back; misses the imported circuit and whole-layout autosave | Fix | 9229ce6 |
| S2 | Standards | Sharing.md still says "saved only once it's dragged" / "dragged layout"; bend edits also save | Fix | 9229ce6 |
| S3 | Standards | Relative `./circuitFile.ts` import in an edited line of autosave.ts | Fix | 9229ce6 |
| S4 | Standards | `Positions` type exported but unused (Spec's Sp1 folded in here) | Fix | 9229ce6 |
| S5 | Standards | `Object.keys(wires).length ? { nodes, wires } : { nodes }` written twice | Fix | 9229ce6 |
| S6 | Standards | Drag-stop prop inlines "nodes with the dragged ones moved" | Fix | 9229ce6 |
| S7 | Standards | `arrange` / "arranged" next to the Glossary's _Avoid_: arrangement | Fix: use the glossary term "layout edit" | 9229ce6 |
| Sp1 | Spec | Unused `Positions`: folded into S4 | — | — |
| Sp2 | Spec | `imported.layout` docstring says "left out until arranged", but it's always written | Fix | 9229ce6 |
| Sp3 | Spec | Non-2 version read as version 1: folded into B3 | — | — |
| B1 | Bugs | Saved template layout said not to hold rotation. Checked: wrong, the saved entry is the circuit's layout after `withLayout`, which keeps rotation | Disregard: not a bug, the saved layout keeps rotation | 9229ce6 |
| B2 | Bugs | A component and wire added in code to a template with a saved layout: the node gets its code position, the wire loses its code bend points | Disregard: follows "the whole saved layout wins"; graceful template updates filed as a feature | #82 |
| B3 | Bugs | A save with an unknown version is read as version 1, emptying every template layout and dropping code bend points (Spec's Sp3 folded in here) | Fix | 9229ce6 |

## Standards

# Standards review: 68-autosave-entry (00e2cad)

## (a) Documented-standard violations

1. **Stale doc page (hard).** `docs/BroncoSPUR/Code/UI Architecture.md:100` still says "**Reset layout** puts the template's positions and bend points back. Dragged positions and bend points are autosaved". After this change Reset layout also returns an *imported* circuit to its layout as imported (`OpenCircuit.home`, [src/App.tsx:59-65](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/App.tsx#L59-L65)), and what's autosaved is the whole layout. Rule: Code/Overview.md Conventions, "Docs are updated in the same change as the code."
2. **Stale wording in Decisions (soft).** `[docs/BroncoSPUR/Decisions/Sharing.md:24](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/docs/BroncoSPUR/Decisions/Sharing.md#L24)` was edited in this change but its last sentences still say a template's layout is saved "once it's dragged" and each keeps "its own dragged layout". The code now saves on any arranging, bend point edits included ([src/App.tsx:53-55](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/App.tsx#L53-L55), src/ui/autosave.ts `markOpen` doc). Same rule.
3. **Relative import (soft).** `[src/ui/autosave.ts:16](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/autosave.ts#L16)` `import { withLayout, type Bends } from './circuitFile.ts'` is a line this change edits. Rule: Overview.md Conventions, "Imports use the `#src/*` alias". This was flagged soft in the #52 review because relative imports are common in src/ui.

## (b) Baseline smells (judgement calls)

4. **Possible Speculative Generality / dead export.** `[src/ui/circuitFile.ts:10](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/circuitFile.ts#L10)` adds `export type Positions = Record<string, { x: number; y: number }>`, but nothing in src/ or test/ imports it now that `withPositions`, `onMove` and the autosave's `Positions` are gone. Delete it, or use it.
5. **Possible Duplicated Code.** The same tail appears twice:
   `[src/ui/circuitFile.ts:36](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/circuitFile.ts#L36)` `Object.keys(wires).length ? { nodes, wires } : { nodes }`
   `[src/ui/autosave.ts:202](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/autosave.ts#L202)` `return Object.keys(wires).length ? { nodes, wires } : { nodes }`
   Also `openTemplate`/`openImported` ([src/ui/autosave.ts:56](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/autosave.ts#L56), :67) both spell `x ? withLayout(circuit, x) : circuit, home: circuit`.
6. **Possible Mysterious Name / inline complexity.** `[src/ui/Canvas.tsx:96](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/Canvas.tsx#L96)`
   `onLayout(layoutOf([...nodes.filter(n => !dragged.some(d => d.id === n.id)), ...dragged], bends))` hides "nodes with the dragged ones moved" inside a JSX prop. The old `{ ...positionsOf(nodes), ...positionsOf(dragged) }` read more plainly; a named helper would help.
7. **Glossary term (judgement).** Glossary "Layout" lists _Avoid_: arrangement. The change adds `const arrange` ([src/App.tsx:55](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/App.tsx#L55)) and "arranged"/"arranging" throughout. The Glossary's own Autosave entry uses "arranged", so the verb seems endorsed. Only the noun is avoided. Low risk; mentioned so Brad can confirm.

Checked, no issue: tests mirror src (test/ui/autosave.test.ts, test/ui/circuitFile.test.ts updated); Glossary term *Autosave*/`AutosaveEntry` used, "store" avoided; Testing.md row updated; UI never mutates sim objects (`withLayout`/`remember` return copies).

## Spec

# Spec review: 68-autosave-entry (00e2cad)

Spec: #68, #60, #55, plus Brad's 2026-12-12 decisions. Overall the branch does what was asked: `AutosaveEntry` with `version: 2`, one `Layout` per template (`[src/ui/autosave.ts:32-44](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/autosave.ts#L32-L44)`), version 1 converted (`[src/ui/autosave.ts:149-152](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/autosave.ts#L149-L152)`), `onReset()` no longer carries positions and bends (`src/App.tsx`, `src/ui/Canvas.tsx`), the imported circuit's file stays as imported and Reset goes back to `open.home` (`[src/ui/autosave.ts:102](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/autosave.ts#L102)`, `src/App.tsx` `reset`). The three extractors are now one (`layoutOf`, `[src/ui/Canvas.tsx:139](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/Canvas.tsx#L139)`; `validLayout`, `[src/ui/autosave.ts:186](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/autosave.ts#L186)`). The tests cover the #55 scenario (`[test/ui/autosave.test.ts:145](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/test/ui/autosave.test.ts#L145)`) and the version 1 read (`:59`). The docs (Sharing.md, Glossary.md) match the code. I found no references in `docs/BroncoSPUR/Code` to the old names.

## (a) Missing or partial

None.

## (b) Not asked for

**S1. A new `Positions` type that nothing uses.** `[src/ui/circuitFile.ts:10](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/circuitFile.ts#L10)` adds `export type Positions = Record<string, { x; y }>` ("what a drag changes"), but nothing in `src/` or `test/` imports it. #60 asked to "share that one type and helper across the three places". Those places now use `Layout`, so the type adds an export that nothing needs. Drop it.

## (c) Implemented, but looks wrong

**S2. The docstring says `imported.layout` is left out until the circuit is arranged, but it never is.** #55: "Reset goes back to the first, autosave writes the second." `[src/ui/autosave.ts:41](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/autosave.ts#L41)` says `layout` is "left out until it's arranged". `markOpen` calls `remember` for an imported circuit (`:114`), and `remember` always writes `layout: open.circuit.layout` (`:102`). So a freshly imported circuit is saved with its layout straight away. The behaviour is harmless because the layout equals home's, but the comment is false. Fix the comment, or leave the layout out when it equals `home.layout`.

**S3. Any entry whose version isn't 2 is read as version 1.** "Version 1 saves are still read and converted." `[src/ui/autosave.ts:150](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/autosave.ts#L150)` checks `data.version === 2 ? … : <v1 conversion>`. An entry with `version: 3` (a future format), or a corrupt version, goes through the version 1 path. There, `saved` is treated as a positions map, so `{nodes, wires}` becomes node ids "nodes" and "wires". `validLayout` then drops those ids, which leaves empty layouts: every template layout is silently lost, with no error. This is low risk today, but the code should check `version === undefined` (version 1 has no field) for version 1 and drop anything else. As it stands, the code doesn't match "version 1 is read".

Out-of-scope check: nothing touches #53. The version 1 "keep the template's own bends" special case is gone as intended: a version 1 template with no bends gets a layout with no `wires` (`:152`), and `withLayout` clears the bends.

## Bugs

# Bugs review: 68-autosave-entry

Runs in the browser only; the untrusted input is the `broncospur-circuit` localStorage text (and imported files). I traced decode (v1 and v2), open, arrange, Reset (template and imported), import and export, and the Canvas drag and bend callbacks. Tests pass (604/604). I found nothing at P0 to P2. The main paths hold up: v1 positions and bends merge into one Layout, Reset goes to `home`, the imported entry keeps the file as imported, and stale `open` closures can't lose data because Canvas always sends the whole layout.

## P3 · A saved template layout doesn't hold rotations, so a rotation changed in code still gets through · [src/ui/Canvas.tsx:139](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/Canvas.tsx#L139), [src/ui/circuitFile.ts:29](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/circuitFile.ts#L29)
Scenario: Given a template arranged and saved, when its code later changes a component's `rotation`, then (per the owner decision "one whole Layout kept until Reset") the saved arrangement should win. But the new code rotation is used with the old saved position.
Evidence: `layoutOf` builds `{ id, x, y }` with no `rotation`, and `withLayout` does `{ ...old, ...p, ... }`, so `old` (the code's node) supplies the rotation. This only matters once rotation can change, in code or later in the UI (movable chips).
Confidence: Confirmed (traced).

## P3 · A wire added in code next to a component added in code loses the code's bend points · [src/ui/circuitFile.ts:31-36](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/circuitFile.ts#L31-L36)
Scenario: Given a template with a saved layout, when code adds a component (with a position) and a wire that has bend points, then the new part should show up as code draws it. But the component keeps its code position (L31 `layout.nodes[id] ?? old`) while its wire's bends are dropped (L34 reads only `layout.wires?.[to]`). The new wire is routed without its bends.
Evidence: nodes fall back to `old` and wires don't. The doc comment states both rules, but together they can draw a new part half the code's way.
Confidence: Confirmed (traced). It may be intended.

## P3 · An entry from a newer version is read as version 1 and loses every template's bend points · [src/ui/autosave.ts:150-152](https://github.com/officialbohaus/BroncoSPUR/blob/00e2cad893abb27acb3a550c9ee67f2197eb0cf9/src/ui/autosave.ts#L150-L152)
Scenario: Given an entry with `version: 3`, written by a newer build and then read by this one (rollback, or an old cached tab), when it's decoded, then the layouts should be kept or ignored. But every layout becomes `{ nodes: {} }`. `openTemplate` sees a saved layout, keeps the code positions and drops all the template's code bends (`withLayout` with no `wires`). The next drag writes that back.
Evidence: `data.version === 2 ? validLayout(saved) : validLayout({ nodes: saved, ... })`: any version other than 2 counts as v1, and in a v2-shaped `saved` the keys are `nodes`/`wires`, which fail `isPoint`.
Confidence: Confirmed (traced). It is unlikely while there's only one deploy.
