---
title: "UI Architecture"
---

`src/App.tsx` and `src/ui/`. For the big picture, read [UI Overview](UI%20Overview.md) first. How the screen is put together, how React stays in step with the current cycle, and where each interaction is handled. The rules for what the screen does are in [UI](../Decisions/UI.md); this page is about how the code does it. Nodes and wires have their own pages: [Nodes and Port Chips](Nodes%20and%20Port%20Chips.md) and [Wire Routing](Wire%20Routing.md).

## The screen

`App.tsx` lays out a CSS grid: a header across the top, the side panel on the left (`--panel-width`, 18rem) running to the bottom, the canvas filling the rest, and the program strip under the canvas. `App` holds the open circuit (an `OpenCircuit`: a template from `src/templates/index.ts`, the single-cycle MIPS datapath by default, or an imported file) and its autosave, and renders a `Workbench` for it, **keyed by a counter that goes up on each opening** (`workbenchKey`), so opening another circuit starts over with a new `Session`, selection and panel state. A layout edit isn't an opening, so it keeps the `Workbench`. `Workbench` loads the template's first program, if it has one.

| Part | Where | What it does |
|---|---|---|
| Header | `App.tsx` | Brand mark and name (the subtitle under the name links to the docs, `DOCS_URL`), the **circuit picker** (remounts `Workbench`), the **program selector** (`session.load(words)`, shown only for a circuit with programs), **A− / A+** (`TextSize`: Compact 14px / Default 16px / Projector 20px on the root font size, which every `rem` scales with), and the **theme toggle** (`theme.ts`) |
| Side panel | `StatePanel.tsx`, `Inspector.tsx` | Collapsible sections: Inspector, Registers, Data memory. Each state section renders nothing for a circuit without its component. |
| Program strip | `ProgramStrip.tsx`, `CardStack.tsx`, `Listing.tsx` | Under the canvas, in two parts. **Focus**: the current instruction's card (cycle and PC, the instruction large with its linked tokens (`InstrTokens`), its hex word lit bit by bit (`InstrHex`), and its effect on Step), the previous instruction's card tucked behind it (`CardStack`; clicking it calls `back()`; each card is one `InstrCard`, keyed by cycle and placed `front` or `back`, so a one-cycle step moves the same element: CSS transitions slide its frame and crossfade its two layouts (the front contents and the back header, both always rendered); the step direction comes from comparing with the last row shown, cards coming in get keyframes (`enter`, `tuck`), and cards going (`drop`, `fade`) are kept in `leaving` until their animation ends), and the step controls beside them (`StepControls`: Step · Back · Reset, in the header while collapsed). **Program**: every loaded instruction (address, word, disassembly) from the InstrMem's state, with ▶ at the PC, kept centred by a smooth scroll whenever it moves or the program changes (measured with `getBoundingClientRect` against the listing, since a line's `offsetTop` counts from a further ancestor), and an end-of-program line. The line at the PC is marked `PC ▶` by one marker element that slides between lines (placed in a layout effect, its first placement without a transition). Cards are drawn as torn from a strip of paper (`tornEdges`: torn on each side that joined another instruction). Collapsible; a fixed height, so the canvas doesn't resize. A circuit without an InstrMem has no cycle records, so it gets **`ClockStrip`** instead: the cycle count and the step controls. |
| Error box | `App.tsx` | Shown when Step throws (e.g. a misaligned `lw`), top centre of the canvas |
| Canvas | `Canvas.tsx` | React Flow: nodes, wires, zoom controls, the layout panel, junction dots |

