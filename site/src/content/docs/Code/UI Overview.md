---
title: "UI Overview"
---

`src/App.tsx` and `src/ui/`. Start here before working on the UI. This page gives the big picture: the few ideas the code is built on, what happens when you press Step or hover a wire, which file does what, and how to make the common changes. The detail is in three pages:

- [UI Architecture](UI%20Architecture.md): the screen, the `Session`'s hooks, field tracing, the canvas, the panels.
- [Nodes and Port Chips](Nodes%20and%20Port%20Chips.md): the visual registry, `toFlow`, node sizing, port chips, value formats, wires, the schematic drawings.
- [Wire Routing](Wire%20Routing.md): libavoid, junction dots, wire jumps.

The `Session`, which the UI reads, is a layer of its own: [Session](Session.md).

What the screen should do is decided in [UI](../Decisions/UI.md). These pages explain how the code does it.

## Four ideas

**1. The simulation lives outside React, in a Session that tells React when it changed.** The `Simulator` (`src/sim/`) turns one read-only `Cycle` into the next. A `Session` (`src/session/session.ts`), which `Workbench` creates once, keeps the open circuit and the list of cycles, the current one last. Each action (Step, Back, Reset, set, loading a program) changes the list and tells the Session's subscribers, so every component that calls `useCycle()` re-renders. A layout edit changes only the open circuit, so it re-renders only what reads the layout. Hover, pins and formats are in contexts of their own, so a hover re-renders only what reads hover. The UI changes the simulation only through those actions. It reads the current cycle with `cycle.get("id.port")` and `cycle.inspect(id)`.

**2. Values are read during render, not stored.** Components keep no sim values in their own state. Each render reads them from the current cycle. React state holds only choices the user makes in the UI: which wire is pinned, which chips are collapsed, display formats, which sections are open, which registers are shown. So there is no copy of the sim's values that can go stale.

**3. Per-cycle analyses are computed once per cycle and shared.** Several things depend on the whole circuit and the current cycle's values, and hundreds of wires and chips ask about them on every render. A cycle never changes, so each answer is computed once and can't go out of date:

| Analysis | File | Answers | Used by |
|---|---|---|---|
| Activity | `tracing/activeWires.ts` | Which inputs are used this cycle and which outputs feed them, worked back from the clock edge | Wire and chip colors (white when used, gray when not), drawings, traces |
| Field traces | `fieldTrace.ts` | Where each instruction field's value goes this cycle, and where it stops | Trace hues on wires, chips, Slices, registers and hex digits |
| Changes | `src/session/changes.ts` (via the `Session`) | Which ports, registers and memory words changed on the last clock edge | Lime highlighting |
| Cycle records | `src/session/cycleRecord.ts` (via the `Session`) | Each cycle's PC, instruction and effect | Program strip, the Registers panel's "written" list |

There is one history, the `Session`'s list of cycles. Changes and cycle records are worked out from it.

**4. How things look is decided in `src/ui/`, never in `src/sim/`.** The sim doesn't know about sides, icons or colors. Each component type gets its visual entry from `registry.ts`, keyed by type name. Types with a schematic drawing (mux, ALU, Slice, memories, Control, SwitchBank) also get a **drawn body** from `canvas/bodies/`. A test fails if any library type has no registry entry, so adding a sim component forces you to say how it's drawn ([Datamodel](../Decisions/Datamodel.md)).

## How the screen is built

```
main.tsx
└─ App                       holds the autosave, which says which circuit is open
   └─ Workbench              keyed by each opening, so switching circuits starts from scratch
      └─ <SessionProvider session={session}>   the Session, made once (Workbench keeps it in useState)
         ├─ header           Docs link (subtitle, DOCS_URL) · Circuit picker · Program picker · File menu (Import/Export) · A−/A+ · theme
         ├─ aside.panel      Inspector · RegistersSection · DataMemorySection   (StatePanel.tsx)
         ├─ main.canvas      <ReactFlowProvider><Canvas/></ReactFlowProvider> + error box, ProblemList
         │  └─ Canvas        React Flow + RoutesContext (libavoid routes)
         │     ├─ ComponentNode   one per component: port chips + body or drawing (bodyFor)
         │     └─ WireEdge        one per wire: routed path, labels, trace stripes
         │                        (control wires → ControlBreak stubs)
         └─ ProgramStrip     instruction cards + step controls + listing
                             (ClockStrip instead for a circuit with no InstrMem)
```

