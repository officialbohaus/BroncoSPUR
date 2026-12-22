---
title: "Preflight review: 138-read-only-cycles (2026-12-22)"
---

- **Range:** `main` (189c5d1) → `e6acbcb` on `138-read-only-cycles`. Fixes in `3cac889`. First of two PRs for issue #138; closes #132.
- **Diff:** code only, 40 files, +1002 −1004.
- **Cost** (price-weighted tokens): Standards 322k, Spec 392k, Bugs 245k, fixes 513k. Build 1,269k. See the usage log.

Finding numbers follow each report's own order: S1–S7 are Standards 1–7, Sp1–Sp6 are Spec 1–6, and B1 is the one Bugs finding.

## Diagrams

Who keeps what, before and after:

```mermaid
flowchart LR
  subgraph Before
    ui1[UI] --> s1["Session<br/>snapshots, records"]
    ui1 --> sim1
    s1 --> sim1["Simulator<br/>current cycle, history"]
  end
  subgraph After
    ui2[UI] --> s2["Session<br/>one list of cycles"]
    s2 --> c2["Cycle<br/>values, state (read-only)"]
    s2 --> sim2["Simulator<br/>no current cycle"]
    sim2 -->|makes| c2
  end
```

Step, Back and Reset after the fixes:

```mermaid
sequenceDiagram
  participant UI
  participant Session
  participant Simulator
  UI->>Session: step()
  Session->>Simulator: step(current cycle)
  Simulator-->>Session: new Cycle, or an error
  Note over Session: a new cycle joins the list, an error is shown
  UI->>Session: back()
  Note over Session: drops the last cycle, Simulator not involved
  UI->>Session: reset()
  Session->>Simulator: reset(first, current cycle)
  Simulator-->>Session: cycle 0, or an error (B1)
```

