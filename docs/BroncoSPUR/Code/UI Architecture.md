# UI Architecture

`src/App.tsx` and `src/ui/`, owned by Piper. How the screen is put together, how React stays in step with a mutable simulator, and where each interaction is handled. The rules for what the screen does are in [[Decisions/UI|UI]]; this page is about how the code does it. Nodes and wires have their own pages: [[Code/Nodes and Port Chips|Nodes and Port Chips]] and [[Code/Wire Routing|Wire Routing]].

## The screen

`App.tsx` lays out a CSS grid: a header across the top, the side panel on the left (`--panel-width`, 18rem), and the canvas filling the rest. It currently loads the **stub** preset (`const circuit = stub`); the MIPS preset replaces it once it exists.

| Part | Where | What it does |
|---|---|---|
| Header | `App.tsx` | Brand mark and name, the circuit's name (becomes the program selector) |
| Side panel | `App.tsx` `Section`, `Inspector.tsx` | Collapsible sections; for now only the Inspector. PC/instruction, Registers and Data memory come with the MIPS components. |
| Canvas | `Canvas.tsx` | React Flow: nodes, wires, zoom controls, the layout panel, junction dots |
| Toolbar | `App.tsx` `Toolbar` | Back · Step · Reset, floating top right |
| Cycle chip | `App.tsx` | `Cycle 004`, bottom left |

`Section` keeps its open/closed state in React state, so it resets on reload, as the UI decision specifies.

## Keeping React in step with the sim: `SimContext`

The `Simulator` is an ordinary mutable object; React doesn't know when it changes. `src/ui/SimContext.ts` bridges the two:

- **`useSimulator(circuit)`** creates the `Simulator` once (`useState(() => new Simulator(circuit))`) and a `version` counter. Every action that changes the sim (`step`, `back`, `reset`) mutates it and then bumps `version`.
- The hook returns a **`SimView`** object that includes `version`. `App` provides it through `SimContext`, and every component that reads the sim calls `useSim()`. Because `version` changes, the context value changes, and everything reading it re-renders and calls `sim.get(...)` again.
- Components never hold on to sim values in their own state; they read them fresh on each render.

What `SimView` carries:

| Member | Purpose |
|---|---|
| `sim`, `circuit`, `version` | The simulator, the circuit file, the change counter |
| `step()`, `back()`, `reset()` | Drive the sim, update change tracking, bump `version`. `back()` checks `canBack` first. `reset()` also clears the pinned wire. |
| `canStep` | False once the PC is past the last loaded instruction (`atProgramEnd`, below) |
| `pinned` / `setPinned` | The wire whose value tooltip is pinned (an edge id) |
| `hovered` / `setHovered` | The wire under the mouse |
| `hoveredPort` / `setHoveredPort` | The port chip under the mouse, whose wires light up |
| `formatOf(port, width)`, `cycleFormat(port, width)` | The display format per **driving** port, shared by its chip, all its wires and the Inspector. Defaults to binary at 5 bits or fewer, hex otherwise. |
| `changed` | The set of output ports whose value changed on the last clock edge, drawn in lime |

The Back button is disabled from `sim.canBack`; Step from `canStep`. Reset is never disabled, since `reset()` is a no-op at cycle 0.

## Change tracking: `changes.ts`

Lime means "changed on the last clock edge". To know that, the UI keeps one **snapshot** of every output port's value per cycle:

- On creation: one snapshot of cycle 0.
- `step()`: push a snapshot of the new cycle (`pushSnapshot`, capped at `HISTORY_SIZE + 1` entries, since older ones can never be compared again).
- `back()`: pop the last one (`popSnapshot`).
- `reset()`: start over with a fresh cycle-0 snapshot.

`changedPorts(history)` compares the last two snapshots. Because it always compares cycle N−1 with N, a cycle looks the same whether you stepped into it or came back to it. The functions are pure and tested in `test/ui/changes.test.ts`. Registers and memory contents will be tracked the same way once `RegFile` and `DataMem` exist, by snapshotting `inspect()`.

## End of program: `program.ts`

- **`pcPort(circuit)`** finds the `InstrMem` and follows the wire into its `addr` input back to its driver, which is the PC's output (`pc.q` in MIPS). It doesn't assume the PC's id.
- **`atProgramEnd(circuit, sim)`** is true when that PC value is past the highest loaded address (or nothing is loaded). Circuits without an InstrMem, like the stub, never end.

## The canvas: `Canvas.tsx`

`toFlow(circuit)` (see [[Code/Nodes and Port Chips|Nodes and Port Chips]]) turns the circuit into React Flow nodes and edges once. Nodes go into `useNodesState`, so React Flow can track positions as they're dragged and selection. Edges are marked not selectable; clicking one pins its value instead.

| Interaction | Handled by | Effect |
|---|---|---|
| Click a node | `onSelectionChange` | Selects it; the Inspector shows it |
| Click empty canvas | `onPaneClick` + React Flow | Deselects, unpins |
| Click a wire | `onEdgeClick` | Pins its value tooltip (one pin at a time) |
| Hover a wire | `onEdgeMouseEnter`/`Leave` | Shows its value |
| Hover a port chip | the chip's `onMouseEnter` | Lights up its wires (`hoveredPort`) |
| Drag a node | React Flow | Moves it, snapped to the 16px grid; a drag must move at least 4px, so a click still selects |
| Zoom, fit | `<Controls>` | Built-in zoom buttons, bottom right |

Connecting, deleting and keyboard selection are switched off: the Dec 2 canvas can be rearranged, not edited.

The canvas also renders:
- **`LayoutPanel`** (top left): **Copy layout** reads every node's current position and puts `layoutSource(circuit, positions)` on the clipboard: the preset's `layout: { nodes: { … } }` block, with aligned columns and any `rotation` kept, ready to paste into `src/presets/`. **Reset layout** puts the preset's positions back. Dragged positions aren't saved; a reload restores the preset's.
- **`JunctionDots`**: the fan-out dots computed by the router, drawn in canvas coordinates through React Flow's `ViewportPortal`.
- Everything inside a `RoutesContext` provider, so each wire can find its route. See [[Code/Wire Routing|Wire Routing]].

## The Inspector: `Inspector.tsx`

Shows the selected component's registry title and id, then a table of every port:
- **Outputs** show `sim.get("id.port")`.
- **Inputs** show the value of the output that drives them (found from `circuit.wires`), in that output's format, or "unconnected".
- Clicking a value cycles its format, the same as clicking it on the canvas.
- If `sim.inspect(id)` returns state, a State table follows: a number (the PC), a `Map` (memory, sorted by address) or an array (register file, as `$0`…`$31`), all in hex.

## Styling: `index.css`

All colors and sizes are tokens on `:root`, copied by hand from the Figma mockup. The color roles from [[Decisions/UI|UI]] are `--lime` (changed / primary action), `--amber` (control wires) and the `--wire` grays. Interface text and spacing are in `rem`, so the planned A−/A+ control only has to change the root font size. Things drawn on the canvas use `px`, because the canvas scales with its own zoom. Fonts are Inter and DM Mono from Google Fonts, falling back to system fonts offline.

## Tests

`test/ui/changes.test.ts`, `program.test.ts`, `layoutSource.test.ts`, `format.test.ts`, `toFlow.test.ts` and `registry.test.ts` cover the pure logic. The React components themselves are checked by driving the running app in a browser, not by unit tests. See [[Code/Testing|Testing]].