Everything below `Workbench` reads the sim through the hooks in `SessionContext.ts`: `useCycle()` for the current cycle, `useCircuit()`, `useLayout()` and `useProgram()` for the open circuit, `useSession()` for the actions. The one exception is the Inspector's selected node: `Canvas` reports it to `Workbench` through `onSelect`, and `Workbench` passes it to `Inspector` as a prop. React Flow keeps its own copy of the selection, which `WireEdge` reads from the React Flow store.

## What happens when you press Step

1. `StepControls` calls `step()` on the `Session` (`useSession()`).
2. `sim.step(cycle)` clocks every stateful component, settles the circuit and returns a new `Cycle`. If it throws (a misaligned `lw`, say), there is no new cycle: `error` is set, and the error box appears. Nothing else happens.
3. The `Session` adds the cycle to its list. `changed` becomes the difference between the last two cycles.
4. The new cycle's **cycle record** (PC, instruction tokens, what the next Step will do) is worked out and joins `records`.
5. `version` goes up, the `Session` tells its subscribers, and every `useCycle()` reader re-renders:
   - `ComponentNode` re-reads its port values. Changed chips flash lime: they are re-created with a key that includes `version`, which replays the CSS animation. Drawings redraw, for example the mux lever, the ALU's op and the instruction memory's drum rolling.
   - `WireEdge` asks `activeInputs()`, which recomputes activity once for this cycle, and recolors itself: white when used, faint gray when not, lime glow when its node is selected, trace hues when a trace is shown.
   - `useFieldLink()` recomputes any pinned traces for the new instruction. Pins name fields (`rs`), not tokens, so they stay pinned across steps.
   - `ProgramStrip` slides the new card in, tucks the old one behind it, and scrolls the listing to the PC.
   - The Registers and Data memory panels read the new cycle. Data memory opens itself the first time an `lw` or `sw` is the current instruction.
6. When the program ends (the PC is past the last loaded word), `canStep` becomes false and Step is disabled.

**Back** drops the last cycle, so the one before is current again, exactly as it was. `version` still goes up: it counts changes, not cycles. **Reset** and **loading a program** start the list over from cycle 0 and clear the pins and the error. **`set(id, key, value)`** (a SwitchBank switch) changes an input between clock edges. The new cycle takes the current one's place in the list.

## What happens when you point at something

Hover and pin state is shared through `SessionProvider`, so a wire, a chip, a token and a panel row can react to each other without knowing about each other. It is split by what changes it: `useCanvasHover()` (wire, port, node, pinned value) and `useTracedFields()` (the hovered and pinned tokens), with the setters in `useHoverActions()`. Nodes read traces through `useFieldTraces()`, so hovering a wire or a chip doesn't re-render them.

| You do | Sets | Who reacts |
|---|---|---|
| Hover a wire | `hovered` | That wire shows its value. A token whose trace includes the wire lights up. |
| Click a wire | `pinned` | That wire's value label stays, with a format toggle |
| Hover a port chip | `hoveredPort` | Every wire on that port is drawn thicker and brighter, junction dots too |
| Hover a node | `hoveredNode` | A traced Slice lights its token |
| Click a node | React Flow selection → `onSelect` | Inspector shows it. Its wires glow lime and are drawn last, on top. |
| Hover an instruction token | `fieldHover` | Its field's trace appears on the canvas, in the Registers panel and on the hex word |
| Click a token | `fieldPins` (toggle) | The trace stays and its wires show their values. Several can be pinned. |
| Click a chip's value or a wire label's toggle | `formats` via `cycleFormat(port)` | Every chip, wire and Inspector row for that **driving** port changes format together |
| Click empty canvas | `pinned = null`, `clearPins()` | Unpins the wire and every trace, and deselects |

## Colors

Colors carry meaning, and each meaning is a CSS token in `src/index.css` with a light-theme override:

