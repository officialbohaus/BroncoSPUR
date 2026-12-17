# BroncoSPUR

A browser-based tool for building datapaths and watching them run, made for computer architecture courses. You wire up registers, an ALU, muxes and memories, load a program, and step it one clock edge at a time while every wire, control signal, register and memory location shows its value, in the style of Patterson & Hennessy's diagrams. It comes with presets, starting with the MIPS single-cycle datapath, so you can study a working design before changing it or building your own. Where it's heading is in the [Vision](docs/BroncoSPUR/Vision.md); what's being worked on is on the [Roadmap](https://github.com/users/officialbohaus/projects/3).

Simulator: https://officialbohaus.github.io/BroncoSPUR/
Docs: https://officialbohaus.github.io/BroncoSPUR/docs/


## Getting started

Requires the Node.js version pinned in `.nvmrc` (the current LTS release); `npm install` warns on any other major version.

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
  sim/            simulator, component library, types and bit helpers
    components/   one file per component type, by category
    shared/       decode tables, ALU ops, gate helpers
    tools/        reading and writing circuit files, the disassembler
  templates/      circuits with layout: the stub and the MIPS datapath
  ui/             the React app, by feature
    canvas/       nodes, wires, routing and component bodies
    session/      the running circuit: step, back, reset, history
    panels/       state panel and Inspector
    program/      the program listing and instruction cards
    tracing/      which fields and wires the current instruction uses
    files/        open, save, autosave and layout
    shared/       value formatting, icons, theme, text measuring
test/             Vitest tests, mirroring src/
docs/BroncoSPUR/  vision, API contract, decisions, code guides, UML (an Obsidian vault)
scripts/          component index generator, new-component command, docs site
```

## Documentation

The project docs live in [`docs/BroncoSPUR`](docs/BroncoSPUR). Good places to start:

- [Vision](docs/BroncoSPUR/Vision.md): what BroncoSPUR is becoming, who it's for and the ideas behind it
- [Code overview](docs/BroncoSPUR/Code/Overview.md): how the code is organized and where to start reading
- [API Contract](docs/BroncoSPUR/API%20Contract.md): the interface between the simulator and the UI
- [Decisions](docs/BroncoSPUR/Decisions/Overview.md): the settled design decisions, with the reasoning behind each
- [Glossary](docs/BroncoSPUR/Glossary.md): terms with a specific meaning in BroncoSPUR, such as revision and live edit
- [Components](docs/BroncoSPUR/Concepts/Components.md): how a component is defined and simulated

`npm run docs:site` turns the whole folder into one page with working links between notes.

## Contributing

Contributions are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers setup, how work is tracked on the [Roadmap](https://github.com/users/officialbohaus/projects/3), and how to go from an issue to a merged pull request. Good first issues are labelled [`good first issue`](https://github.com/officialbohaus/BroncoSPUR/labels/good%20first%20issue); questions go to [Discussions](https://github.com/officialbohaus/BroncoSPUR/discussions/categories/q-a).

## Team

- **Brad Borgholthaus:** maintainer. He reviews and merges every change.

The project began as a course project; who built what back then is in [History](docs/BroncoSPUR/History/Overview.md).

## License

[MIT](LICENSE). Third-party code, such as the Lucide icons, keeps its own license: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
