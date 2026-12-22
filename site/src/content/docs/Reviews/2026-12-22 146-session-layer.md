---
title: "Preflight review: 146-session-layer (2026-12-22)"
---

- **Range:** `main` (8b800f4) → `43bfa13` on `146-session-layer`. Fixes in `36ac88a`. Closes issue #146.
- **Diff:** code only, 39 files, +178 −91.
- **Cost** (price-weighted tokens): Standards 247k, Spec 173k, Bugs 169k, fixes 179k. Build 1,243k. See the usage log.

All three reviewers found the same gap in the import check. It is counted once, as B1: Standards' S2 and Spec's finding 1 are folded into it. Nothing found changes how the app behaves.

## Diagrams

Which part imports from which, before and after:

```mermaid
flowchart LR
  subgraph Before
    subgraph ui1["src/ui/"]
      s1["session/<br/>Session, changes, records<br/>and hooks, hover, modes"]
      r1["canvas, panels, program, tracing"]
      r1 --> s1
    end
    s1 --> sim1["src/sim/"]
    r1 --> sim1
  end
  subgraph After
    subgraph ui2["src/ui/"]
      w2["workbench/<br/>hooks, hover, modes"]
      r2["canvas, panels, program, tracing"]
      r2 --> w2
    end
    s2["src/session/<br/>Session, changes, records"]
    w2 --> s2
    r2 --> s2
    s2 --> sim2["src/sim/"]
    r2 --> sim2
  end
```

An instruction's effect: the Session gives the fact, and the UI words it:

```mermaid
sequenceDiagram
  participant CardStack
  participant Session
  participant cycleRecord
  participant formatEffect
  CardStack->>Session: view.records
  Session->>cycleRecord: the current cycle
  cycleRecord-->>Session: effect: register 8 gets 5
  Session-->>CardStack: the record
  CardStack->>formatEffect: effect
  formatEffect-->>CardStack: "$t0 ← 5"
```

## Decisions

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| B1 | Bugs, Standards, Spec | The import check misses `App.tsx` and `lucide-react` | Fix: add them, `main.tsx` and `libavoid-js` | `36ac88a` |
| S1 | Standards | A new test steps to the end of the program with no cap | Fix: throw past 100 cycles | `36ac88a` |
| S3 | Standards | The Session page and a comment leave out `dismissError` | Fix | `36ac88a` |
| S4 | Standards | CONTRIBUTING's Track definition has no place for `src/session/` | Fix: it goes under Sim | `36ac88a` |
| S5 | Standards | Two Session comments describe how the UI draws things | Fix: reword both | `36ac88a` |

## Standards

# Standards review: 146-session-layer

5 findings: 2 hard, 3 judgement calls. No baseline smells beyond S5.

## Hard violations

**S1. An uncapped loop in a new test.** `[test/session/layer.test.ts:19](https://github.com/officialbohaus/BroncoSPUR/blob/43bfa13f4a87971fea12e88b57ca045e79cb37af/test/session/layer.test.ts#L19)`
`while (session.canStep) session.step()`
Standard: `Code/Testing.md`, "Writing tests": "For anything that loops (stepping to the end of a program…), add a cap that throws, so a bug fails the test instead of hanging it."
If the end-of-program check broke, this would hang the run. The same loop in `[test/session/history.test.ts:177](https://github.com/officialbohaus/BroncoSPUR/blob/43bfa13f4a87971fea12e88b57ca045e79cb37af/test/session/history.test.ts#L177)` throws at `CYCLE_CAP`.

**S2. The layer lint lets the Session and simulator import `src/App.tsx`.** `[eslint.config.js:11](https://github.com/officialbohaus/BroncoSPUR/blob/43bfa13f4a87971fea12e88b57ca045e79cb37af/eslint.config.js#L11)`
`regex: '(^|/)ui/|^react(-dom)?(/|$)|^@xyflow/'`
Standard: `[Decisions/Layers.md:15](https://github.com/officialbohaus/BroncoSPUR/blob/43bfa13f4a87971fea12e88b57ca045e79cb37af/site/src/content/docs/Decisions/Layers.md#L15)` puts `src/App.tsx` in the UI layer, and says ESLint fails on an import from a lower layer; `[CONTRIBUTING.md:148](https://github.com/officialbohaus/BroncoSPUR/blob/43bfa13f4a87971fea12e88b57ca045e79cb37af/CONTRIBUTING.md#L148)` says `npm run lint` checks it.
Checked: linting `import '#src/App.tsx'` as `src/session/x.ts` passes; `#src/ui/x.ts` fails as intended. No current file does this, so it's a gap in the guard, not a live breach. Fix: add `App.tsx` to the pattern and a `test.each` row.

## Judgement calls

**S3. `Code/Session.md` leaves out `dismissError`.** `[site/src/content/docs/Code/Session.md:36](https://github.com/officialbohaus/BroncoSPUR/blob/43bfa13f4a87971fea12e88b57ca045e79cb37af/site/src/content/docs/Code/Session.md#L36)`; code at `[src/session/session.ts:140](https://github.com/officialbohaus/BroncoSPUR/blob/43bfa13f4a87971fea12e88b57ca045e79cb37af/src/session/session.ts#L140)`
The page says "Back, load and a Reset that works clear it [the error]", but `dismissError()` clears it too, and the page never mentions that action. Standard: `CONTRIBUTING.md`, "Update the docs the change makes untrue". The behaviour is older than this change; the page is new in it. The comment on `CycleView.error` has the same gap.