| Color | Token | Means | Decided in |
|---|---|---|---|
| Lime | `--lime` | Changed on the last clock edge; the selected node's wires; the primary button | `changes.ts`, `Canvas`/`WireEdge` |
| White / gray | `--wire-active`, `--wire-faint` | Used this cycle / not used | `activeWires.ts` |
| Amber | `--amber`, `--control` | A control signal that is used and nonzero | `ControlBreak`, `ComponentNode`, drawings |
| Field hues | `--trace-opcode`, `-rs`, `-rt`, `-rd`, `-imm` | On that instruction field's trace | `fieldTrace.ts`, `fieldLink.ts` |

When a wire carries several traces, their hues alternate in stripes (`stripes()` in `fieldLink.ts`). The `other` key has no hue: on a combined wire it marks the part of the value that came from something untraced, and the wire shows its normal untraced color in that slot. A new color goes in a token, or it won't follow the theme.

## Which file does what

| Concern | Files |
|---|---|
| App shell, pickers, text size, theme | `App.tsx`, `shared/theme.ts`, `src/templates/index.ts` |
| The open circuit and its edits | `src/session/document.ts`, `src/session/edits.ts`, `src/session/layout.ts` |
| Opening, saving, file names | `files/autosave.ts`, `files/fileNames.ts`, `files/FileMenu.tsx` |
| Session ↔ React bridge | `src/session/session.ts` (the `Session`), `workbench/SessionContext.ts` (the hooks), `workbench/SessionProvider.tsx` |
| History for lime and for the strip | `src/session/changes.ts`, `src/session/cycleRecord.ts` |
| Finding parts without assuming ids | `src/session/program.ts` (`pcPort`, `regFileId`, `dataMemId`, `driverOf`, `atProgramEnd`, `touchesMemory`) |
| Circuit → React Flow | `canvas/toFlow.ts`, `canvas/registry.ts` |
| A node | `canvas/ComponentNode.tsx`, `canvas/UnreadableNode.tsx`, `canvas/nodeLayout.ts`, `canvas/portGrid.ts`, `shared/measure.ts`, `shared/format.ts`, `shared/ValueText.tsx`, `shared/Icon.tsx` |
| Schematic drawings | `canvas/bodies/`: `index.ts` (`bodyFor` and its table), `types.ts` (`BodyDef`, `BodyProps`), `shapeBodies.tsx` (mux, ALU, Slice), `memoryBodies.tsx`, `controlBody.tsx`, `switchBody.tsx`, `parts.tsx`, `bodies.css` |
| Which wires are in use | `tracing/activeWires.ts` |
| A wire | `canvas/WireEdge.tsx`, `canvas/ControlBreak.tsx`, `canvas/routing/` |
| Instruction ↔ datapath linking | `tracing/fieldTrace.ts` (the graph walk), `tracing/fieldLink.ts` (hover/pin → what to draw, hues), `tracing/InstrTokens.tsx` |
| A circuit that can't run | `panels/ProblemList.tsx` |
| Side panel | `panels/Inspector.tsx`, `panels/StatePanel.tsx`, `panels/registers.ts` |
| Program strip | `program/ProgramStrip.tsx`, `program/CardStack.tsx` (the instruction cards), `program/Listing.tsx` (the program listing) |
| Layout tools | `files/layoutSource.ts` (Copy layout), `canvas/Canvas.tsx` (`LayoutPanel`) |

The `.ts` files are pure logic with unit tests. The `.tsx` files render it.

## Common changes

**Show a new sim component type on the canvas.** Adding the type itself is in [Adding a Component](Adding%20a%20Component.md); on the UI side:
1. Add a `canvas/registry.ts` entry: `title`, `form` (`card` for a major unit, `pill` otherwise), `icon` for a card, and every port by side, in drawing order. `test/ui/canvas/registry.test.ts` fails until each port the type's `describe()` reports is placed exactly once.
2. If it is stateful, or its outputs ignore some inputs depending on values, add a `RULES` entry in `tracing/activeWires.ts`. Without one, the UI assumes every output depends on every input and nothing is consumed on the clock edge, so its wires won't be highlighted correctly and traces won't stop in the right place.
3. If its outputs are control signals, add the type to `CONTROL_SOURCES` in `registry.ts`. Its wires are then drawn broken (`ControlBreak`) and left out of routing.
4. If it holds state worth showing, check that `Inspector`'s `State` table shows it sensibly (a number, a Map or an array).

