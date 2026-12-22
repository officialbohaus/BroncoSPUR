---
title: "Preflight review: 8-circuit-problems (2026-12-22)"
---

- **Range:** `main` (269614e) → `83d1023` on `8-circuit-problems`. Fixes in `1e3bd7f`. Closes issue #8.
- **Diff:** code only, 9 files, +482 −172.
- **Cost** (price-weighted tokens): Standards 223k, Spec 195k, Bugs 220k, fixes 230k. Build 747k. See the usage log.

Spec's finding 3 and Bugs' first are the same one, counted once as B1. Nothing found was on a common path.

## Diagrams

Where a circuit is checked, before and after:

```mermaid
flowchart LR
  subgraph Before
    cf1["circuitFile.ts<br/>parseCircuit"] --> sim1["simulator.ts<br/>checks, orders and runs<br/>throws at the first mistake"]
    s1["Session"] --> sim1
    sim1 --> lib1["library.ts, params.ts"]
  end
  subgraph After
    cf2["circuitFile.ts<br/>parseCircuit"] --> sim2["simulator.ts<br/>runs"]
    s2["Session"] --> sim2
    sim2 -- analyze --> check["checkCircuit.ts<br/>checks and orders<br/>lists every problem"]
    cf2 -- CircuitError --> check
    check --> lib2["library.ts, params.ts"]
  end
```

The new types:

```mermaid
classDiagram
  class Problem {
    severity: error | warning
    code: ProblemCode
    message: string
    components: string[]
    wires: Wire[]
    port?: string
  }
  class CircuitError {
    problems: readonly Problem[]
  }
  class Analysis {
    problems: Problem[]
    defs, ports, driver, order
  }
  Error <|-- CircuitError
  CircuitError o-- Problem
  Analysis o-- Problem
```

Importing a file with mistakes:

```mermaid
sequenceDiagram
  participant App
  participant parseCircuit
  participant Simulator
  participant analyze
  App->>parseCircuit: the file's text
  parseCircuit->>Simulator: new Simulator(circuit)
  Simulator->>analyze: circuit
  analyze-->>Simulator: problems, defs, ports, driver, order
  Simulator--xparseCircuit: CircuitError with every problem
  parseCircuit--xApp: one message, an error to a line
```

## Decisions

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| S1 | Standards | Messages say "setting" where the glossary says "param" | Fix: say "param" in the messages | `1e3bd7f` |
| S2 | Standards | The `ports` row on the Simulator page is out of date | Fix | `1e3bd7f` |
| S3 | Standards | `checkCircuit` can throw for a faulty component file, and no page says so | Fix: say so in the code comment and the page | `1e3bd7f` |
| S4 | Standards | "Is it an error?" is written three times | Fix: add a helper, `errorsIn` | `1e3bd7f` |
| Sp1 | Spec | Two wires into one input aren't reported when one is faulty | Fix: count every wire that ends at that input | `1e3bd7f` |
| Sp2 | Spec | An empty component id is now an error | Disregard: keep refusing it | — |
| B1 | Bugs | A wire end with no "." can be skipped (also Spec 3) | Fix: it names no component | `1e3bd7f` |
| B2 | Bugs | Finding loops is cubic, and freezes the page on a huge circuit | Fix: a one-pass loop search | `1e3bd7f` |
| B3 | Bugs | Params that fail only in `initState` pass the check | Fix: include the starting state in the check | `1e3bd7f` |

## Standards

# Standards review: 8-circuit-problems

Four findings: three documented-standard breaches (S1 to S3, all small), one smell (S4).

## Documented standards