`Section` (in `StatePanel.tsx`) keeps its open/closed state in React state, so it resets on reload, as the UI decision specifies. Registers first lists every `Register` component in the circuit (the PC), always, as a chip with its id, its width and its value in short hex (`circuitRegisters`). Then, under its own heading, the register file: it lists in full only the special registers, those away from their starting value and those written so far; `splitRegisters` and `writtenRegisters` in `registers.ts` decide (written registers come from past cycle records' effects), with the user's clicks as `Overrides` (kept in `RegistersSection`'s state), and the rest go in a compact "Hidden" block of names coloured by `hiddenLook`. Listed registers are chips in a two-column grid (`.reg-chip`): name with `n · formatRegNumber(n)` beneath, and the value in signed decimal with the hex word in a CSS-only pop-up (`.reg-chip-hex`, shown on hover or focus). Data memory has a format toggle in the header: hex · dec (the default) → hex → bin → dec (`PanelFormat` in `format.ts`); Registers has none, since its values are decimal with hex on hover. Data memory starts collapsed and opens the first time `touchesMemory()` is true, i.e. an `lw` or `sw` is the current instruction. For a `RegFile`, the Inspector shows only the registers the current instruction reads and writes.

## Keeping React in step with the sim: the `Session`

The `Simulator` turns one read-only `Cycle` into the next, but doesn't know which one is current. A **`Session`** (`src/ui/session/session.ts`) does: it keeps the list of cycles run so far, the current one last, with no React in it:

- `Workbench` creates one `Session` per opened circuit (`useState(() => new Session(circuit, program))`). Every action (`step`, `back`, `reset`, `load`, `set`) changes the list, bumps `version`, and calls its subscribers. Step adds a cycle and Back drops the last. At most 1000 earlier cycles are kept (`backLimit`); the oldest go first.
- **`session.view`** is a `CycleView`: a new object after each change, the same object until then. `useCycle()` reads it with `useSyncExternalStore`, so a change re-renders exactly the components that call `useCycle()`.
- Components never hold on to sim values in their own state; they read them fresh on each render.

`SessionProvider` (`SessionProvider.tsx`) wraps the screen and shares the `Session` and the UI state around it, in contexts split by what changes them. The hooks are in `SessionContext.ts`:

| Hook | Gives | Re-renders its caller on |
|---|---|---|
| `useSession()` | The `Session`: `circuit`, `step()`, `back()` (does nothing when `canBack` is false), `reset()`, `load(words)`, `set(id, key, value)`, `dismissError()`, `epoch` | Never |
| `useCycle()` | `cycle`, `version`, `changed`, `records`, `canStep`, `canBack`, `error` | Every Session change |
| `useCanvasHover()` | `hovered` (the wire under the mouse), `hoveredPort` (its wires light up), `hoveredNode` (a traced Slice lights its token), `pinned` (the wire whose value label is pinned) | A hover or pin |
| `useTracedFields()` | `fieldHover` and `fieldPins`: the hovered instruction token and the pinned ones, named by their first field (`rs`; `opcode` for the mnemonic). Pins name fields, so they stay across Step. | A token hover or pin |
| `useHoverActions()` | The setters for those two, plus `togglePin` and `clearPins` | Never |
| `useFormats()` | `formatOf(port, width)`, `cycleFormat(port, width)`: the display format per **driving** port, shared by its chip, all its wires and the Inspector. Defaults to binary at 5 bits or fewer, hex otherwise. | A format change |

More on what they carry:

- **`set(id, key, value)`** sets a hand-set input (a `SwitchBank` signal) between clock edges via `sim.set()`. The clock stays put: the new cycle takes the current one's place in the list.
- **`version`** goes up whenever the current cycle is replaced: Step, Back, Reset, load and set. As part of a React key it replays the "updated" flash. `ComponentNode` also compares it to tell a new cycle from a re-render, so it knows which control chips pulse.
- **`records`** are the cycle records so far, the current cycle last (empty without an InstrMem).
- **`error`** says which action threw (Step, Reset or `set`) and gives its message. The error box offers Back or Reset, unless Reset is what failed. A failed action makes no cycle, so the Session is still on the same one. Back, load and a Reset that works clear it.
- **`canStep`** is false once the PC is past the last loaded instruction (`atProgramEnd`, below), and while `error` is set.
- **`changed`** is what changed on the last clock edge, drawn in lime: output ports, plus registers and memory words keyed `stateKey(id, index)` (e.g. `regs[8]`, `dmem[4]`).
- **`epoch`** goes up on `reset()` and `load()`. `SessionProvider` clears the pinned wire and the field pins when it does; clicking empty canvas clears them too.
- `useFieldTraces()` (`tracing/fieldLink.ts`) gives only the traces to draw, for the nodes and the canvas; `useFieldLink()` adds which tokens and registers are lit, which follows the canvas hover.

The Back button is disabled from `canBack`; Step from `canStep`. Reset is never disabled: at cycle 0 it gives cycle 0 again.

## Change tracking: `changes.ts`

Lime means "changed on the last clock edge". `changedSince(before, now)` compares the current cycle with the one before it in the `Session`'s list, and gives nothing at cycle 0. Because it always compares cycle N−1 with N, a cycle looks the same whether you stepped into it or came back to it.

Registers and memory are compared too: `stateEntries(id, state)` turns an array state into `id[i]` entries and a Map state into `id[address]` entries, so a word written for the first time counts as changed. The functions are pure and tested in `test/ui/session/changes.test.ts`.

## Cycle records: `cycleRecord.ts`

There is one **cycle record** per cycle in the `Session`'s list. It's worked out from the cycle once, on first use, and kept as long as the cycle is (`perCycle` in `session/perCycle.ts`). The current record feeds the program strip's focus; past records' effects tell the Registers panel which registers were written.

- **`cycleRecord(circuit, cycle)`** takes the record for a cycle *before* its clock edge: the PC, the instruction word and its tokens (`disassembleTokens`), and its **effect**, what the next Step does. Past the end of the program the tokens are `null`. Without an InstrMem it returns `undefined`, and the strip renders nothing.
- The effect is read from the inputs of the components that change on the edge, found without assuming ids: a register write when the RegFile's `regWrite` is 1 (with the load address if the DataMem's `memRead` is also 1), a store when `memWrite` is 1, and for `beq`, taken when the value into the PC's `d` isn't PC + 4. A `beq` has no effect when what addresses the InstrMem isn't a Register, since nothing can branch.
- **`formatEffect`** prints it in signed decimal with hex addresses: `$t3 ← 8 (mem[0x0])`, `mem[0x4] ← 3`, `taken → 0x18`, `$zero ← 6 (discarded)`.
- **`disassembleTokens(word)`** (`src/sim/tools/disassembler.ts`) splits the text into tokens tagged with the instruction field each comes from (`rs`, `rt`, `rd`, `imm`; `opcode`, plus `funct` for R-type mnemonics). The current instruction's tokens use them to link to the datapath (below).

## Linking the instruction to the datapath: `fieldTrace.ts`, `fieldLink.ts`

- **`traceFields(cycle, groups)`** computes several traces together, each a **key** (its token's first field) and the fields it starts from (the mnemonic is `opcode`, plus `funct` for R-type). It gives every traced port the set of keys reaching it. A trace starts at its fields' Slices (`sliceFor` finds them by bit range, fed by the InstrMem) and enters every input its outputs drive that is used this cycle. An output is traced when it depends on a traced input. It carries the keys of its traced *non-control* inputs, plus **`other`** if some non-control input it depends on isn't traced (or, with no non-control inputs, the keys of its traced control inputs). So a trace runs on through every component to where it's consumed on the clock edge: `rs` alone on an `add` goes through the ALU as `rs` + `other`, and `rs` and `rt` together go on as `rs` + `rt` with no `other`. Keys are recomputed from a component's inputs whenever they change (not only added to), so a combination that completes later replaces the `other` it was first given. "Depends on" is `dependencies()` in `tracing/activeWires.ts`, the same rules that decide what's active. An input is an **end** for each key that no traced output depending on it carries on (a clocked input, or a control input). Keys (`TraceKey`: a field or `other`) are listed in `KEY_ORDER`, so stripes are always in the same order. Results are kept with their cycle, one per combination of groups. `test/ui/tracing/fieldTrace.test.ts` checks the stopping points and the combinations.
- **`useFieldLink()`** traces the pinned fields plus the hovered one, together, and gives `labelled(keys)` (values are shown where a pinned key is) and `lit(key)`: whether a token is lit, either because its trace is shown or because the hovered wire, port or Slice is on it.
- **Hues:** each key has a CSS variable, `--trace-<key>` (`hue(key)`). `hueVars(keys)` puts the first hue in `--tc` for CSS to use, and for several keys a striped gradient (`--tc-stripes`, for chip borders) and a split ring (`--tc-ring`, for end markers). `stripes(keys)` gives the dash settings that draw a combined wire as alternating segments: a solid `base` in the first hue plus one dashed overlay per other key. `other` has no hue (`transparent`); when it's present there's no base, so its slots show the wire as it would look untraced. `withSelected(keys)` adds a lime `selected` stripe (before `other`) for a traced wire of the selected node.
- **`registers`** (from `useFieldLink()`) maps each register named by a lit `rs`/`rt`/`rd` token, read from the current word's bits, to those fields' keys; `RegistersSection` gives that register's chip (or hidden name) the hues with `hueVars`.
- **`InstrTokens`** renders the current instruction's tokens in the program strip's focus and the drum's middle row, each in its field's hue: hover to show, click to pin or unpin.
- **`InstrHex`** (same file) shows the current instruction's word in hex under its text. `useFieldLink().bitKeys` gives each of the 32 bits the key of the shown trace it belongs to (from `FIELD_BITS`); a lit digit is painted with a per-bit gradient clipped to the glyph, over a four-segment bit bar. `CycleRecord.word` holds the word.
- Drawing: `WireEdge` strokes a traced wire with `stripes()` (adding the `selected` stripe when its node is selected), and labels it with its value when a pinned key is on it; `ControlBreak` shows a traced control wire's full dashed path in its hue; `ComponentNode` gives traced chips `body-chip-trace` (and `trace-multi` for a combination), the Slice `node-traced` (whose CSS points the Slice drawing's `--s-accent` at the trace hue, so its callout takes it), and an end port's handle `trace-end` (a ring). `Canvas` draws traced wires last, so they stay on top.

## End of program: `program.ts`

- **`pcPort(circuit)`** finds the `InstrMem` and follows the wire into its `addr` input back to its driver, which is the PC's output (`pc.q` in MIPS). It doesn't assume the PC's id.
- **`atProgramEnd(circuit, cycle)`** is true when that PC value is past the highest loaded address (or nothing is loaded). Circuits without an InstrMem, like the stub, never end.
- **`regFileId`, `dataMemId`, `driverOf`** find components and wire sources without assuming ids. **`touchesMemory(circuit, cycle)`** is true while the DataMem's `memRead` or `memWrite` is 1.

## The canvas: `Canvas.tsx`

`toFlow(circuit)` (see [Nodes and Port Chips](Nodes%20and%20Port%20Chips.md)) turns the circuit into React Flow nodes and edges once. Nodes go into `useNodesState`, so React Flow can track positions as they're dragged and selection. Edges are marked not selectable; clicking one pins its value instead. The edge list is reordered so the selected node's wires come last (`selectedLast`), which draws them on top. Control edges are left out of what's passed to the router, since they're drawn as stubs.

| Interaction | Handled by | Effect |
|---|---|---|
| Click a node | `onSelectionChange` | Selects it; the Inspector shows it; its wires glow lime and draw above the others |
| Click empty canvas | `onPaneClick` + React Flow | Deselects, unpins |
| Click a wire | `onEdgeClick` | Pins its value tooltip (one pin at a time) |
| Hover a wire | `onEdgeMouseEnter`/`Leave` | Shows its value |
| Hover a port chip | the chip's `onMouseEnter` | Lights up its wires (`hoveredPort`) |
| Drag a node | React Flow | Moves it, snapped to the 16px grid; a drag must move at least 4px, so a click still selects |
| Zoom, fit | `<Controls>` | Built-in zoom buttons, bottom right |

Connecting, deleting and keyboard selection are switched off: the canvas can be rearranged (in Edit mode), not edited.

The canvas also renders:
- **`LayoutPanel`** (top left): **Copy layout** reads every node's current position and the current bend points and puts `layoutSource(circuit, positions, bends)` on the clipboard: the template's `layout: { nodes: { … }, wires: { … } }` block (`wires` only when a wire has bend points), with aligned columns and any `rotation` kept, ready to paste into `src/templates/`. **Reset layout** goes back to the open circuit's home (`OpenCircuit.home`): a template's layout in code, or an imported circuit's layout as imported. After a layout edit the canvas reports the whole layout through `onLayout`, and that is autosaved ([Sharing](../Decisions/Sharing.md)).
- **`JunctionDots`**: the fan-out dots computed by the router, drawn in canvas coordinates through React Flow's `ViewportPortal`.
- Everything inside a `RoutesContext` provider, so each wire can find its route. See [Wire Routing](Wire%20Routing.md).

## The Inspector: `Inspector.tsx`

Shows the selected component's id and registry type name, then a table of every port:
- **Outputs** show `cycle.get("id.port")`.
- **Inputs** show the value of the output that drives them (found from `circuit.wires`), in that output's format, or "unconnected".
- Clicking a value cycles its format, the same as clicking it on the canvas.
- If `cycle.inspect(id)` returns state, a State table follows: a number (the PC), a `Map` (memory, sorted by address) or an array (register file, as `$0`…`$31`), all in hex.

## Styling: `index.css` and a sheet per folder

`src/index.css` holds the theme tokens, the page layout, the header and the error box. Each UI folder has its own sheet: `panels/panels.css`, `canvas/canvas.css` (nodes, port chips, wire labels), `canvas/bodies/bodies.css` (the drawn bodies, `body-*` classes), `program/program.css`, `tracing/tracing.css` and `files/files.css`. `main.tsx` imports them in a fixed order, which the cascade relies on: tracing loads after canvas so a trace wins over the chip styles.

All colors and sizes are tokens on `:root`, copied by hand from the Figma mockup. The color roles from [UI](../Decisions/UI.md) are `--lime` (changed / primary action), `--amber` (control wires) and the `--wire` grays. Interface text and spacing are in `rem`, so the planned A−/A+ control only has to change the root font size. Things drawn on the canvas use `px`, because the canvas scales with its own zoom. Fonts are Inter and DM Mono from Google Fonts, falling back to system fonts offline.

**Themes.** Colors that appear at several opacities are tokens of bare channels (`--ink-rgb`, `--lime-rgb`, `--amber-rgb`, `--shadow-rgb`), used as `rgba(var(--ink-rgb), 0.16)`, so a theme redefines each base color once. The light theme is a `:root[data-theme="light"]` block of overrides. `src/ui/shared/theme.ts` sets the `data-theme` attribute before the first render, remembers the choice in localStorage (falling back to dark if storage is blocked), and gives `useTheme()`, which `Canvas` passes to React Flow's `colorMode`. A new color belongs in a token, or it won't change with the theme.

## Tests

The tests under `test/ui/` cover the pure logic, in folders that match `src/ui/`:

- `session/`: `changes.test.ts`, `cycleRecord.test.ts`, `mode.test.ts`, `program.test.ts`, `session.test.ts`
- `canvas/`: `bends.test.ts`, `defaultLayout.test.ts`, `dotGrid.test.ts`, `nodeLayout.test.ts`, `portGrid.test.ts`, `registry.test.ts`, `toFlow.test.ts`, and `routing/geometry.test.ts`, `routing/route.test.ts`
- `files/`: `autosave.test.ts`, `layout.test.ts`, `layoutSource.test.ts`
- `panels/`: `registers.test.ts`
- `shared/`: `format.test.ts`, `icon.test.ts`
- `tracing/`: `activeWires.test.ts`, `fieldTrace.test.ts`

The React components themselves are checked by driving the running app in a browser, not by unit tests. See [Testing](Testing.md).
