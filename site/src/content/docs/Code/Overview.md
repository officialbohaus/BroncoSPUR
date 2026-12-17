---
title: "Code overview"
sidebar:
  order: 0
---

How the code is organized, how data flows through it, and where to start reading. The design reasons live in [Decisions](../Decisions/Overview.md); the interface between the two halves is the [API Contract](../API%20Contract.md).

## Two halves and a seam

BroncoSPUR is a frontend-only React + TypeScript + Vite app. It has two halves that only meet at a small, written contract:

- **The simulator** (`src/sim/`) knows nothing about React or the screen. It turns circuit JSON into a running `Simulator` you can step, rewind and query.
- **The UI** (`src/ui/` and `src/App.tsx`) knows nothing about how components compute. It renders circuit JSON on a React Flow canvas and drives the `Simulator` through the API in the [API Contract](../API%20Contract.md).

The seam is the circuit file: `{ version, components, wires, layout }`. The simulator reads `components` and `wires` and ignores `layout`; the UI reads all of it.

```
                 src/templates/mips.ts  (CircuitFile: components, wires, layout)
                          │
          ┌───────────────┴────────────────┐
          ▼                                ▼
   new Simulator(circuit)            toFlow(circuit)
   src/sim/simulator.ts              src/ui/canvas/toFlow.ts
   ├─ library[type](params)          ├─ describe(type, params) ── ports, widths
   ├─ wires → driver map             ├─ visual registry ── sides, order, card or pill
   ├─ topological order              └─ nodes + edges for React Flow
   └─ settle()                                   │
          │                                      ▼
          │  step / back / reset         <Canvas>  ComponentNode, WireEdge
          │  get("alu.out")                      │
          │  inspect("pc")                       ├─ useWireRoutes ── libavoid routes
          └──────────────► Session ◄─────────────┘   junction dots, wire jumps
                           (each change re-renders what reads the cycle)
```

## Files

```
src/
  sim/
    simulator.ts        the Simulator class: build, settle, step, back, reset, load, get, inspect
    types.ts            Port, ComponentDef, ComponentInstance, Wire, Circuit, Layout, CircuitFile
    library.ts          type name → factory (the generated index); and describe()
    params.ts           the params a type declares; rejecting unknown ones
    bits.ts             mask, trunc, toSigned, bits: unsigned bit helpers
    components/         one file per component type, in category folders (see Adding a Component)
      index.ts          GENERATED: every type, its category, and the typed ComponentEntry
      Arithmetic/       Adder, Alu
      Control/          Control, AluControl, SwitchBank
      Logic/            Mux2, And, Or, Xor, Nand, Nor, Xnor, Not
      State/            Register, RegFile, InstrMem, DataMem
      Wiring/           Slice, SignExtend, ShiftLeft2, Constant
    shared/
      aluOps.ts         ALU_OP: the P&H 4-bit ALU codes
      decodeTables.ts   the MIPS decode tables, as plain data
      gates.ts          builds the two-input gates
    tools/
      disassembler.ts   instruction word → assembly text, for display
      circuitFile.ts    the circuit file format: write, parse and check
  templates/
    mips.ts             single-cycle MIPS (P&H 4.17 without jump) with its layout
    programs.ts         demo programs with their expected end state
    stub.ts             the PC incrementer: the small test circuit with its layout
    index.ts            the templates the header's circuit picker offers, with their programs
  ui/
    session/
      session.ts        the Session: owns the Simulator and its histories; step/back/reset/load/set
      SessionContext.ts the hooks: useSession, useCycle, useCanvasHover, useTracedFields, useHoverActions, useFormats
      SessionProvider.tsx provides the Session and the shared hover, pin and format state
      changes.ts        per-cycle snapshots: what changed on the last clock edge
      cycleRecord.ts    one cycle record per cycle: PC, instruction tokens, what Step will do
      program.ts        finds the PC, RegFile and DataMem; end of program; memory access
      mode.ts           Simulate and Edit modes
    canvas/
      Canvas.tsx        React Flow setup, interactions, layout panel, junction dots
      ComponentNode.tsx one node: card or pill, port chips with values
      nodeLayout.ts     a node's arithmetic: its chips (chipsFor), size and port places (layoutNode)
      WireEdge.tsx      one wire: routed path, jumps, labels, highlight
      ControlBreak.tsx  control wires drawn broken, as two amber stubs
      registry.ts       how each component type is drawn
      toFlow.ts         circuit → React Flow nodes and edges
      portGrid.ts       port spacing on the 16px grid
      dotGrid.ts        Edit mode's dot grid, visible at any zoom
      defaultLayout.ts  positions for components the layout leaves out
      bends.ts          hand-placed wire bend points
      bodies/           drawn node bodies per type (bodyFor): mux, ALU, slice, memories, Control, SwitchBank
      routing/
        route.ts        libavoid: nodes and ports in, routes out
        geometry.ts     paths, label points, junction dots, wire jumps
        useWireRoutes.ts the React hook that reroutes when geometry changes
    tracing/
      fieldTrace.ts     where each instruction field's value goes this cycle
      fieldLink.ts      hovered and pinned traces, hues and stripes
      activeWires.ts    which inputs are used this cycle (active vs dimmed wires)
      InstrTokens.tsx   the current instruction's linked tokens and its hex word
    program/
      ProgramStrip.tsx  the strip under the canvas: step controls, and the clock strip with no program
      CardStack.tsx     the current and previous instruction cards, and their motion
      Listing.tsx       every loaded instruction, with the PC marker
      cycleText.ts      a cycle number as the strip shows it
    panels/
      Inspector.tsx     the selected node's ports and state
      StatePanel.tsx    panel sections: Registers, Data memory
      registers.ts      which registers the Registers panel lists in full
    files/
      autosave.ts       the open circuit and its autosave
      FileMenu.tsx      Import and Export
      layout.ts         a layout written into a circuit; file names
      layoutSource.ts   Copy layout: positions → template source code
    shared/
      Icon.tsx          line icons (Lucide, and a hand-drawn ALU)
      format.ts         hex/bin/dec formatting, stacked (multi-line) values
      measure.ts        size of a formatted value, for node sizing
      ValueText.tsx     draws a stacked value
      theme.ts          dark or light theme, remembered across reloads
      cx.ts             a class list from parts, skipping the ones that are off
  App.tsx               header (circuit and program pickers, A−/A+, theme), side panel, canvas, error box
  index.css             theme tokens, page layout, header and errors; each ui/ folder has its own .css, loaded in main.tsx's order
test/                   mirrors src/ (test/sim, test/ui, test/templates)
site/                   the docs site (Starlight): these pages are in site/src/content/docs/
scripts/                component index, reference sheet and scaffold (gen-components.ts,
                        new-component.ts, components/); convert-wikilinks.mjs for old-style links
```

