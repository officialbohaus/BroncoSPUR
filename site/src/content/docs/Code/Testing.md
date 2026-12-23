---
title: "Testing"
---

All tests use **Vitest** and live in `test/`, mirroring `src/` (and `site/tools/` in `test/tools/`, docs pages in `test/docs/`). `npx vitest run` prints how many there are.

```sh title="Run the tests"
npx vitest run                          # everything, once
npx vitest                              # watch mode (npm test)
npx vitest run test/sim                 # one folder
npx vitest run test/sim/wiring.test.ts  # one file
```

Tests import from source with the `#src/*` alias, like the app does.

Vitest skips `.claude/` (`vite.config.ts`), so the copies of `test/` inside local agent worktrees don't run with the real suite.

## Type-checking the tests

Vitest strips types without checking them, so a test with a wrong type still passes `npx vitest run`. `npm run build` is what checks them: its first step, `tsc -b`, checks the app, the scripts and `test/`, and CI runs it on every pull request.

```sh title="Check types without building"
npx tsc -b
```

`tsconfig.test.json` is the tests' part, listed in `tsconfig.json`. It has the app's rules, and adds:

- **Node's types**, because tests read files and start servers. `src/` is still checked without them (`tsconfig.app.json`), so app code can't use Node by accident. Files in `src/` that a test imports are checked a second time with them, where `setTimeout` returns an object, not a number: write `window.setTimeout` when app code keeps a timer's id as a number.
- **`allowJs`**, because the docs editor is plain JavaScript (`.mjs`). TypeScript works out its types from the code, so a renamed or removed function breaks the check of the tests that use it. The `.mjs` files themselves aren't checked.

A Session has no current cycle when its circuit can't run, so `view.cycle` may be null. A test whose circuit runs gets it with `currentCycle(session.view)` (`test/session/currentCycle.ts`), which fails with the circuit's problems if there is none.

## Coverage and CI

```sh title="Measure coverage"
npm run coverage    # vitest run --coverage: a summary in the terminal, LCOV in coverage/lcov.info
```

Coverage uses Vitest's `v8` provider (`@vitest/coverage-v8`, pinned to the same version as Vitest) over `src/`, configured in `vite.config.ts`. `coverage/` is gitignored. `npm run coverage` prints the current figure: the logic modules are well covered, and the untested React components bring the total down.

`.github/workflows/tests.yml` runs `npm run coverage` on every push to `main` and every pull request, then uploads `coverage/lcov.info` to Repowise using the upload step from Repowise's docs ([coverage setup](https://docs.repowise.dev/hosted/bot#coverage-setup)). It needs no secret: the job's `id-token: write` permission lets the upload prove which repository it comes from. A missing report or a failed upload is only a warning, so it never fails the build. Uploads from `main` fill Repowise's Tests page and its MCP tools; uploads from pull requests feed the PR bot's coverage check.

## What each file covers

### Sim (`test/sim/`)

| File | Covers |
|---|---|
| `simulator.test.ts` | Running small circuits; the two-phase clock; `reset`; `get`; `input` and `inputs`; `inspect`; a throwing step; `set`; refusing a circuit with errors. Details in [Simulator](Simulator.md). |
| `alu.test.ts` | The P&H codes, ports, each operation, wrapping, unsigned results below zero, signed `slt` (also at narrower widths), `zero` as `beq` uses it, unknown codes throwing |
| `gates.test.ts` | Each gate across a full 32-bit word (never negative), inverting gates staying inside the width, mixed input widths, `Branch AND Zero` driving PCSrc |
| `memory.test.ts` | `InstrMem` and programs (`start(words)`): reads before loading, misaligned addresses and bases, fetching as the PC advances, a base address, `reset()` keeping the program, reloading, unsigned words, and circuits with zero or two program-holding components |
| `readOnly.test.ts` | Every stateful component in the library returns new state and never changes the state it's given |
| `component.test.ts` | Param limits: values outside them are listed as problems, allowed ones aren't; defaults that follow another param; a register's starting value cut to its width; limits in words |
| `usedInputs.test.ts` | A component describes itself; a mux uses only its selected input, and a register file that isn't writing only `regWrite` (#139); a component with a clock must say which inputs it uses; for every component, changing an input it says it didn't use changes nothing; control outputs are real outputs |
| `wiring.test.ts` | `Slice`: every field of `lw` and `add`, widths through `describe()`, bounds checks, inside a `Simulator` |
| `library.test.ts` | `describe()` matches each definition (so ports are defined once), params apply, unknown types throw, it returns copies |
| `bits.test.ts` | `mask`, `trunc`, `toSigned`, `bits` at the edges (0, 31 and 32 bits) |
| `checkCircuit.test.ts` | Every problem code and what it points at; all problems listed at once; knock-on problems left out, but a wire on an unreadable component listed when its other end is wrong; a loop names only its own components; a loop and a chain of 20,000 components; the templates have no problems |
| `circuitFile.test.ts` | Circuit files: every template round-trips through `circuitJson` and `parseCircuit`; non-JSON, a wrong shape, a newer `version`, and repeated or unusable ids are rejected with a readable reason; a circuit with any other error is read as it is and written back the same; a component's name is kept, and a blank one dropped; a missing layout, stray ids and bad bend points are tidied |

