---
title: "Preflight review: 138-per-cycle-answers (2026-12-22)"
---

- **Range:** `main` (428b690) → `0b832fc` on `138-per-cycle-answers`. Fixes in `2065637`. Second and last PR for issue #138; also closes #129 and #130.
- **Diff:** code only, 14 files, +179 −120.
- **Cost** (price-weighted tokens): Standards 240k, Spec 219k, Bugs 225k, fixes 264k. Build 951k. See the usage log.

The Standards report calls its findings St1 and St2; here they are S1 and S2. Bugs found nothing.

## Diagrams

Where the answers about a cycle are kept, before and after:

```mermaid
flowchart LR
  subgraph Before
    w1["Wires and nodes"] --> a1["activity, traceFields<br/>one slot each: the last cycle asked about"]
    a1 --> d1["own lookup of each input's driver"]
    d1 --> c1["Cycle"]
  end
  subgraph After
    w2["Wires and nodes"] --> p2["activity, traceFields<br/>through perCycle: one answer per cycle"]
    p2 -->|"cycle.inputs(id)"| c2["Cycle"]
    c2 --> r2["readInputs"]
    s2["Simulator"] --> r2
  end
```

Going Back finds the answer already worked out:

```mermaid
sequenceDiagram
  participant Wire
  participant activity
  participant Cycle
  Wire->>activity: activity(cycle 1)
  activity->>Cycle: inputs(id), for each component in use
  activity-->>Wire: answer, kept with cycle 1
  Note over Wire: Step, then Back
  Wire->>activity: activity(cycle 1)
  activity-->>Wire: the same answer, nothing worked out again
```

## Decisions

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| S1 | Standards | The `effect` comment leaves out a `beq` that can't branch | Fix | `2065637` |
| S2 | Standards | `depsOf` and `typeOf` mean something else in nearby files | Fix: renamed to `inputsBehind` and `componentType` | `2065637` |
| Sp1 | Spec | The Inspector's input rows and the input chips still read a value through its driver | Fix: read it with `cycle.input` | `2065637` |
| Sp2 | Spec | No test that Reset, load and set update used wires and field traces | Fix: add the test | `2065637` |

## Standards

# Standards review: 138-per-cycle-answers

No hard violation of a documented standard in the code. Two judgement calls, both minor.

## (a) Documented standards

**St1. The `effect` field's comment no longer covers every `null` (judgement call, minor).**
- Where: `[src/ui/session/cycleRecord.ts:28](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/src/ui/session/cycleRecord.ts#L28)`, made untrue by `[src/ui/session/cycleRecord.ts:72](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/src/ui/session/cycleRecord.ts#L72)`.
- Standard: `CONTRIBUTING.md`, "Update the docs the change makes untrue". It names docs pages; applying it to an in-code comment is my reading.
- The field says: "What the next Step does, or null when it writes nothing and isn't a branch." A `beq` whose instruction address doesn't come from a Register is a branch instruction and now also gives `null`. `effectOf`'s own comment (line 50), UI Architecture and Decisions/UI were updated; this one was missed.
- Direction: add "or is a `beq` that can't branch (see `effectOf`)".

## (b) Baseline smells

**St2. Mysterious Name: two helper names that already mean something else nearby (judgement call, minor).**
- Where: `[src/ui/tracing/activeWires.ts:49](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/src/ui/tracing/activeWires.ts#L49)` and `[src/ui/tracing/activeWires.ts:64](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/src/ui/tracing/activeWires.ts#L64)`.
- `const depsOf = (type: string, output: string, inputs: Values)` returns bare input names. `fieldTrace.ts`, which builds on this file, has its own `depsOf = (out: string)` returning full ports ("id.port").
- `const typeOf = new Map(components.map(c => [c.id, c.type]))` maps a component id to its component type. `Wiring.typeOf` (`[src/sim/cycle.ts:19](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/src/sim/cycle.ts#L19)`) maps a port to input/output.
- Direction: for example `inputsBehind` and `componentType`.

## Checked, no finding

- API Contract: `cycle.inputs` is in the table and the change log.
- Seam: `src/sim/` gains no UI import; `readInputs` has one implementation, used by the Simulator and `Cycle`.
- Docs pages: Simulator, Testing, UI Architecture, UI Overview, Nodes and Port Chips and Decisions/UI match the new behaviour.
- Tests mirror `src/`, and cover the new method, the per-cycle answers and the `beq` rule.
- Why-comments are present on the non-obvious choices (`[cycle.ts:38](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/src/sim/cycle.ts#L38)`, the per-cycle map in `fieldTrace.ts`).
- The remaining `driverOf` uses need the driving output itself, which the approved scope allows.