**S4. The Track definition has no place for `src/session/`.** `[CONTRIBUTING.md:73](https://github.com/officialbohaus/BroncoSPUR/blob/43bfa13f4a87971fea12e88b57ca045e79cb37af/CONTRIBUTING.md#L73)`
"**Sim** is the simulator and components (`src/sim/`). **UI** is the React app (`src/ui/`)." Session code was under UI by path; now it's under neither, so a contributor can't tell which Track a Session issue gets. Same standard as S3. Which Track it belongs to is the maintainer's choice.

**S5. Session comments still describe how the UI draws things.** `[src/session/session.ts:20-22](https://github.com/officialbohaus/BroncoSPUR/blob/43bfa13f4a87971fea12e88b57ca045e79cb37af/src/session/session.ts#L20-L22)`, `:26`
"As part of a React key it replays the "updated" flash, and it lets ComponentNode tell a new cycle from a re-render"; "drawn in lime".
`Decisions/Layers.md` gives "how is it shown" to the UI. The rule covers imports, not comments, so this isn't a breach, but these will go stale when the UI changes. The diff already reworded the neighbouring `CycleView` comment for this reason. `Code/UI Architecture.md` already records the UI's uses of `version` and `changed`.

## Spec

# Spec review: #146 Session layer (8b800f4...43bfa13)

**1 finding (minor).**

## (a) Missing or partial

1. **The import check doesn't cover `src/App.tsx`, which the new note counts as UI.** `[eslint.config.js:11](https://github.com/officialbohaus/BroncoSPUR/blob/43bfa13f4a87971fea12e88b57ca045e79cb37af/eslint.config.js#L11)` (`noUi.regex`)
   - Spec: "A lint rule fails when `src/sim/` imports from the Session or the UI, or `src/session/` imports from the UI or React."
   - `Decisions/Layers.md` puts "`src/ui/`, `src/App.tsx`" in the UI row, but the pattern only matches paths containing `ui/`. Linting `import x from '#src/App.tsx'` as `src/session/zz.ts` and `test/session/zz.ts` gave no import error. `noUi` is shared, so the simulator and templates have the same gap.
   - Nothing imports it today, so this is a hole in the guard, not a broken layer. Direction: add `App.tsx` (and `main.tsx`) to the pattern, with a row in `test/session/layer.test.ts`.

## (b) Not asked for

None. The edits to other docs pages follow from the moved paths and the new layer.

## (c) Looks implemented but wrong

None.

## Checked

- **Move:** `changes.ts`, `perCycle.ts`, `program.ts` and `mode.ts` are 100% renames. `session.ts` changes only in comments. `cycleRecord.ts` loses `formatEffect` and exports `Effect`.
- **"The app is unchanged":** `formatEffect` is the same code in `src/ui/program/effectText.ts`; every other source edit outside the moved files is an import path. No behaviour change found in the diff. I did not run the app in a browser.
- **Scenarios 1 and 2:** both have tests of the same name in `test/session/layer.test.ts`. No file in the Session, simulator or templates, or their tests, imports from a later layer.
- **Lint scope (decision 2):** probed with bad imports in `src/` and `test/` for session, sim and templates; all fail and name the import. `import()` calls and `import('…')` types aren't caught; `Layers.md` states the `import()` limit, so it isn't counted as a finding.
- **Other decisions:** `src/ui/workbench/` replaces `src/ui/session/`; the Demo record test compares effect data; `Code/Session.md`, `Decisions/Layers.md` and `Decisions/Circuit Document.md` ("Not built yet") exist and say what was asked; the CONTRIBUTING rule sits directly after "Respect the seam".
- ESLint and `tsc` are clean; 547 tests pass.

## Bugs

# Bugs: 146-session-layer (8b800f4...43bfa13)

One finding, P3. No runtime bugs found.

## P3 · The layer check lets some UI and React imports through · [eslint.config.js:11](https://github.com/officialbohaus/BroncoSPUR/blob/43bfa13f4a87971fea12e88b57ca045e79cb37af/eslint.config.js#L11)

**Scenario:** Given a file in `src/session/` (or `src/sim/`, `src/templates/`), When it imports `#src/App.tsx` or `lucide-react`, or names a UI type with `import('#src/ui/a.ts').A`, Then lint should fail and name the import, But it passes with no message.

**Evidence:**

```js
regex: '(^|/)ui/|^react(-dom)?(/|$)|^@xyflow/',
```

- `src/App.tsx` isn't under `ui/`, though `Decisions/Layers.md` lists it as part of the UI layer. `App.tsx` pulls in the whole UI.
- `lucide-react` is a React icon package in `package.json`. The pattern only matches names that start with `react`.
- ESLint's core `no-restricted-imports` looks only at `import` and `export … from` declarations, so type queries written `import('…').A` are skipped. `Layers.md` already accepts this gap for `import()` calls, so that part is a known limit, not a new bug. The first two aren't mentioned there.

No file does any of this today, so nothing is broken yet: the effect is a guard that would miss a future mistake.

**Confidence:** Confirmed. I ran the repo's ESLint config over one-line samples at `src/session/x.ts`: all three gave no messages, while `import type`, `export * from`, `#root/src/ui/…` and `../../../session/…` (from a sim file) were caught.

## What I checked

- **The move:** `changes.ts`, `perCycle.ts`, `program.ts` and `mode.ts` are identical to before. `session.ts` changes only comments and imports; `SessionContext.ts` and `SessionProvider.tsx` only an import. `cycleRecord.ts` loses `formatEffect` and its helpers, and exports `Effect`.
- **`formatEffect`:** the body in `effectText.ts` is the same as the old one. Its load, taken and not-taken wordings, which the Demo test used to cover, have tests in `effectText.test.ts`.
- **Callers:** no import of `ui/session` remains; the only mentions are in past review records.
- **Runs:** lint is clean, all 547 tests pass, and `npm run build` succeeds.
- **Not run:** the docs site build, and the app in a browser.