**S1. "Setting" is used for what the Glossary calls a param.** `[src/sim/checkCircuit.ts:139](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/checkCircuit.ts#L139)`, `:140`, `:148` (messages); `:96`, `:129` (comments)
- Standard: CONTRIBUTING.md, Writing the change: "Use the Glossary's names... Don't quietly invent a synonym." Glossary entry: **Param**.
- `has no setting called "${name}"`, `It takes no settings.`, `The settings of "${id}" don't work.`
- The same problems carry the codes `unknown-param` and `bad-params`, and the old message said "unknown param". The Glossary defines a param as "a setting of one component", and "setting" isn't on its Avoid list, so plain wording may be deliberate.
- Breach, softened by that. Fix: say "param", or record "setting" in the Glossary as the on-screen word.

**S2. The `ports` row in Code/Simulator.md is stale.** `[src/sim/checkCircuit.ts:54](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/checkCircuit.ts#L54)`; page at `[site/src/content/docs/Code/Simulator.md:12](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/site/src/content/docs/Code/Simulator.md#L12)`
- Standard: Code/Overview.mdx, Conventions: "Docs are updated in the same change as the code."
- The page gives `{ port, type }`; the change makes it `{ id, port, type }`.
- Hard, trivial.

**S3. `checkCircuit` can throw, and no page or signature comment says so.** `[src/sim/checkCircuit.ts:150-152](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/checkCircuit.ts#L150-L152)`; doc comment at `:43-49`
- Standard: the same docs rule, plus CONTRIBUTING.md, "Respect the seam" (the API Contract describes this interface).
- A component whose `combInputs` names a non-input makes `define` throw a plain `Error`. The inline comment explains why, but the API Contract says only that `checkCircuit` returns a list. Code/Simulator.md dropped its sentence on the `combInputs` check, and its Errors section (`:93-97`) lists other causes for plain errors.
- Hard for the page, minor: only a faulty component file triggers it. Fix: one `@throws` line and one sentence in Simulator.md.

## Smells (judgement calls)

**S4. Duplicated Code: "which problems are errors" is written three times.**
- `[src/sim/checkCircuit.ts:37](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/checkCircuit.ts#L37)`: `problems.filter(p => p.severity === 'error').map(...)`
- `[src/sim/simulator.ts:78](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/simulator.ts#L78)`: `problems.some(p => p.severity === 'error')`
- `[src/sim/tools/circuitFile.ts:56](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/tools/circuitFile.ts#L56)`: `e.problems.filter(p => p.severity === 'error')`
- Fix: an `errors` getter on `CircuitError`, or a small `errorsIn(problems)` helper beside `Problem`.

## Checked, no finding

Layers and imports, the structured-error decision (Simulation Semantics), the API Contract change log, tests mirroring `src/`, why-comments on small choices. The UML pages are stale, left out as instructed.

## Spec

# Spec review: 8-circuit-problems (#8)

Three findings, all minor. The five signed-off points and all eleven codes are present. The full test suite passes (574).

## (a) Missing or partial

**1. An input with two wires isn't reported as driven twice if one of the wires is also faulty.**
- Spec: "Checking a circuit gives a list of **all** its problems", and "driven-twice (points at both wires)".
- Where: `[src/sim/checkCircuit.ts:177-190](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/checkCircuit.ts#L177-L190)`. Wires with a missing port or wrong direction `continue` before being added to `intoInput`.
- Confirmed by running it: `k.out -> r.d` plus `k.nope -> r.d` gives only `missing-port`. Correcting `k.nope` to `k.out` then reveals `driven-twice`, a second round of errors.
- The sign-off's "only the cause is reported" exempts wires on unreadable components and unconnected inputs, not this case. If the omission is intended, it needs the owner's OK; otherwise count every wire whose destination is a real input and whose source component is readable.

## (b) Not asked for

**2. An empty component id is now an error.**
- Spec: the code list has `bad-id` but doesn't say what counts. Before, only an id containing "." or a duplicate was rejected, so an unwired component with an empty id was accepted.
- Where: `[src/sim/checkCircuit.ts:109](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/checkCircuit.ts#L109)`.
- Effect: Import and autosave (both use `parseCircuit`) now refuse such a file. It is sensible and is recorded in the API Contract, but the owner should know it is new behaviour.

## (c) Implemented, but looks wrong