### Component registry (`test/scripts/components/`)

| File | Covers |
|---|---|
| `registry.test.ts` | The component folder follows the naming rules, every file default-exports a component that builds, and the generated index and reference sheet are up to date. See [Adding a Component](Adding%20a%20Component.md). |
| `docTags.test.ts` | Every component describes itself: a summary, a description for each param and port, defaults within their own limits, an `@example` that builds, `@behavior` when it keeps state, no unknown tags, no `TODO`. Also that the scaffold's template has all of it. |
| `docs.test.ts` | Reading doc comments: examples, behavior and notes, continuation lines, unknown tags and stray text |
| `scan.test.ts` | Folder rules (loose files, hyphens, PascalCase, duplicate types), nested categories, category order |

### Templates (`test/templates/`)

| File | Covers |
|---|---|
| `stub.test.ts` | The stub builds, counts by 4 (`sel = 0`) and by 8 (`sel = 1`), and its layout is complete: one entry per component, ids matching keys, no two at the same spot |

`mips.test.ts` is the MIPS template's end-to-end test: load each program, step to the end, and check the final registers and memory. Both template tests also check that every node position is on the 16px grid, so ports line up ([UI](../Decisions/UI.md), "Ports on the grid").

### Session (`test/session/`)

| File | Covers |
|---|---|
| `session.test.ts` | The `Session`: cycle 0 with one record; Step pushes a record and lights what changed, Back pops both; a new `CycleView` after each change and the same one until then; subscribers hear every change until they unsubscribe; a failed `set` keeps the cycle, shows the error and blocks Step until dismissed; Reset and loading a program go back to cycle 0 and move the `epoch` on; Step turns off at the end of the program; a circuit that can't run has no cycle, lists its problems and still takes edits, a program that can't start either included |
| `history.test.ts` | The list of cycles: stepping leaves earlier cycles alone, Back returns to the same cycle, a failed step adds none; Back in all its orders; the Back limit; Reset, also past the limit and when cycle 0 can't settle; loading a program |
| `edits.test.ts` | The document and its edits: each edit leaves the document it was given alone, keeps the parts it doesn't change, and does nothing the second time; moving, bending; a layout edit keeps the run and the very same view (#140); a program the circuit can't hold is refused; a rename keeps the run and the wires (#140) |
| `layout.test.ts` | A layout matched to a circuit (`withLayout`): rounded, keeping what an entry doesn't give (rotation), unknown ids and wires dropped, bend points replaced as a whole with no `wires` when none are left |
| `changes.test.ts` | What changed between two cycles: nothing at cycle 0, the stub's real PC path, and registers and memory words, new addresses included |
| `cycleRecord.test.ts` | Cycle records for the Demo program, one per cycle with its effect; a branch not taken, then taken; none without an InstrMem |
| `program.test.ts` | Finding the PC through InstrMem's address wire; the end-of-program check; which outputs are control signals |
| `perCycle.test.ts` | An answer is worked out once per cycle, or once per circuit |
| `activity.test.ts` | Used wires are kept with their cycle, also with two Sessions; they follow the instruction; they and field traces are worked out again after Reset, load and set |
| `fieldTrace.test.ts` | Finding each field's Slice (`sliceFor`); where single traces go for `add`, `addi`, `beq`, `sw` and the mnemonic; several traces together (`traceFields`): combinations, and `other` only for what stays untraced |
| `layer.test.ts` | The Session steps, goes back and resets with no screen; lint fails on an import in the wrong direction and names it ([Layers](../Decisions/Layers.md)) |

### UI (`test/ui/`)

| File | Covers |
|---|---|
| `canvas/registry.test.ts` | Every library type has a registry entry that places exactly its ports. **Fails whenever a new component is added without one.** |
| `shared/icon.test.ts` | Every icon the UI and the registry use draws a decorative line icon (`currentColor`, 1.7px, `aria-hidden`); sizes pass through; the hand-drawn ALU; Back and Step never draw like Undo and Redo |
| `canvas/toFlow.test.ts` | Nodes positioned from layout, edges keyed by destination port with port-name handles, control wires by output, not by component, components without a layout entry placed instead of rejected; unreadable components, wires that can't be drawn, each of them in the list of problems, and two wires into one input |
| `files/autosave.test.ts` | The `AutosaveEntry`: broken saves and unknown versions decode as empty, with broken parts dropped; a version 1 autosave read as one layout per template; opening from it, falling back when a template or import is gone, with the reason when an import can't be read; each template keeping its whole layout as edited, bend points included, across switching and a reload; saving after an edit to the circuit or layout, and not after a Step or picking a program; a template never edited, or reset, keeping no layout; a moved component in the document, Export and the autosave (#140), and Reset layout in all of them; a broken circuit still open after a reload (#140), and one whose component type was renamed (#54); a renamed component still named after a reload; the imported circuit kept whole, going home to its layout as imported after a reload (#55); bundled programs only for one `InstrMem` |
| `files/fileNames.test.ts` | Download and display file names |
| `canvas/defaultLayout.test.ts` | Placing components the layout leaves out: circuit order, a near-square grid on the 16px grid, below any positioned ones |
| `shared/format.test.ts` | Hex, binary and decimal formatting, defaults, and stacked multi-line values |
| `canvas/portGrid.test.ts` | Port spacing: whole grid units, even pitch for an even count, every port on a grid line and symmetric, `snapSpan`, `gridCentre` |
| `files/layoutSource.test.ts` | Copy layout's output: aligned columns, rounding, rotation, a `wires` block for bend points (in wire order, only when there are some), a real template, and a round trip back to positions and bend points |
| `canvas/bends.test.ts` | Bend point editing: snapping to the grid, distance along a route, where a new point goes, moving and removing one, merging a point onto its neighbour, and keeping points away from ports. See [Wire Routing](Wire%20Routing.md). |
| `canvas/routing/geometry.test.ts` | Paths, junction dots and wire jumps. See [Wire Routing](Wire%20Routing.md). |
| `canvas/routing/route.test.ts` | libavoid routing, including the measured stub geometry and a timing limit |
| `canvas/nodeLayout.test.ts` | Node size (`layoutNode`): a node with no ports is its form's minimum, rounded up to two grid units; ports down a side, taller (stacked) chips and a row along the top grow it; a drawn body grows it to fit; a fixed height wins |
| `canvas/dotGrid.test.ts` | Edit mode's dots sit on snap points |
| `workbench/mode.test.ts` | The clock keys: ← and → are Back and Step in both modes; ⌘Z and ⇧⌘Z (or Ctrl) are Undo and Redo in Edit mode and swallowed in Simulate mode, so ⌘Z never moves the clock; → does nothing while Step is disabled; text fields and selects keep their keys |
| `program/effectText.test.ts` | `formatEffect`: signed decimal, a load's address, a branch taken or not, and a write to `$zero` shown as discarded |
| `panels/registers.test.ts` | Which registers are listed (`splitRegisters`): the special ones, those away from their starting value (from `init`), those written; clicks overriding either way; `hiddenLook`'s colours; `writtenRegisters`; `circuitRegisters`, leaving out one that can't be read |

### Docs editor (`test/tools/docs-editor/`)

The [Docs Editor](Docs%20Editor.md)'s tests. `harness.ts` runs the editor's real routes over HTTP on a temporary docs folder, with the browser's API client and an in-memory storage, so the docs themselves are never touched. Each feature's Given/When/Then scenarios are tests of the same name.

| File | Covers |
|---|---|
| `save.test.ts` | Save writes the page exactly; a change on disk reloads a page with nothing unsaved and never overwrites unsaved text without asking; a save that finds the file changed is refused; Save all skips pages changed on disk and lists those it couldn't save; a page deleted on disk can be created again; a malformed request body is a 400 |
| `tabs.test.ts` | Switching pages and closing a tab keep unsaved changes; unsaved pages survive closing the browser tab; Discard changes goes back to the file |
| `explorer.test.ts` | The tree; a new page opening in the editor; a new top-level folder getting a sidebar group; Delete asking first and keeping folders that hold files |
| `rename.test.ts` | Rename offering to update links, on disk and in unsaved text; broken links marked in the explorer |
| `links.test.ts` | Finding links (not in code), fences, resolving a link from its page, `moved`, `relinkText`, `brokenLinks` |
| `paths.test.ts` | The browser-safe path helpers: `dirname`, `basename`, `normalize`, `join`, `relative` |
| `insert.test.ts` | Smart insert: finding the code block, comment syntax per language, fence and comment features, examples outside a block, `.mdx`-only features refused on `.md` |

### Docs pages (`test/docs/`)

Tests that keep a docs page true to the code. Each scenario is a test of the same name.

| File | Covers |
|---|---|
| `startHere.test.ts` | [Start here](../Start%20Here.md): the reading order (three pages, each with a reason, after trying the PC incrementer); the practice answers agree with the code: `Increment` adds one and wraps at its width, it differs from the `new:component` template only in its descriptions, `evaluate` and imports, its registry entry places exactly its ports, its stub wire joins real ports, and the page's own test answer runs and passes |

## Guard tests

A few tests protect decisions that would be easy to undo by accident. Each was checked by temporarily breaking the code to confirm it fails.

| Test | Protects |
|---|---|
| Registry coverage (`registry.test.ts`) | Every component can be drawn, with exactly its ports |
| `describe` matches the definition (`library.test.ts`) | Ports defined in one place |
| Generated files up to date (`test/scripts/components/registry.test.ts`) | The index and reference sheet can't silently drift from the component files |
| Complete descriptions (`test/scripts/components/docTags.test.ts`) | Every component documents itself, so the reference and hover text have no gaps |
| Unknown params (`simulator.test.ts`, "params") | A misspelled param fails instead of falling back to its default |
| Read-only state (`readOnly.test.ts`) | No component changes the state it's given, so cycles already run stay as they were |
| Stub geometry (`route.test.ts`) | Wires leave ports outward (`nudgeOrthogonalSegmentsConnectedToShapes` off) |
| 25 nodes / 60 wires < 400ms (`route.test.ts`) | Routing stays fast enough to run while dragging (the unifying pre-pass off) |

## What isn't unit-tested

The React components (`ComponentNode`, `WireEdge`, `Canvas`, `Inspector`, `App`) and the drawn bodies in `canvas/bodies/` have no unit tests; the logic they rely on is in the pure modules above. They were checked by driving the running app in headless Chrome: stepping, backing, resetting, hovering, pinning, dragging, collapsing chips and cycling formats, with screenshots and console errors checked each time.

## Writing tests

- Use real MIPS instruction words where you can (`0x8D090004` is `lw $t1, 4($t0)`, `0x01095020` is `add $t2, $t0, $t1`), and note the decoded bits in a comment.
- Check widths through `describe()`, not the factory, so the test matches what the UI sees.
- For anything that loops (stepping to the end of a program, generating test data), add a cap that throws, so a bug fails the test instead of hanging it.
- If a test writes a file and then imports it, put it in a `tempFolder` (`test/tempFolder.ts`), so its `#src` imports work and it's removed afterwards.
- Keep fixtures next to their tests (`test/ui/canvas/routing/stub-geometry.json`).
