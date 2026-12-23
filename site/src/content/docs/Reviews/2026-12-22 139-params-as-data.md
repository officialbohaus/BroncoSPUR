---
title: "Preflight review: 139-params-as-data (2026-12-22)"
---

- **Range:** `15bf200` → `2b74a24` on `139-params-as-data`: the second of two pull requests for issue #139. Fixes in `87bdc49`.
- **Diff:** code only, 49 files, +902 −806.
- **Cost** (price-weighted tokens): Standards 358k, Spec 283k, Bugs 314k, fixes 440k. Build 1321k. See the usage log.

Spec's finding 2 and Bugs' 1 are the same, counted once as B1. Spec's finding 3 and Bugs' 2 are the same, counted once as B2. Both behave the same on `main`.

## Diagrams

Where the facts about a component are written, before and after:

```mermaid
flowchart LR
  subgraph Before
    c1["doc comment<br/>summary, params, ports"] --> g1["generator parses the text"]
    s1["factory signature<br/>defaults"] --> g1
    s1 --> p1["params.ts<br/>finds param names"]
    g1 --> r1["reference, hover text"]
    p1 --> k1["checkCircuit"]
  end
  subgraph After
    c2["component({ summary, params, build })"] --> g2["generator runs the file"]
    c2 --> l2["library: describeType"]
    c2 --> k2["checkCircuit<br/>names and limits"]
    g2 --> r2["reference, hover text"]
    l2 --> u2["the app: #31, #33"]
  end
```

What a component type is now:

```mermaid
classDiagram
  class ComponentFactory {
    summary: string
    params: ParamSpecs
    call(params?) ComponentDef
  }
  class NumberParam {
    about, default
    min?, max?, step?
  }
  class MapParam {
    about, default
    keys?: Limits
    values?: Limits
  }
  class TableParam {
    about, default
  }
  ComponentFactory --> NumberParam
  ComponentFactory --> MapParam
  ComponentFactory --> TableParam
  ComponentFactory ..> ComponentDef : build, after the checks
```

