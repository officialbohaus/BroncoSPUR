---
title: "Nodes and Port Chips"
---

`src/ui/canvas/` (`registry.ts`, `toFlow.ts`, `ComponentNode.tsx`, `nodeLayout.ts`, `WireEdge.tsx`, `portGrid.ts` and `bodies/`) and `src/ui/shared/` (`format.ts`, `measure.ts`, `ValueText.tsx`). How a circuit becomes boxes and wires on the canvas, and how values are shown on them. The rules are in [UI](../Decisions/UI.md) ("Canvas", "Wire values" and "Schematic visuals").

## The visual registry: `registry.ts`

How each component **type** is drawn lives here, keyed by the sim's type name, not in `ComponentDef`. This keeps the sim free of anything visual ([Datamodel](../Decisions/Datamodel.md)).

```ts
Alu: { title: 'ALU', form: 'card', icon: 'alu', ports: { left: ['a', 'b'], right: ['out', 'zero'], bottom: ['op'] } },
Slice: { title: 'Slice', form: 'pill', ports: { left: ['in'], right: ['out'] },
         summary: p => `[${p.hi ?? (p.width ?? 32) - 1}:${p.lo ?? 0}]` },
```

| Field | Meaning |
|---|---|
| `title` | The type name (`ALU`, `Mux`), shown as the node's subtitle. The title is always the component's name, or its id when it has none (`nameOf`). |
| `form` | `card` for major units (PC register, memories, ALU, and later RegFile, Control): bigger, with an icon. `pill` for everything else. |
| `icon` | For cards: `register`, `memory`, `alu`, `cpu` or `regfile` (`Icon.tsx`) |
| `ports` | Every port, by side (`left`, `right`, `top`, `bottom`), in drawing order. A function of the params when the ports depend on them (a `SwitchBank`'s signals); read it with `portsOf(visual, params)`. |
| `summary` | Optional text after the title, from the component's params: a Constant's value, a Slice's bit range |
| `showValues` | `false` hides values on the outputs, for Constants (the value is in the title) |

Also here: `isControlSource(type)` (true for `Control`, `AluControl` and `SwitchBank`, whose output wires are drawn as control wires), `visualFor(type)` (throws on an unregistered type) and `portsOf(visual, params)`.

`test/ui/canvas/registry.test.ts` checks that **every library type has an entry** and that **each entry places exactly the ports `describe()` reports**, once each. Adding a sim component makes this fail until its entry is added, by design.

## Circuit to React Flow: `toFlow.ts`

`toNodes(circuit, layout)` and `toEdges(circuit)` make React Flow's nodes and edges. They're apart so that moving a component makes no new edges. When the layout changes, `Canvas` moves the nodes it has to `positionsOf(circuit, layout)`, which keeps what React Flow measured and what's selected.

- **Nodes**: one per component, at its `layout.nodes` position (top-left corner, in canvas pixels). Its data carries the registry entry and the ports from `tryDescribe(component)`. A component with no layout entry is placed by `placeUnpositioned` (`defaultLayout.ts`): in circuit order, in rows of a near-square grid of 384 × 256px cells, below any positioned components. So a new circuit can start with `layout: { nodes: {} }`. A component that can't be read (an unknown type, or wrong params) gets an `unreadable` node, drawn by `UnreadableNode.tsx` as a dashed box, `zz: Nope?`, with a bare handle for each port its wires name.
- **Edges**: one per wire. Handles are identified by **port name**, so a wire `pc.q → add.a` becomes `source: 'pc', sourceHandle: 'q', target: 'add', targetHandle: 'a'`.
- **An edge's id is its `to` port** (`add.a`). An input has exactly one driver, so this is unique, and it's the same key the layout format uses for wire bend points.
- **Edge data**: `from` (the driving port, what `cycle.get()` reads), `width`, `control` (driven by a control source) and `signal` (the driving port's name, used for the control label).

## A node: `ComponentNode.tsx`

Each node renders its name (or its id when it has none), type and summary, an icon for cards, and one **port chip** per port. The arithmetic is worked out before render in `nodeLayout.ts`, which is pure and has no React: `chipsFor` decides the chips from the current cycle (read through a `ChipReads` of small functions: `inputOf` for an input's value, `valueOf` for an output's, and `driverOf` for the output an input takes its format, changed state and control status from), and `layoutNode` turns them into the node's size, padding and every port's place. `ComponentNode` holds the hooks and the markup. The size rules are tested in `test/ui/canvas/nodeLayout.test.ts`.

### Port chips

A port chip is a small tab on the node's edge, sticking out 8px (`OUT`), with the port's React Flow handle at its tip, so wires meet the port and not the body.
- **Output chips** read `name │ value`. Clicking the **name** collapses the value; a collapsed chip keeps a hatched sliver after the divider so it's clear a value is folded away, and clicking the sliver expands it again. Clicking the **value** cycles hex → bin → dec for that port.
- **Input chips** also have a value, mirrored (`value │ name`) and collapsed by default; clicking the name opens it.
- **Control chips** (schematic visuals): an input driven by a control source (`Control`, `AluControl`, `SwitchBank`) is the entry point of its broken control wire. Its label is the signal's name, its value is always shown and can't be cycled, and it's amber only while the signal is used and nonzero (see "Schematic visuals" below).
- Hovering a chip lights up its wires (see [UI Architecture](UI%20Architecture.md), `hoveredPort`).
- A value that changed on the last clock edge is lime, including the hatch of a collapsed chip. In the schematic visuals it flashes lime and fades: the chip is re-created with a React key built from the Session's `version`, so the CSS animation replays on every step.

Which ports get a chip (`needsChip` in `chipsFor`): every input; every output on a card; outputs on a pill when there are values to show or more than one output on that side. In practice only a Constant's `out` is drawn as a bare handle.

Collapsed chips are kept in the node's own state, so they last until the page reloads.

### Sizing

Node size is computed before rendering, from the chips (`layoutNode`):
- Chip text is monospace, so a chip's width is (number of characters) × `CHAR` (6.1px at 10px) plus padding (`CHIP_PAD`), a divider (`DIVIDER`) and a value's measured width, or the collapsed sliver (`PEEK`).
- The node's padding on each side makes room for the widest chip on that side, minus the 8px that sticks out, plus `TEXT_GAP`.
- **Ports sit on the 16px canvas grid** (`portGrid.ts`). `portPitch(n, need)` spaces the ports on a side a whole number of grid units apart, at least `PORT_GAP` (or the chip height for stacked values), and an even number of grid units when `n` is even, since the offsets are then half-pitches. `portOffset(i, n, pitch)` centres them on the side. `snapSpan` rounds heights and minimum widths up to 32px, so the centre line is itself on the grid. Top and bottom ports centre on `gridCentre(width)`, the grid line nearest the middle of the measured width. Nodes are placed on the grid, so every port is too, and aligned ports give straight wires.
- Cards are at least 168 × 64px; pills at least 88 × 32px.

**Re-measuring handles.** React Flow only re-measures a node's handles when the node resizes. A handle can move without a resize (a chip collapsing, an inset handle), which would leave wires ending at the old spot, so `layoutNode` builds a signature of every handle's position (`handleKey`), and `ComponentNode` calls `useUpdateNodeInternals` when it changes. It skips the first render: React Flow measures new nodes itself, and the initial `fitView` waits on that.

These constants must match `src/ui/canvas/canvas.css` (`.port-chip-*` padding and the 8px offsets). Comments in both point at each other.

## Value formats: `format.ts`, `measure.ts`, `ValueText.tsx`

- **`formatValue(value, width, format)`**: hex is zero-padded with `_` every 4 digits (`0x0040_0008`); binary is zero-padded and grouped in 4s; decimal is signed for 16- and 32-bit values and unsigned otherwise. 1-bit values are a bare `0`/`1`.
- **`defaultFormat(width)`**: binary at 5 bits or fewer (register numbers, `shamt`), hex above. **`nextFormat`** cycles hex → bin → dec.
- **`formatStacked(value, width, format)`** splits long values onto right-aligned lines so a chip stays roughly the same size in every format: hex wider than 16 bits takes one line per 16 bits (`0x0040` / `0008`, at 8.5px); binary wider than 8 bits takes one line per byte (`0000 0000` ×4, at 7.5px). Everything else is one 10px line.
- **`measure(stacked)`** gives its size in pixels from the same font sizes, for node sizing. Those sizes must match `.value-normal`, `.value-hex` and `.value-bin` in `canvas.css`.
- **`ValueText`** draws the lines. Chips and wire labels both use it; the Inspector keeps values on one line, since the panel has room.

## A wire: `WireEdge.tsx`

Each wire is drawn along its route from the router (with wire jumps), or as a plain step edge until routing is ready ([Wire Routing](Wire%20Routing.md)). On top of the path:

- **Data wires** are gray. Hovering or pinning shows a value label at the wire's midpoint; a pinned label has the format button. Lime when the value changed.
- **Lit wires**, when their output or input chip is hovered, are thicker and brighter, with no label.
- **Selected node's wires** are lime with a faint glow. `WireEdge` reads the selection from React Flow's store, and `Canvas` puts those edges last in the edge list, since edges draw in array order: they end up above the other wires without being raised above nodes, which a `zIndex` would do.
- **Schematic visuals:** data wires are white when active and faint gray otherwise (`activeInputs`). Control wires are drawn by `ControlBreak` as two stubs with break marks, plus the dashed full path when lit or the node is selected.

## Schematic visuals: `canvas/bodies/`

The schematic look (the rules are in [UI](../Decisions/UI.md), "Schematic visuals") is built as **drawn bodies**: a per-type drawing that replaces a node's default body. It started as variant C of three on the `control-visuals` branch; the other variants and the switcher were removed, and that branch keeps the prototype.

| File | Role |
|---|---|
| `index.ts` | `bodyFor(type)` and the table of drawn types (`TABLE`) |
| `types.ts` | The `BodyDef` and `BodyProps` types |
| `shapeBodies.tsx` | The Mux, ALU and Slice drawings |
| `memoryBodies.tsx` | RegFile, InstrMem and DataMem contents |
| `controlBody.tsx` | Control as a microcode word over its bottom ports |
| `switchBody.tsx` | SwitchBank as a row of switches beside its output ports; clicking one calls the Session's `set()` (`useSession()`) |
| `parts.tsx` | Small components the bodies share (cell values, titles, rows, the component's name) |
| `bodies.css` | All `body-*` styles, the lime flash and amber pulse animations, reduced-motion fallbacks; `main.tsx` loads it last, after the other sheets |

Two related pieces live elsewhere: `tracing/activeWires.ts` works out which inputs are used this cycle, backwards from the clock edge, and `canvas/ControlBreak.tsx` draws a control wire as two stubs with break marks.

**A `BodyDef`** gives the body's minimum `size` and a `Body` component, and may override how `ComponentNode` lays the node out:

| Field | Effect |
|---|---|
| `labels` | Display names for port chips (a mux's `a`/`b` as `0`/`1`) |
| `ports` | Port placement instead of the registry's (Control's outputs on the bottom) |
| `bareChips`, `bareSides` | Bare handles with no chips, on every side or only some |
| `handleInset`, `padX` | Where bare handles sit, to land on a drawn shape's edge, and the padding beside the body |
| `fixedHeight`, `portY` | An exact node height and port line (the 48px slice, ports at y = 32) |
| `className` | Swaps the node's outline for a drawn shape (`body-shape-mux`, `body-shape-alu`, `body-shape-slice`) |
| `startCollapsed` | Whether a collapsible body starts collapsed |

`Body` receives `BodyProps`: the input values, port positions (`portY`, `portX`) and the body's box so drawings line up with the handles, the component's state (`cycle.inspect`), `isChanged` and `isActive` for coloring, and `version` for replaying animations.

**`activeWires.ts`** has a `RULES` table by type: `clock` lists the inputs consumed on the clock edge (Register's `d`; RegFile's write inputs only while `regWrite` is 1; DataMem's while `memWrite` is 1) and `deps` the inputs an output depends on given this cycle's values (a mux's `sel` and its selected input; an AND with a 0 input needs only that one; AluControl's `funct` only when `ALUOp` is `10`). A type with no `deps` uses every input. `activity()` starts from the clock roots and walks back through drivers, returning the used inputs and live outputs, worked out once per cycle and kept with it (`perCycle`). A new stateful type needs a rule here; see [UI](../Decisions/UI.md), "Arbitrary control sources", item 7.

**Control chip animation.** `ComponentNode` keeps the previous step's control chip states (`lit:value`) with React's "state from previous renders" pattern. Becoming lit or dim is a CSS transition; a new value while lit both before and after re-creates the chip with a `pulse${version}` key so the flare animation plays.

## Tests

`test/ui/canvas/registry.test.ts`, `test/ui/canvas/toFlow.test.ts`, `test/ui/shared/format.test.ts` and `test/ui/canvas/portGrid.test.ts` cover the pure parts. The rendering was checked in a browser. See [Testing](Testing.md).