## Pages in this section

| Page | Covers |
|---|---|
| [Simulator](Simulator.md) | How a circuit is built, settled, stepped, rewound and reset; history; errors |
| [Adding a Component](Adding%20a%20Component.md) | How to add a component type: the file, its doc comment, the UI entry, and the generated index and reference behind it |
| [Component Reference](Component%20Reference.md) | Generated: every component type's params, defaults, ports and examples |
| [Component Library](Component%20Library.md) | What a component is, the library, `describe()`, param checking, the bit helpers and the types |
| [UI Overview](UI%20Overview.md) | Start here for the UI: the four ideas it's built on, what happens on Step and on hover, colors, the file map, recipes for common changes, pitfalls |
| [UI Architecture](UI%20Architecture.md) | App layout, the `Session` and its hooks, how the UI re-renders around a mutable sim, the canvas, the Inspector, change tracking, layout tools |
| [Nodes and Port Chips](Nodes%20and%20Port%20Chips.md) | The visual registry, `toFlow`, node sizing, port chips, value formats, wire edges |
| [Wire Routing](Wire%20Routing.md) | libavoid setup and why each setting is what it is, fan-out, junctions, wire jumps, performance |
| [Testing](Testing.md) | What each test file covers, the guard tests, and how to run them |

[Components](../Concepts/Components.md) is the long-form explanation of `ComponentDef`, factories and instances; read it before writing a component, then follow [Adding a Component](Adding%20a%20Component.md).

## Conventions

- **Imports** use the `#src/*` alias (defined under `imports` in `package.json`), with the `.ts` extension: `import { Simulator } from '#src/sim/simulator.ts'`. The [API Contract](../API%20Contract.md) also mentions `#sim/*`.
- **Values are unsigned numbers**, already truncated to their port's width. Anything signed (decimal display, `slt`) converts explicitly with `toSigned(v, width)`.
- **Ports are named `"componentId.portName"`** everywhere: wires, `get()`, the UI's format and change maps, and React Flow handles (handle id = port name). Component ids can't contain `.`.
- **The UI never mutates the sim's objects.** It calls `step`/`back`/`reset`/`load`, and reads through `get` and `inspect` (which returns copies).
- **Tests mirror `src/`**, one file per module, run with Vitest. See [Testing](Testing.md).
- **Decisions get written down.** When code settles something non-obvious (a libavoid option, a UI rule), the matching note under Decisions is updated in the same change.
- **A component's documentation lives in its file.** Each component's doc comment is the only place its summary, params, ports, examples and behavior are written: the required tags are in [Component Registration](../Decisions/Component%20Registration.md), and the tests enforce them. Don't describe individual components in hand-written pages; link to the generated [Component Reference](Component%20Reference.md) instead.
- **Generated files are never edited by hand.** `src/sim/components/index.ts` and `Code/Component Reference.md` say so at the top; change their source and run `npm run gen:components`. A test fails when either is out of date.
- **Docs are updated in the same change as the code.** A change to how something works updates its page under Code (and its decision, if one changes), so the docs never describe an older version.

## Running it

```sh
npm install
npm run dev          # http://localhost:5173
npx vitest run       # all tests once
npm run lint
npm run build        # type-check + production build (dist/, including libavoid.wasm)
npm install --prefix site   # once: the docs site's own dependencies
npm run docs:dev     # preview this documentation site with live reload
npm run docs:build   # build it into dist/docs; fails on a broken link or anchor between pages
npm run build:pages  # build + docs:build: what main publishes to GitHub Pages (docs at /BroncoSPUR/docs/)
npm run gen:components            # regenerate the component index and reference sheet
npm run new:component <Name> [Category]   # start a new component file
```