## Decisions

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| B1 | Bugs, Spec | A Register's starting value keeps bits that don't fit its width | Fix: drop the extra bits | `87bdc49` |
| B2 | Bugs, Spec | RegFile accepts an entry like "0x8", then ignores it | Fix: refuse it, with a message | `87bdc49` |
| B3 | Bugs | `new:component` stops halfway when another component file is broken | Fix: check the files first | `87bdc49` |
| B4 | Bugs | The dev server can write old text after a shared file is edited | Fix: fresh run on each save | `87bdc49` |
| Sp1 | Spec | The canvas still repeats some defaults | File an issue | [#159](https://github.com/officialbohaus/BroncoSPUR/issues/159) |
| S1 | Standards | The API Contract still shows the old `Port` | Fix the page | `87bdc49` |
| S2 | Standards | Component Registration describes the old way outside its note | Fix the page | `87bdc49` |
| S3 | Standards | Two descriptions repeat what's shown beside them | Fix both | `87bdc49` |
| S4 | Standards | The test skips defaults that are worked out | Fix: check them too | `87bdc49` |
| S5 | Standards | `summary` in the comment reader isn't a summary | Fix: rename it | `87bdc49` |
| S6 | Standards | Two functions branch on the kind of param | Disregard | — |
| S7 | Standards | Two tests repeat the temp-folder setup | Fix: share a helper | `87bdc49` |
| S8 | Standards | "Limits" isn't in the Glossary | Fix: add the entry | `87bdc49` |

## Standards

# Standards: 139-params-as-data (2b74a24)

8 findings: 3 hard, 5 judgement calls. No layer, naming-rule or change-log breach found. Tests and lint weren't run.

## Hard violations

1. **The API Contract still gives the old `Port`.** `site/src/content/docs/API Contract.md:18` says `type Port = { name: string; width: number }`; `[src/sim/types.ts:8](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/sim/types.ts#L8)` now has `about?: string`. The page's own `describe` row and change log mention `about`, so it contradicts itself. Line 137 also uses `ParamSpec`, which has no type block.
   Standard: CONTRIBUTING.md, "Update the docs the change makes untrue".

2. **Component Registration describes the old behaviour outside its "Changed" note.** The note covers only its own section. Still stale: `site/src/content/docs/Decisions/Component Registration.md:72` (hover text comes from the factory's doc comment), `:74` (gates typed specially "until its `@param` tags exist") and `:80` ("inferred ones marked"). `[Code/Overview.mdx:186](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/site/src/content/docs/Code/Overview.mdx#L186)` sends readers here for what's required, and the table they find still requires `@param` and `@port`.
   Standard: same rule; also Overview.mdx, a decision is updated in the same change.

3. **Two param descriptions repeat what is shown beside them.**
   - `[src/sim/components/State/DataMem.ts:18](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/sim/components/State/DataMem.ts#L18)`: "Addresses must be word-aligned", beside `step: 4`.
   - `[src/sim/components/Control/Control.ts:35](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/sim/components/Control/Control.ts#L35)`: "The default is the MIPS table…", beside `defaultText: 'MIPS_CONTROL'`.

   Standard: Adding a Component.md, step 3: "Its default and limits are shown beside it, so don't repeat them." Minor; each adds a little (the reason, the file path).

## Judgement calls

4. **Guard test skips computed defaults, without saying so.** `[test/scripts/components/docTags.test.ts:26](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/test/scripts/components/docTags.test.ts#L26)`: `typeof p.default === 'function' ? undefined : p.default`. Adding a Component.md says this test fails when "a default is outside its own limits"; for `Slice.hi` or a gate's `widthA` it can't. Check them, or add the why-comment and correct the page.

5. **Mysterious Name.** `[scripts/components/docs.ts:60](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/scripts/components/docs.ts#L60)`: `const { summary, tags } = parseComment(block)`, then `doc.strayText = summary`. A summary is now data elsewhere; this is text before the first tag.

6. **Repeated Switches.** `[src/sim/component.ts:85](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/sim/component.ts#L85)` and `:98` both cascade on `spec.kind` (`allowedText`, `paramProblem`), and `ValueOf` (`:38`) branches on it too. A new kind means editing each. Tolerable at three kinds in one file.

7. **Duplicated Code.** `[test/scripts/components/docTags.test.ts:73-75](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/test/scripts/components/docTags.test.ts#L73-L75)` repeats the temp-folder setup in `[test/docs/startHere.test.ts:47-58](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/test/docs/startHere.test.ts#L47-L58)` (`node_modules/.cache/…`, `mkdirSync`, `mkdtempSync`). A small shared test helper would do.

8. **"Limits" isn't in the Glossary.** It's now a type (`[src/sim/component.ts:11](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/sim/component.ts#L11)`), an error rule and a word in the docs. CONTRIBUTING.md: if the code needs a word the Glossary lacks, "say so in the PR". Add an entry at `[site/src/content/docs/Glossary.md:33](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/site/src/content/docs/Glossary.md#L33)`, or mention it in the PR.

## Spec

# Spec review: #139, second PR

3 findings: none high, 1 medium, 2 low. All 686 tests and the type check pass.

## (a) Missing or partial

**1. Low: the UI still writes some defaults itself.**
Spec (issue): "Where the facts are written, so that they're written only once, is part of the code approach."
- `[src/ui/canvas/bodies/shapeBodies.tsx:31](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/ui/canvas/bodies/shapeBodies.tsx#L31)` repeats Slice's defaults (32, `width - 1`, 0).
- `[src/ui/canvas/registry.ts:55](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/ui/canvas/registry.ts#L55)`, `:58` and `:63` repeat Constant's, SwitchBank's and Slice's.

These predate the branch and the sign-off doesn't name them. But a default changed in a component file would now update the sim, reference and hover text, and leave the drawing wrong.

## (b) Not asked for

None.

## (c) Implemented, but looks wrong

**2. Medium: Register's `initial` keeps its extra bits.**
Spec: "values (Constant, Register initial, …) any whole number, extra bits dropped".
- `[src/sim/components/State/Register.ts:24](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/sim/components/State/Register.ts#L24)` returns `initial` as given. Constant, RegFile, DataMem and SwitchBank all call `trunc`.
- Run with `{ width: 8, initial: 300 }`: the `q` output is 44, because the simulator truncates outputs, but the stored state is 300.
- `[src/ui/panels/StatePanel.tsx:108](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/ui/panels/StatePanel.tsx#L108)` reads that state, so the Registers panel shows `0x12C` for an 8-bit register whose wire carries 44, until the first clock edge.
- Fix: `initState: () => trunc(initial, width)`, with a test on the state.

**3. Low: a RegFile `init` key such as `"0x8"` passes the check, then is ignored.**
Spec: "RegFile init registers 0-31", and "Outside the limits = a problem listed by checkCircuit".
- `[src/sim/component.ts:103](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/sim/component.ts#L103)` checks `Number(key)`, so `"0x8"` counts as 8. `[src/sim/components/State/RegFile.ts:34](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/sim/components/State/RegFile.ts#L34)` looks up `init[8]`, which misses it.
- Run with `{ init: { "0x8": 5 } }`: no problem listed, and every register is 0. DataMem converts its keys, so there `"0x8"` works.
- Fix: convert keys in RegFile as DataMem does, or refuse keys not in plain decimal.

## Checked and fine

- **Sign-off 1–3:** all 21 types use `component({ summary, params, build })`, the six two-input gates through `gate2`.
- **Sign-off 4:** the other limits match, including Slice's cross-check, DataMem's multiples of 4 and `widthA: 0` refused.
- **Sign-off 5:** `describeType` works; `src/sim/params.ts` is gone; Start Here, Adding a Component, the scaffold and the dated decision note are updated.
- **First PR:** `RULES` and `CONTROL_SOURCES` are gone, field traces are in `src/session/`, and all four scenarios have tests of the same name.

## Bugs

# Bugs: 139-params-as-data

4 findings: 0 P0, 0 P1, 2 P2, 2 P3. All 686 tests and `tsc -b` pass. Findings 1 and 2 behave the same on `main`, but this PR's new limits promise otherwise.

## 1. P2 · A Register's `initial` keeps its extra bits, so the panel shows a wrong value · `[src/sim/components/State/Register.ts:22](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/sim/components/State/Register.ts#L22)`

**Scenario:** Given a Register with `{ width: 4, initial: 20 }` or `{ initial: -4 }`, When the circuit starts, Then its state should be 4, or `0xFFFF_FFFC` (sign-off: "extra bits dropped"). But it is 20, or -4, while `q` is right.

**Evidence:** `initState: () => initial` has no `trunc`; RegFile, DataMem, SwitchBank and Constant all truncate. `[src/ui/panels/StatePanel.tsx:108](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/ui/panels/StatePanel.tsx#L108)` shows the state (`cycle.inspect<number>(reg)`), not `q`. Running the panel's formatters: 20 at 4 bits gives `0x14`; -4 gives `0x0000_00-4`.

**Confidence:** Confirmed (state and formatters run; panel traced, not rendered). Predates this PR.

## 2. P2 · RegFile accepts keys like `"0x8"`, then ignores the value · `[src/sim/component.ts:102](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/sim/component.ts#L102)`, `[src/sim/components/State/RegFile.ts:34](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/src/sim/components/State/RegFile.ts#L34)`

**Scenario:** Given a circuit file with RegFile `init: { "0x8": 5 }`, When it is opened, Then `$t0` should start at 5, or a problem be listed. But no problem is listed and `$t0` starts at 0. `"08"` and `" "` do the same.

**Evidence:** The check converts the key, `allows(spec.keys, Number(key))`, but the build looks it up by canonical number, `init[r] ?? 0`. DataMem converts with `Number(a)`, so `"0x8"` works there, which makes the RegFile case an easy mistake. Only quoted JSON keys are affected.

**Confidence:** Confirmed (reproduced). `main` accepted the same keys.

## 3. P3 · `npm run new:component` crashes halfway if any other component file doesn't load · `[scripts/new-component.ts:82](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/scripts/new-component.ts#L82)`

**Scenario:** Given a half-typed `Logic/Half.ts`, When `npm run new:component Foo Logic` runs, Then Foo should be created and registered, as on `main`. But it prints a stack trace, leaves `Foo.ts` on disk and unregistered, and a retry says "Foo already exists".

**Evidence:** `writeFileSync(file, template(type))` runs before `writeFileSync(INDEX_FILE, await generateIndex())`. `generateIndex` now imports every component, where it used to only parse them, and nothing catches the error.

**Confidence:** Confirmed (reproduced in a copy; `main` succeeds with an equivalent broken file).

## 4. P3 · The dev server can overwrite the index with old text after a shared file is edited · `[scripts/components/load.ts:27](https://github.com/officialbohaus/BroncoSPUR/blob/2b74a2451a454719bf90901b702d1e49febc962b/scripts/components/load.ts#L27)`

**Scenario:** Given a running dev server, When `src/sim/shared/gates.ts` is edited (it now holds every gate's summary and params), `gen:components` is run, and then any component file is saved, Then the index should keep the new text. But the dev server writes the old gate text back, and the "up to date" test fails until a regeneration or restart.

**Evidence:** `?edited=${statSync(file.abs).mtimeMs}` refreshes only the component file. Its `#src/sim/shared/gates.ts` import stays in Node's module cache. The watcher also ignores files outside `components/`, so editing `gates.ts` alone regenerates nothing.

**Confidence:** Confirmed for the stale output (`generateIndex(…, true)` run in one process, in a copy); the watcher path is traced, not run.

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant V as Dev server
    participant N as Node module cache
    participant I as index.ts
    V->>N: import And.ts, gates.ts (old)
    Dev->>Dev: edit gates.ts
    Dev->>I: gen:components writes new text
    Dev->>V: save And.ts
    V->>N: import And.ts?edited=…
    N-->>V: new And.ts, OLD gates.ts
    V->>I: ❌ writes old text back
```