## Decisions

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| S1 | Standards | Docs pages still describe the old simulator | Fix | `3cac889` |
| S2 | Standards | Three step loops in tests have no cap | Fix | `3cac889` |
| S3 | Standards | `version` is described too narrowly | Fix | `3cac889` |
| S4 | Standards | `perCycle`'s boxed answers have no why-comment | Fix | `3cac889` |
| S5 | Standards | Component authors aren't told never to change state | Fix | `3cac889` |
| S6 | Standards | `session.cycle.cycle` reads awkwardly | Fix: renamed to `session.view` | `3cac889` |
| S7 | Standards | `reset(first, now)` takes two cycles that could be swapped | Review backlog | [#149](https://github.com/officialbohaus/BroncoSPUR/issues/149) |
| Sp1 | Spec | No test that loading a program clears the history | Fix | `3cac889` |
| Sp2 | Spec | The doc-example check no longer runs the examples | Fix | `3cac889` |
| Sp3 | Spec | A Back limit of 0 means no limit | Fix | `3cac889` |
| Sp4 | Spec | The circuit on a cycle isn't typed read-only | Fix | `3cac889` |
| Sp5 | Spec | `version` is described too narrowly | Folded into S3 | — |
| Sp6 | Spec | `parseCircuit`'s contract omits `start()` | Fix | `3cac889` |
| B1 | Bugs | Reset fails silently when cycle 0 can't settle (P3, already on main) | Fix: show the error | `3cac889` |

## Standards

# Standards review: 138-read-only-cycles

7 findings: 4 hard, 3 judgement calls.

## (a) Documented-standard violations

**1. Hard: docs pages still describe the old simulator.** CONTRIBUTING.md, "Writing the change": *update the docs the change makes untrue*.
- `[site/src/content/docs/Code/Overview.mdx:173](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/site/src/content/docs/Code/Overview.mdx#L173)`: says the UI reads through `inspect` "(which returns copies)". It now returns the shared state itself, so this contradicts API Contract.md ("Cycles are read-only").
- `site/src/content/docs/Code/UI Architecture.md:5`: "a mutable simulator".
- `site/src/content/docs/Code/UI Architecture.md:81` and `:82`: `atProgramEnd(circuit, sim)`, `touchesMemory(circuit, sim)`; both now take a `cycle`.
- `site/src/content/docs/Code/Nodes and Port Chips.md:116`: activity is "cached per sim version"; it is cached by cycle.

**2. Hard: uncapped step loops in tests.** Testing.md, "Writing tests": *for anything that loops (stepping to the end of a program…), add a cap that throws*. A bug here hangs the suite.
- `[test/ui/session/history.test.ts:175](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/test/ui/session/history.test.ts#L175)` (new): `while (s.canStep) s.step()`
- `[test/ui/session/changes.test.ts:45](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/test/ui/session/changes.test.ts#L45)`: `while (now.get('pc.q') < 0x20) now = sim.step(now)`
- `[test/ui/session/program.test.ts:69](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/test/ui/session/program.test.ts#L69)`: `while (!atProgramEnd(mips, cycle)) { … }`

The last two are existing loops rewritten by the diff.

**3. Hard: `version` is documented as something it isn't.** `[src/ui/session/session.ts:16](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/ui/session/session.ts#L16)` and `site/src/content/docs/Code/UI Architecture.md:43` say it is a React key for the flash "and nothing else". `[src/ui/canvas/ComponentNode.tsx:70-72](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/ui/canvas/ComponentNode.tsx#L70-L72)` also compares it to detect a new cycle and decide which control chips pulse. Same docs rule as 1.

**4. Hard (minor): missing why-comment.** CONTRIBUTING.md, "Explain small choices". `[src/ui/session/perCycle.ts:9](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/ui/session/perCycle.ts#L9)` boxes each answer (`WeakMap<Cycle, { answer: T }>`) so an `undefined` answer is still remembered. Nothing says so, and the box looks removable.

**5. Judgement: the new rule for component authors isn't where they look.** Components must never change the state they're given. Only Simulator.md and Simulation Semantics.md say so. `[src/sim/types.ts:20](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/sim/types.ts#L20)` (`clock`) and `:29` (`set`) don't, nor does `site/src/content/docs/Code/Adding a Component.md` (step 2). `readOnly.test.ts` is also absent from the "Guard tests" tables there and in `site/src/content/docs/Code/Testing.md`.

## (b) Baseline smells (judgement calls)

**6. Mysterious Name.** `[src/ui/session/session.ts:80](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/ui/session/session.ts#L80)`: `get cycle(): CycleView`, while `CycleView.cycle` (`:15`) is the `Cycle`. Hence `s.cycle.cycle` in `[test/ui/session/history.test.ts:53](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/test/ui/session/history.test.ts#L53)`. The Glossary gives "Cycle" one meaning; `session.view` would keep it.

**7. Primitive Obsession / Mysterious Name.** `[src/sim/simulator.ts:304](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/sim/simulator.ts#L304)`: `reset(first: Cycle, now: Cycle)` takes two same-typed cycles, so swapped arguments compile and silently "reset" to the current state. An options object would name them at the call.

## Checked and fine

The sim/UI seam, the API Contract change log entry, the Decisions amendments and the Glossary's Cycle and Session entries. Repeated driver lookups and the activity/trace caches are left out as the second PR's work.

## Spec

# Spec review: 138-read-only-cycles

Six findings, all minor. The three Gherkin scenarios have tests of the same name (`[test/ui/session/history.test.ts:69](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/test/ui/session/history.test.ts#L69)`, `:82`, `:93`), #132's cleanups are done or made unnecessary by read-only cycles, and all 521 tests pass. I found no difference from the old Step, Back, Reset, load or set at the app's default limit.

## (a) Missing or partial

1. **No test that loading a program clears the history.**
   Spec: "Tests of Back move from `test/sim/` to `test/ui/session/`" and "Step / Back / Reset / load behave exactly as before".
   The old `load` test "resets to cycle 0 with an empty history" was removed from `test/sim/memory.test.ts`. The nearest test, `[test/ui/session/session.test.ts:62](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/test/ui/session/session.test.ts#L62)`, loads after a Reset and checks only the epoch and instruction text. None checks `canBack` after a load. The behaviour itself is right (I ran it). Add it to `test/ui/session/history.test.ts`.

2. **The doc-example check no longer runs the examples.**
   Spec: "Step / Back / Reset / load behave exactly as before, with every test passing."
   `[test/scripts/components/docTags.test.ts:43](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/test/scripts/components/docTags.test.ts#L43)` only calls `new Simulator(…)`. That used to settle the circuit too; now an `@example` that throws in `evaluate` passes. It needs `.start()`, as `[circuitFile.ts:46](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/sim/tools/circuitFile.ts#L46)` got.

## (b) Not asked for

None. `Cycle.input()` has no UI caller yet, but the spec leaves that to the second PR.

## (c) Looks implemented, but wrong

3. **A Back limit of 0 means no limit.**
   Spec: "The Session owns **one** capped stack".
   `[src/ui/session/session.ts:99](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/ui/session/session.ts#L99)` uses `slice(-this.backLimit)`, and `slice(-0)` keeps everything. With `backLimit = 0`, two steps leave three cycles and `canBack` true (I ran it). The old simulator gave `canBack` false. The app never passes 0.

4. **The circuit on a cycle isn't typed read-only.**
   Spec: "a new read-only `Cycle`". `API Contract.md` says "Nothing a `Cycle` gives may be changed … The types enforce it."
   `[src/sim/cycle.ts:27](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/sim/cycle.ts#L27)` exposes a plain `Circuit`, so `cycle.circuit.wires.push(…)` compiles.

5. **`version` is described too narrowly.**
   `[src/ui/session/session.ts:16](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/ui/session/session.ts#L16)` and `site/src/content/docs/Code/UI Architecture.md:43` call it a React key that replays the "updated" flash, "and nothing else".
   `[src/ui/canvas/ComponentNode.tsx:70-72](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/ui/canvas/ComponentNode.tsx#L70-L72)` also uses it to detect a new cycle and compare control values for the amber pulse. The code comment also says it rises on "every clock edge and every `set`"; Back, Reset and load raise it too (`[session.ts:157-161](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/ui/session/session.ts#L157-L161)`).

6. **`parseCircuit`'s contract omits `start()`.**
   `site/src/content/docs/API Contract.md:158` says it rejects what `new Simulator()` throws. Misaligned addresses now throw from `start()`, which `[src/sim/tools/circuitFile.ts:46](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/sim/tools/circuitFile.ts#L46)` rightly calls too. Update the page.

## Bugs

# Bugs: 138-read-only-cycles

**1 finding (P3, already on main). No regressions found.**

## P3 · Reset does nothing, with no message, when cycle 0 can't settle with the current switches · [src/ui/session/session.ts:110-112](https://github.com/officialbohaus/BroncoSPUR/blob/e6acbcb89e4498c0e44c6381868f50cc232f55f6/src/ui/session/session.ts#L110-L112)

**Scenario:** Given an imported circuit whose PC starts at 2 and addresses a DataMem, with `memRead` on a SwitchBank (starting at 0). When I step to an aligned cycle, turn `memRead` on (that settles fine), then press Reset. Then it should reset, or show an error. But it throws out of the click handler: the Session stays on the later cycle and the new error is never shown. If a failed Step's error is already up, it still says "Back or Reset to continue", and Reset doesn't work.

**Evidence:** `step` and `set` go through `attempt`, which turns a throw into `error`. `reset` doesn't:

```ts
reset = (): void => {
    this.restart(this.sim.reset(this.first, this.now))
}
```

`Simulator.reset` puts the *current* switch values on cycle 0's state and settles, a combination that may never have been evaluated. DataMem then throws `misaligned read at address 0x2`.

**Confidence:** Confirmed, by a script driving `Session` (the UI effect is read from the code, not clicked). `origin/main` throws the same error in the same sequence, so this is not a regression. There the simulator was also left half-changed; now the old cycle stays intact. Turning the switch off and pressing Reset again recovers.

## What was checked

- **Old and new `Session` side by side:** about 31,000 random step, back, reset, load, set and dismiss actions over the bundled templates and a circuit that raises misaligned-address errors, including runs past the 1000-cycle Back limit. Cycle number, `canBack`, `canStep`, error, `version`, `epoch`, changed highlights, records, component state and output values matched after every action. Apart from the Reset case above, neither version threw.
- **State shared between cycles:** `inspect` no longer copies. No component's `clock`, `set` or `load` changes state in place, and the UI readers copy before sorting.
- **Construction no longer settles:** the only two callers in `src`, `Session` and `parseCircuit`, both call `start()`, so import still rejects circuits that can't settle.
- **Dropped `parseRef` checks:** malformed references still throw in the constructor, through the `ports` lookup or `topoSort`.
- **Caches keyed by cycle:** every step, set, reset and load makes a new `Cycle`, so activity and traces can't go stale.
- **Existing checks:** type check clean; all 521 tests pass.

Not checked: the app in a browser.