Not run: lint, build and tests (read-only review by reading).

## Spec

# Spec review: 138-per-cycle-answers

2 findings, neither a wrong result. All 533 tests, the type check and lint pass.

## (a) Missing or partial

### Sp1. Two places still find an input's driver to read its value (minor)

> #129, Done when: "Every input value in the UI comes from the Simulator's `input()`, and no UI code looks up a port's driver to read its value."

- `[src/ui/panels/Inspector.tsx:53](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/src/ui/panels/Inspector.tsx#L53)` finds the driver, and `:33` shows `cycle.get(source)` as the input's value.
- `[src/ui/canvas/nodeLayout.ts:115](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/src/ui/canvas/nodeLayout.ts#L115)` finds an input chip's driver, then reads its value with `reads.valueOf(source)` (also in the `active` check below it). `[src/ui/canvas/ComponentNode.tsx:52](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/src/ui/canvas/ComponentNode.tsx#L52)` and `:57` supply both lookups.

The approved scope lets code keep `driverOf` when it "needs the driving output itself (its name, number format, changed state)". Both places do need it for those, but the value isn't on that list. The displayed values are right, because `input()` returns the same number. Either read the value with `cycle.input()` and keep `driverOf` for the rest, or have the owner accept this as covered by the exception, since the PR closes #129.

### Sp2. Reset, load and set aren't tested for used wires and field traces (minor)

> #130, Done when: "wire activity and field traces still update on every Step, Back, Reset, load and set."

`[test/ui/tracing/activeWires.test.ts:10](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/test/ui/tracing/activeWires.test.ts#L10)` covers Step and Back, and `[test/ui/tracing/fieldTrace.test.ts:94](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/test/ui/tracing/fieldTrace.test.ts#L94)` compares two cycles. Nothing covers Reset, load or set. By reading, the code is correct: each makes a new `Cycle`, and answers are kept per `Cycle`. This is a gap in evidence, not a bug.

## (b) Not asked for

None.

## (c) Looks implemented but wrong

None.

## Checked and satisfied

- **#138:** all three scenarios have a test of the same name in `[test/ui/session/history.test.ts:71](https://github.com/officialbohaus/BroncoSPUR/blob/0b832fc393fd6245b571a24fca60103d72d6f273/test/ui/session/history.test.ts#L71)`, `:84` and `:95`.
- **#130:** both hand-written caches and the circuit argument are gone; `activity` and `traceFields` use `perCycle`.
- **Decision 1:** `cycle.inputs(id)` shares `readInputs` with the Simulator, gives 0 when unconnected, and is in the API Contract.
- **Decision 2:** used-wire and trace functions take only the cycle. `cycleRecord`, `atProgramEnd` and `touchesMemory` still take both.
- **Decision 3:** a `beq` has no effect without a PC Register, with a test.
- **#129:** the five named lookups now use `input()` / `inputs()`.
- **Reference pages:** no contradiction found.

## Bugs

# Bugs: 138-per-cycle-answers

**No bugs found.**

The changed code runs in the browser only. It adds no storage, network or file input.

## What was checked

- **Old against new.** A throwaway script ran `origin/main` and this branch side by side on the MIPS circuit and 599 variants with random wires removed, up to 25 cycles each. It compared output values, component state, `activity`, `traceFields`, `touchesMemory` and `cycleRecord`: 180,000 comparisons, no differences. The variants kept each instruction address on a Register or unwired, so they don't exercise the intended `beq` change.
- **`cycle.input()` now throws on an unknown port**, where the old lookups in `ComponentNode.tsx` and `Inspector.tsx` gave `undefined`. Every port name the node bodies and the Inspector pass in exists on its component type, so no current caller reaches the throw (read, not rendered).
- **`beq` with no Register addressing the InstrMem.** The effect is now `null`; the one place that draws it (`CardStack.tsx`) handles `null`.
- **Sequences.** Step, Back, Reset, load and set each put a finished `Cycle` in place, and none changes an existing one, so a kept answer can't go stale. If a computation throws, `perCycle` stores nothing.
- **Memory.** Answers now live as long as their cycle, up to 1,001 cycles. With all six fields traced on every cycle, the heap grew about 30 MB after 3,000 steps, against 4 MB with no tracing. It is bounded by the Back limit, so not reported as a bug.
- **Existing checks.** All 533 tests pass; the app type-check and ESLint on `src` are clean.

## Not checked

The app was not opened in a browser.
