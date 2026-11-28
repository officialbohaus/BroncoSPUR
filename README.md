# BroncoSPUR

A browser-based datapath simulator for computer architecture courses. You step a MIPS single-cycle datapath one clock edge at a time and watch the values on every wire, the control signals, the registers and memory change, in the style of Patterson & Hennessy's diagrams.

It's a frontend-only app built with React, TypeScript and Vite. There's no backend.

## Status

**Target: a live demo on Wed Dec 2, 2026.** The demo is a fixed MIPS single-cycle preset that you can step forward and back through, but not edit. The instruction subset is `add sub and or slt lw sw beq addi`. An editor for building your own datapaths, an assembler and the other planned features come after Dec 2. See [Scope](docs/BroncoSPUR/Scope.md) and [Checkpoints](docs/BroncoSPUR/Checkpoints.md).

## Getting started

Requires a current Node.js LTS release (Vite 8 doesn't support older ones).

```sh
npm install
npm run dev        # start the app at http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Starts the dev server with hot reload |
| `npm test` | Runs the Vitest suite in watch mode (`npx vitest run` runs it once) |
| `npm run build` | Type-checks and builds to `dist/` |
| `npm run lint` | Runs ESLint |
| `npm run preview` | Serves the production build |
| `npm run docs:site` | Builds the project docs into one browsable page in `docs-site/` |

## How it fits together

The **simulator** and the **UI** are separate, and they meet at a small, written contract.

- **Circuits are plain JSON.** A circuit is `{ version, components, wires, layout }`: components by id and type, wires from an output port to an input port (`"pc.q" → "add.a"`), and node positions for the canvas. The simulator ignores `layout`.
- **The simulator** (`src/sim/`) builds a circuit from that JSON and settles it in dependency order. `step()` advances one clock edge, with every register committing at once. It keeps a history so `back()` can undo a step. The UI reads values with `get("alu.out")` and component state with `inspect("pc")`.
- **Components** are small factories (`src/sim/components/`) that declare their ports and an `evaluate` function, plus `clock` if they hold state. The `library` maps each type name to its factory.
- **The UI** renders the circuit with React Flow and drives the simulator through the API in [API Contract](docs/BroncoSPUR/API%20Contract.md).

```
src/
  sim/            simulator, components, bit helpers, types
  presets/        circuits with layout (currently a stub; the MIPS preset is next)
test/             Vitest tests, mirroring src/
docs/BroncoSPUR/  scope, schedule, API contract, decision notes (an Obsidian vault)
scripts/          docs site generator
```

## Documentation

The project docs live in [`docs/BroncoSPUR`](docs/BroncoSPUR). Good places to start:

- [Scope](docs/BroncoSPUR/Scope.md): what's in the Dec 2 demo and what comes later
- [API Contract](docs/BroncoSPUR/API%20Contract.md): the interface between the simulator and the UI
- [Decisions](docs/BroncoSPUR/Decisions/Overview.md): the settled design decisions, with the reasoning behind each
- [Components](docs/BroncoSPUR/Concepts/Components.md): how a component is defined and simulated

`npm run docs:site` turns the whole folder into one page with working links between notes.

## Team

- **Brad Borgholthaus:** simulator core, components, presets, assembler and disassembler
- **Piper:** UI, including the canvas, panels and visualization

## License

[MIT](LICENSE)
