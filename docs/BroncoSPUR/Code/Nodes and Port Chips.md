# Nodes and Port Chips

`src/ui/registry.ts`, `toFlow.ts`, `ComponentNode.tsx`, `WireEdge.tsx`, `format.ts`, `measure.ts`, `ValueText.tsx`, owned by Piper. How a circuit becomes boxes and wires on the canvas, and how values are shown on them. The rules are in [[Decisions/UI|UI]] ("Canvas" and "Wire values").

## The visual registry: `registry.ts`

How each component **type** is drawn lives here, keyed by the sim's type name, not in `ComponentDef`. This keeps the sim free of anything visual ([[Decisions/Datamodel|Datamodel]]).

```ts
Alu: { title: 'ALU', tier: 'card', icon: 'alu', ports: { left: ['a', 'b'], right: ['out', 'zero'], bottom: ['op'] } },
Slice: { title: 'Slice', tier: 'pill', ports: { left: ['in'], right: ['out'] },
         summary: p => `[${p.hi ?? (p.width ?? 32) - 1}:${p.lo ?? 0}]` },
```

| Field | Meaning |
|---|---|
| `title` | The node's heading (`ALU`, `Mux`). The subtitle is always the component's id. |
| `tier` | `card` for major units (PC register, memories, ALU, and later RegFile, Control): bigger, with an icon. `pill` for everything else. |
| `icon` | For cards: `register`, `memory`, `alu`, `cpu` or `regfile` (`Icon.tsx`) |
| `ports` | Every port, by side (`left`, `right`, `top`, `bottom`), in drawing order |
| `summary` | Optional text after the title, from the component's params: a Constant's value, a Slice's bit range |
| `showValues` | `false` hides values on the outputs, for Constants (the value is in the title) |

Also here: `isControlSource(type)` (true for `Control` and `AluControl`, whose output wires are drawn as control wires), `visualFor(type)` (throws on an unregistered type) and `sideOf(visual, port)`.

`test/ui/registry.test.ts` checks that **every library type has an entry** and that **each entry places exactly the ports `describe()` reports**, once each. Adding a sim component makes this fail until its entry is added, by design.

## Circuit to React Flow: `toFlow.ts`

`toFlow(circuit)` returns React Flow `nodes` and `edges`:

- **Nodes**: one per component, at its `layout.nodes` position (top-left corner, in canvas pixels). Its data carries the registry entry and the ports from `describe(type, params)`. A component with no layout entry is an error.
- **Edges**: one per wire. Handles are identified by **port name**, so a wire `pc.q → add.a` becomes `source: 'pc', sourceHandle: 'q', target: 'add', targetHandle: 'a'`.
- **An edge's id is its `to` port** (`add.a`). An input has exactly one driver, so this is unique, and it's the same key the layout format uses for wire bend points.
- **Edge data**: `from` (the driving port, what `sim.get()` reads), `width`, `control` (driven by a control source) and `signal` (the driving port's name, used for the control label).

## A node: `ComponentNode.tsx`

Each node renders its title, id and summary, an icon for cards, and one **port chip** per port.

### Port chips

A port chip is a small tab on the node's edge, sticking out 8px (`OUT`), with the port's React Flow handle at its tip, so wires meet the port and not the body.
- **Output chips** read `name │ value`. Clicking the **name** collapses the value; a collapsed chip keeps a hatched sliver after the divider so it's clear a value is folded away, and clicking the sliver expands it again. Clicking the **value** cycles hex → bin → dec for that port.
- **Input chips** show just the port name.
- Hovering a chip lights up its wires (see [[Code/UI Architecture|UI Architecture]], `hoveredPort`).
- A value that changed on the last clock edge is lime, including the hatch of a collapsed chip.

Which ports get a chip (`needsChip`): every input; every output on a card; outputs on a pill when there are values to show or more than one output on that side. In practice only a Constant's `out` is drawn as a bare handle.

Collapsed chips are kept in the node's own state, so they last until the page reloads.

### Sizing

Node size is computed before rendering, from the chips:
- Chip text is monospace, so a chip's width is (number of characters) × `CHAR` (6.1px at 10px) plus padding (`CHIP_PAD`), a divider (`DIVIDER`) and a value's measured width, or the collapsed sliver (`PEEK`).
- The node's padding on each side makes room for the widest chip on that side, minus the 8px that sticks out, plus `TEXT_GAP`.
- Ports sit at `(i + 1) / (n + 1)` of the side's length. The height grows so neighbouring ports are at least `PORT_GAP` apart, and further apart when stacked values make chips taller.
- Cards are at least 168 × 72px; pills at least 88 × 40px.

These constants must match `index.css` (`.port-chip-*` padding and the 8px offsets). Comments in both point at each other.

## Value formats: `format.ts`, `measure.ts`, `ValueText.tsx`

- **`formatValue(value, width, format)`**: hex is zero-padded with `_` every 4 digits (`0x0040_0008`); binary is zero-padded and grouped in 4s; decimal is signed for 16- and 32-bit values and unsigned otherwise. 1-bit values are a bare `0`/`1`.
- **`defaultFormat(width)`**: binary at 5 bits or fewer (register numbers, `shamt`), hex above. **`nextFormat`** cycles hex → bin → dec.
- **`formatStacked(value, width, format)`** splits long values onto right-aligned lines so a chip stays roughly the same size in every format: hex wider than 16 bits takes one line per 16 bits (`0x0040` / `0008`, at 8.5px); binary wider than 8 bits takes one line per byte (`0000 0000` ×4, at 7.5px). Everything else is one 10px line.
- **`measure(stacked)`** gives its size in pixels from the same font sizes, for node sizing. Those sizes must match `.value-normal`, `.value-hex` and `.value-bin` in `index.css`.
- **`ValueText`** draws the lines. Chips and wire labels both use it; the Inspector keeps values on one line, since the panel has room.

## A wire: `WireEdge.tsx`

Each wire is drawn along its route from the router (with wire jumps), or as a plain step edge until routing is ready ([[Code/Wire Routing|Wire Routing]]). On top of the path:

- **Data wires** are gray. Hovering or pinning shows a value label at the wire's midpoint; a pinned label has the format button. Lime when the value changed.
- **Control wires** (from `Control`/`AluControl`) are thin and amber, with an always-on `Signal = value` label, dimmed when the value is 0 ([[Decisions/Control Signals|Control Signals]]). None exist until the MIPS preset.
- **Lit wires**, when their output or input chip is hovered, are thicker and brighter, with no label.

## Tests

`test/ui/registry.test.ts`, `toFlow.test.ts` and `format.test.ts` cover the pure parts. The rendering was checked in a browser. See [[Code/Testing|Testing]].
