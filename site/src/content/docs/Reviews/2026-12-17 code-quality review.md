---
title: "Code-quality review: whole codebase (2026-12-17)"
---

- **Range:** the whole codebase at `164129a` (main), about 15,700 lines of source, tests, scripts and the docs editor
- **Lens:** `thermo-nuclear-code-quality-review`: structure, simplifications that delete code, duplicated logic, boundaries. Correctness only where it came up.
- **Size:** no file is near 1,000 lines. The largest are `test/sim/simulator.test.ts` (586), `src/sim/components/index.ts` (515, generated) and `src/sim/simulator.ts` (443).
- **Clean, no action:** the component files (one small factory each, `gate2` shared), the generated index and `ComponentEntry` types, `mode.ts`, `layout.ts`, the docs editor's split into `pages` / `explorer` / `tabs` / `api`.

## Findings

Ranked by how much they would simplify. Each needs Brad's sign-off before any code changes.

### 1. Three history stacks kept in step: should be one

- `src/sim/simulator.ts:46-52, 296-299, 378-401`: a ring buffer with `history`, `historyBalance`, `HISTORY_SIZE`, `currCycleIndex` and `prevCycleIndex`, with entries set to `null` on Back. That's five fields and three error branches for what is really a capped stack.
- `src/ui/session/session.ts:51-52, 90-102`: `snapshots` and `records`, two more stacks pushed and popped beside the sim's. They're capped by reading `sim.HISTORY_SIZE` and guarded by `sim.canBack`.
- `Snapshot` (`session.ts:161-166`) is every output value plus every component state, which is what the sim's `SimState` already holds.
- **Direction:** one owner. The Session keeps one capped stack of `{ simState, record }`. The Simulator only steps, and offers `snapshot()` and `restore()`. `changedPorts` compares the top two entries. `pushCapped` / `popCapped`, `historyBalance` and the ring-buffer indexes all go away. Back-related tests move from `test/sim/` to `test/ui/session/`.

### 2. App keeps `open` and `autosave` side by side, though `open` can be derived from `autosave`

- `src/App.tsx:32-68`: `setOpenAndSave`, `openCircuit` and `reset` each set both, using three different autosave updaters (`remember`, `markOpen`, `forget`).
- `openFrom(autosave, templates)` (`src/ui/files/autosave.ts:79`) already rebuilds the open circuit from the autosave. After any of those updates it gives the same `open` that was set by hand.
- Which circuit is open is written four ways: template index (`OpenCircuit.template`), name (`AutosaveEntry.open`), `null` (imported) and `-1` (`IMPORTED`, `App.tsx:22`). `templates` is passed into every function only to convert index ↔ name.
- **Direction:** App keeps the autosave as its only state, plus the workbench key. It derives `open` with `useMemo(() => openFrom(autosave, …))`. Name the open circuit by template name throughout, which removes the index and the `-1` sentinel.

### 3. "The value on an input port" is written five times, with two meanings of "unconnected"

- `src/ui/panels/Inspector.tsx:20, 40-43`, `src/ui/canvas/ComponentNode.tsx:78-81`: `undefined` when unconnected.
- `src/ui/tracing/activeWires.ts:107-110`, `src/ui/session/cycleRecord.ts:55-58`, `src/ui/session/program.ts:72-75` (`touchesMemory`): `0` when unconnected.
- `Inspector.tsx:20` and `activeWires.ts:108` rewrite `driverOf` locally, even though `program.ts:38` exports it. Every one of these scans `circuit.wires`, while the Simulator already holds the answer in its `driver` map (`simulator.ts:33`, `readInputs` at `:245`).
- **Direction:** the Simulator exposes `input(port)` (and maybe `inputs(id)`), backed by its map, with one meaning of unconnected decided once. The five copies go away.

### 4. Per-cycle analyses cached in module-level variables, with `version` passed through every call

- `src/ui/tracing/activeWires.ts:115` and `src/ui/tracing/fieldTrace.ts:87`: two hand-written one-slot caches keyed by `(sim, version)`. Every caller passes `version` in (`activity(circuit, sim, version)`).
- The Session already makes a new `CycleView` exactly when the cycle changes.
- **Direction:** make `activity` and `traces` lazy fields of the `CycleView` (computed on first read, kept until the next view). The caches and the `version` argument go away, and two Sessions can't evict each other's cache.

### 5. Circuit roles found by scanning the circuit again and again

- `src/ui/session/program.ts`: `pcPort`, `regFileId`, `dataMemId`, `driverOf` and `componentOf` scan the circuit on every call, several times per cycle and per node render. `cycleRecord.ts:75` repeats `pcPort(circuit)!` and splits the port string by hand.
- **Direction:** a `CircuitRoles` (imem, pc, pc register, regs, dmem) built once per Session from the fixed circuit. This combines well with 3.

### 6. Simulator internals: duplicated rollback and restart

- `step()` and `set()` repeat the same snapshot/try/rollback (`simulator.ts:277-295, 367-375`). It could be one `atomically(fn)`.
- The constructor, `load()` and `reset()` each set `cycle`, `history` and `historyBalance` and then settle. That could be one `restart(state)`; most of it goes away anyway with 1.
- `validateID` returns `true` or throws, and is used as an `if` condition (`:107, :156`). `parseWire` calls `parseRef` only for a check that the `ports` lookup already makes (`:177-178`).
- The doc example at `:72` has `{ id: 'four.out', … }`, which should be `from`.

## Considered and left

- `declaredParams`' Proxy probe (`src/sim/params.ts`) is clever, but it's a settled decision (Component Registration) and guarded by a test.
- `library` is typed `Record<string, (params?: any) => ComponentDef>` (`src/sim/library.ts:12`), which loses the generated precise types. That's acceptable at a runtime boundary where `type` is a string from JSON.
- The JSON stringify/parse control-chip tracking in `ComponentNode.tsx:65-74` is unusual but contained.

## Decisions

Brad's decisions, 2026-12-17. Every finding was taken in the recommended direction and filed on the Roadmap as a Tweak, priority Next, with the code approach still needing sign-off:

| Finding | Decision | Issue |
|---|---|---|
| 1. One history | The Session owns one stack | #132 (Sim) |
| 2. App state | Derive `open` from the autosave | #128 (UI) |
| 3. Input values | The Simulator offers `input()` | #129 (Sim) |
| 4. Per-cycle caches | Lazy fields of the cycle view | #130 (UI) |
| 5. Circuit roles | Found once per Session | #131 (UI) |
| 6. Simulator cleanups | Done in the same change as 1 | in #132 |
