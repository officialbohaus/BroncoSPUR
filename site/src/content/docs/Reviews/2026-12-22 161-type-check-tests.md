---
title: "Preflight review: 161-type-check-tests (2026-12-22)"
---

- **Range:** `5e5e804` → `555b7b7` on `161-type-check-tests` (issue #161). Fixes in `6a017da`.
- **Diff:** code only, 14 files, +71 −39.
- **Cost** (price-weighted tokens): Standards 183k, Spec 138k, Bugs 202k, fixes 78k. Build 703k. See the usage log.

Two findings, both minor. Nothing in the repo triggers B1 today.

## Diagrams

What `npm run build` type-checks, before and after:

```mermaid
flowchart LR
  subgraph Before
    b1["tsc -b"] --> app1["tsconfig.app.json<br/>src/"]
    b1 --> node1["tsconfig.node.json<br/>vite.config.ts, scripts/"]
    t1["test/<br/>never checked"]
  end
  subgraph After
    b2["tsc -b"] --> app2["tsconfig.app.json<br/>src/"]
    b2 --> node2["tsconfig.node.json<br/>vite.config.ts, scripts/"]
    b2 --> test2["tsconfig.test.json<br/>test/, and what it imports"]
    test2 -. extends .-> app2
  end
```

How a test gets the current cycle:

```mermaid
flowchart LR
  test["a test whose circuit runs"] --> cc["currentCycle(view)"]
  cc -- "view.cycle is a Cycle" --> cycle["Cycle"]
  cc -- "view.cycle is null" --> err["throws, listing view.problems"]
```

## Decisions

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| S1 | Standards | A comparison in the Start here test doesn't say why it avoids the literal | Fix: add the comment | `6a017da` |
| B1 | Bugs (P3) | Browser timer code in `src/` can fail the tests' type check once a test imports it | Fix: explain it in Testing.md | `6a017da` |

## Standards

# Standards: 1 finding (0 hard, 1 judgement call)

Reviewed `origin/main...HEAD` (555b7b7, #161), code only.

## (a) Documented standards

### 1. The changed comparison doesn't say why it avoids the literal · [test/docs/startHere.test.ts:107](https://github.com/officialbohaus/BroncoSPUR/blob/555b7b78d07c82c3d84ef3aa5990288500ec9d28/test/docs/startHere.test.ts#L107) · judgement call, minor

- **Standard:** CONTRIBUTING.md, "Writing the change": "Explain small choices. When you make a non-obvious implementation choice, put a one-line comment directly above it saying why."
- **Hunk:** `c.type !== 'Increment'` became `c.type !== component.type`.
- **Why it matters:** `component` comes from `literal()`, which returns `any` (line 38), so this comparison is no longer type-checked. Line 105 has just asserted that `component.type` is `'Increment'`, so the behaviour is the same and the literal looks like the more natural spelling. The comment above explains the filter, not this choice.
- **Fix:** add a short reason to the comment on line 106, for example that `Increment` isn't one of the stub's types until a reader adds it.

No hard violations. Checked:

- **Layers** (Layers.md, eslint.config.js): `test/session/currentCycle.ts` imports only from the simulator and the Session. The UI test importing it is in the allowed direction.
- **Imports:** the `#root/test/...` alias in `mode.test.ts` matches `startHere.test.ts` and `docTags.test.ts`.
- **Glossary:** "current cycle" and "can't run" are the words Session.md uses.
- **Docs:** Testing.md, Overview.mdx, CONTRIBUTING.md and README.md describe the new check. Session.md, Docs Editor.md and Tech Stack.md aren't contradicted. UML/Coverage.md has no entry that this change makes stale.
- **`npx tsc -b`** passes with the test project included.

## (b) Baseline smells

None. `currentCycle` gathers the null check in one place, and `inserted` ([test/tools/docs-editor/insert.test.ts:11](https://github.com/officialbohaus/BroncoSPUR/blob/555b7b78d07c82c3d84ef3aa5990288500ec9d28/test/tools/docs-editor/insert.test.ts#L11)) narrows a different result in the only file that needs it.

## Spec

# Spec review: #161

**No findings.**

## (a) Missing or partial: none

- "Add a `tsconfig.test.json`, listed in `tsconfig.json`": `[tsconfig.test.json:1](https://github.com/officialbohaus/BroncoSPUR/blob/555b7b78d07c82c3d84ef3aa5990288500ec9d28/tsconfig.test.json#L1)`, `[tsconfig.json:6](https://github.com/officialbohaus/BroncoSPUR/blob/555b7b78d07c82c3d84ef3aa5990288500ec9d28/tsconfig.json#L6)`. `npm run build` starts with `tsc -b`, and CI runs it on pull requests.
- "Fix the 76 type errors … without casting them away": `tsc -b` is clean, and the diff adds no `as`, `!`, `any` or `@ts-` comment.
- "Describe the check in `Code/Testing.md`": the section "Type-checking the tests" is there and matches the config.
- "a deliberately wrong type in a test fails `npm run build`": confirmed in a throwaway copy. A wrong annotation in `history.test.ts` failed `npm run build`. An import of a type that `session.ts` doesn't export (the #142 case) failed `tsc -b`, its first step.

## (b) Scope creep: none

The one-line updates in `README.md`, `CONTRIBUTING.md` and `Code/Overview.mdx` weren't named in the issue, but they only keep the description of `npm run build` true.

## (c) Implemented wrongly: none

"…or changing what a test checks": each changed assertion was compared with the old one.

- **`currentCycle(view)` for `view.cycle`** (`activity`, `edits`, `history`, `layer`, `session`, `mode` tests): returns the same object, so `toBe` identity checks are unchanged. It only adds a throw when the cycle is null.
- **`[test/docs/startHere.test.ts:107](https://github.com/officialbohaus/BroncoSPUR/blob/555b7b78d07c82c3d84ef3aa5990288500ec9d28/test/docs/startHere.test.ts#L107)`**, `c.type !== component.type` for `!== 'Increment'`: the assertion two lines above already requires `component.type` to be `'Increment'`, so it is the same check. It passes the type check because `literal()` already returned `any`.
- **`[test/ui/canvas/toFlow.test.ts:16](https://github.com/officialbohaus/BroncoSPUR/blob/555b7b78d07c82c3d84ef3aa5990288500ec9d28/test/ui/canvas/toFlow.test.ts#L16)`**, `toMatchObject({ data: { visual: { title: 'Register' } } })`: still requires that exact title.
- **`[test/tools/docs-editor/insert.test.ts:11](https://github.com/officialbohaus/BroncoSPUR/blob/555b7b78d07c82c3d84ef3aa5990288500ec9d28/test/tools/docs-editor/insert.test.ts#L11)`**, `inserted()`: returns `smartInsert`'s result unchanged and throws on a refusal, which the old assertions would also have failed on.

The 9 changed test files pass (106 tests). The full suite and the Vite bundling step were not run to completion in this review.

## Bugs

# Bugs review: #161, type-check the tests

One finding, P3. It is latent: nothing in the repo triggers it today.

## P3 · Valid browser code in `src/` can fail the build once a test reaches it · [tsconfig.test.json:5](https://github.com/officialbohaus/BroncoSPUR/blob/555b7b78d07c82c3d84ef3aa5990288500ec9d28/tsconfig.test.json#L5)

**Scenario:** Given app code that stores a timer id as a number (`const timer: number = setTimeout(…)`), which is correct in a browser and passes `tsconfig.app.json`. When a test imports that file, directly or through another module. Then `npm run build` should still pass. But it fails with an error in `src/`, although the app's own check accepts the line.

**Evidence:** `"types": ["vite/client", "node"]` applies to every file the test project pulls in, so imported `src/` files are checked a second time with Node's globals, where `setTimeout` returns `Timeout`.

Reproduced in a copy of the repo:

- `src/zz.ts` with that line and no test importing it: `tsc -b` exits 0.
- After adding a test that imports it: `src/zz.ts(1,14): error TS2322: Type 'Timeout' is not assignable to type 'number'.`

The only timer in `src/` today (`[src/ui/canvas/Canvas.tsx:213](https://github.com/officialbohaus/BroncoSPUR/blob/555b7b78d07c82c3d84ef3aa5990288500ec9d28/src/ui/canvas/Canvas.tsx#L213)`) discards its id, so it is unaffected. `window.setTimeout`, or `ReturnType<typeof setTimeout>` as the type, should avoid the error (not run).

**Confidence:** Confirmed.

## Checked, no bug found

All run in copies of HEAD outside the repo:

- **Clean build:** passes with no build cache and no `site/node_modules`, as in CI's build job. All 693 tests and lint pass.
- **Wrong type in a test:** fails `npm run build`.
- **Stale cache:** after a green `tsc -b`, renaming an export in a docs editor `.mjs`, renaming a type in `src/`, or deleting a `src/` file is caught on the next run, and restoring it goes green.
- **Node in app code:** `process` in `src/` is still rejected.
- **`site` packages:** no `.mjs` file the tests load imports a package installed only in `site/`, so installing them (as the Pages deploy does) should not change the result. Traced, not run.
- **Start here exercise:** the scaffold and the page's answers type-check.
- **Changed tests:** `currentCycle` returns the same object, so the identity checks still hold; `inserted` throws only on a refused insert; the `startHere` and `toFlow` assertions check the same things as before.

Not from this change: with step 6 of Start here applied, `[test/session/changes.test.ts:19](https://github.com/officialbohaus/BroncoSPUR/blob/555b7b78d07c82c3d84ef3aa5990288500ec9d28/test/session/changes.test.ts#L19)` fails, because its expected list for the stub has no `inc.out`. That test isn't in this diff.