**3. A malformed wire can be skipped because its text resembles an unreadable component's id.**
- Spec: "wires touching a component that could not be read are skipped".
- Where: `[src/sim/checkCircuit.ts:167](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/checkCircuit.ts#L167)`. With no "." in the reference, `lastIndexOf` returns -1, so `slice(0, -1)` drops the last character.
- Confirmed by running it: with component `k` of unknown type, the wire `kk -> r.d` is read as touching `k` and is not reported. It should be `missing-port`. Rare: it needs a reference with no ".", one character longer than an unreadable id.

## Considered, not findings

- The CSS change (`[src/index.css:332](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/index.css#L332)`) also applies to the Step/Reset error box (`[src/App.tsx:198](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/App.tsx#L198)`), but only a long or multi-line message there would look different.
- `checkCircuit` still throws when a component's own `combInputs` is wrong (`[src/sim/checkCircuit.ts:151](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/checkCircuit.ts#L151)`). That is a library bug, not a circuit problem, and no code was agreed for it.

## Bugs

# Bugs: issue 8, circuit problems

Three findings, all P3. The existing suite passes (574 tests).

### P3 · A wire with no "." in its endpoint can be silently left out of the list · [src/sim/checkCircuit.ts:167](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/checkCircuit.ts#L167), 174

**Scenario:** Given component `k` has an unknown type, and a wire is written `k1 -> r.d` (no port), when the file is imported, then both mistakes should be listed. But only the unknown type is; the bad wire shows up on the next import, after `k` is fixed.

**Evidence:** `const idOf = (ref: string) => ref.slice(0, ref.lastIndexOf('.'))`. With no ".", `lastIndexOf` is -1, so `slice(0, -1)` drops the last character: `"k1"` becomes `"k"`. That is in `unreadable`, so line 174 skips the wire. Renaming the unreadable component to `z` makes the `missing-port` error appear. It needs an endpoint that is an unreadable id plus one character.

**Confidence:** Confirmed (reproduced).

### P3 · Loop reporting is cubic, and freezes the tab on a large circuit · [src/sim/checkCircuit.ts:235](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/checkCircuit.ts#L235), 253-262

**Scenario:** Given a large imported circuit with a combinational loop, when it is imported, then it should be refused promptly. But the check blocks the browser's main thread.

**Evidence:** `new Map(stuck.map(id => [id, reachableFrom(id, edges)]))` runs a search from every stuck component, and `reachableFrom` rescans all `edges` for each component it visits. `stuck` also includes everything downstream of a loop, so one small loop near the input is enough.

Measured in Node, all components in one loop, two wires each:

| Components | Time |
|---|---|
| 200 | 0.06 s |
| 500 | 1.0 s |
| 1000 | 9.0 s |
| 2000 | 57 s |

The bundled templates are far too small to notice. The old code did one linear pass and did not search for loops.

**Confidence:** Confirmed for the timings; Plausible that anyone imports a circuit this large.

### P3 · `checkCircuit` passes a circuit whose settings can never start · [src/sim/checkCircuit.ts:143-149](https://github.com/officialbohaus/BroncoSPUR/blob/83d10239935a5c261b1be129c725a56921d1c565/src/sim/checkCircuit.ts#L143-L149)

**Scenario:** Given a SwitchBank with `params: { initial: null }`, when `checkCircuit` runs, then it should report `bad-params`. But it returns `[]`, and `Simulator.start()` then always throws `TypeError: Cannot read properties of null (reading 'out')`. If the file has other errors too, this one is missing from the import list.

**Evidence:** only `def = factory(params)` is inside the `try`. SwitchBank reads `initial[n]` later, in `initState`. By contrast `RegFile` with `init: null` is reported, because its factory reads `init` immediately.

Import still refuses the file, through `start()`, so nothing broken opens today. It matters to callers that trust `checkCircuit` alone (#140). It may belong with param validation in #139.

**Confidence:** Confirmed (reproduced).