**Give a type its own drawing.** Write a `BodyDef` (see `BodyProps` and `BodyDef` in `canvas/bodies/types.ts`) and add it to `TABLE` in `canvas/bodies/index.ts`. Use `portY`/`portX` to line the drawing up with the handles, `isActive` and `isChanged` for colors, and `version` as a key to replay a flash. Following [UI](../Decisions/UI.md), a control input is shown *inside* the part it controls (the mux lever, the ALU's op, the Slice's bit range). Styles go in `canvas/bodies/bodies.css` as `body-*` classes.

**Add a circuit.** Write a `CircuitFile` in `src/templates/`, and add it to `templates` in `src/templates/index.ts` with its programs, or `[]`. A circuit without an InstrMem gets the clock strip instead of the program strip. The layout can start empty, `layout: { nodes: {} }`: components without a position are placed in a grid in circuit order (`canvas/defaultLayout.ts`). To lay it out, drag nodes on the canvas, click **Copy layout**, and paste the result over the template's `layout` block. Leave about 40px between columns so the router can keep wires apart.

**Add an edit.** Write it in `src/session/edits.ts` as a function that returns an `Edit`, and call it with `session.edit(…)`. It must leave the document it's given alone, keep the parts it doesn't change as the same objects, and return the same document when there's nothing to do. Add it to the list in `test/session/edits.test.ts`, which checks all three.

**Add UI state that several components share.** Hold it in `SessionProvider` and share it through a context in `SessionContext.ts`: an existing one if it changes on the same events, or a new one if it changes on its own, so readers of the others don't re-render with it. Setters go in `HoverActions` or a stable context of their own. If it shouldn't survive Reset or a program load, clear it where `SessionProvider` sees the `Session`'s `epoch` change, as the pins are.

**Add a panel section.** Use `Section` (state managed by the caller) or `SimpleSection` (manages its own) from `StatePanel.tsx`. Return `null` when the circuit has nothing to show, as `RegistersSection` and `DataMemorySection` do.

## Things that are easy to break

- **Sizes in TypeScript and CSS must match.** Node sizes are computed before render from character counts (`CHAR`, `CHIP_PAD`, `OUT` in `nodeLayout.ts`, `FONT` in `measure.ts`, the sizes in the drawings). If you change a font size or padding in `canvas/canvas.css` (or a drawing's in `bodies/bodies.css`), change the constant too. Comments on each side point at the other.
- **React Flow re-measures handles only when a node resizes.** `ComponentNode` watches `layoutNode`'s signature of every handle position and calls `useUpdateNodeInternals` when it changes. Keep new handle positions in that signature, or wires will end where the handle used to be.
- **Draw order is array order, not `zIndex`.** `Canvas` sorts edges: plain wires, then the selected node's wires, then traced wires. Giving an edge a `zIndex` would draw it above the nodes.
- **Interactive elements inside a node need `nodrag nopan`** and `e.stopPropagation()`, or a click also drags the node or reaches the pane (which unpins everything).
- **Remembering the previous render** (card motion in `CardStack`, the control chip pulse in `ComponentNode`, auto-opening Data memory) uses React's "store information from previous renders" pattern: state is set during render, not in an effect, so the change shows in the same frame.
- **Never change what a cycle gives you.** Cycles share their state with each other and with every analysis made from them. The types are read-only; don't cast them away.
- **Find parts by type, not by id.** `program.ts` finds the PC, RegFile and DataMem by type and wiring, so any circuit works. Don't hard-code `pc` or `regs`.

## Tests

The pure modules have unit tests in `test/ui/`, in the same folders as `src/ui/`: `workbench/mode`, `program/effectText`, `canvas/` (`registry`, `toFlow`, `nodeLayout`, `portGrid`, `defaultLayout`, `dotGrid`, `bends`, and `routing/`: geometry, and routing against the real libavoid build), `files/` (`autosave`, `fileNames`, `layoutSource`), `panels/registers`, `tracing/` (`activeWires`, `fieldTrace`), and `shared/` (`format`, `icon`). React components are checked by running the app in a browser. See [Testing](Testing.md).
