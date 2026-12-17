---
title: "Sim packages"
---

Inside `src/sim/`: the simulator, the component library and how it's generated, and the helpers the UI and templates borrow. The overview shows the parts and who uses them; each section below opens one part up.

**Covers:** [src/sim/](../../../../../../src/sim) (all of it), [scripts/gen-components.ts](../../../../../../scripts/gen-components.ts), [scripts/components/](../../../../../../scripts/components), [scripts/new-component.ts](../../../../../../scripts/new-component.ts), [vite.config.ts](../../../../../../vite.config.ts)
**Checked against:** `c16ffa9`

## Overview

```mermaid
flowchart LR
  subgraph sim["src/sim"]
    core["Core<br/>simulator, library, params, types, bits"]
    comps["components/<br/>one file per type"]
    shared["shared/<br/>gates, aluOps, decodeTables"]
    tools["tools/<br/>circuitFile, disassembler, circuitBuilder"]
  end
  ui["src/ui"]
  templates["src/templates"]
  scripts["scripts/<br/>component generator"]

  ui --> core & tools
  templates --> core & shared
  core --> comps --> shared
  tools --> core & shared
  scripts --> core
  scripts -. writes .-> comps
```

- The sim imports nothing from `src/ui` or `src/templates`.
- `components/` is the only part that changes when a component type is added. The generator keeps its index current; see Components below.

## Core

```mermaid
flowchart LR
  simulator["simulator.ts"]
  library["library.ts"]
  params["params.ts"]
  types["types.ts"]
  bits["bits.ts"]
  index["components/index.ts<br/>(generated)"]

  simulator --> library --> index
  simulator --> params & bits
```

- `library` is the component index as a map from type name to factory ([library.ts:10](../../../../../../src/sim/library.ts#L10)). `describe` reads a type's ports without building a sim ([library.ts:18](../../../../../../src/sim/library.ts#L18)).
- `types.ts` holds the shapes everything shares; see [Sim Core Types](../Class/Sim%20Core%20Types.md). How `simulator.ts` uses `library` and `params` is drawn in [Build Simulator](../Sequence/Build%20Simulator.md).

## Components

The component files, and the generator that writes their index and the Component Reference doc.

```mermaid
flowchart LR
  subgraph comps["src/sim/components/"]
    index["index.ts<br/>(generated)"]
    files["Arithmetic/ Control/ Logic/<br/>State/ Wiring/<br/>one file per type"]
  end
  subgraph shared["src/sim/shared/"]
    gates["gates.ts"]
    aluOps["aluOps.ts"]
    decode["decodeTables.ts"]
  end
  subgraph scripts["scripts/"]
    gen["gen-components.ts"]
    plugin["components/vitePlugin.ts"]
    generate["components/generate.ts"]
    newc["new-component.ts"]
  end
  core["params.ts, types.ts"]
  ref[/"Component Reference.md"/]

  index --> files --> shared
  gen & plugin & newc --> generate
  generate --> core
  generate -. writes .-> index
  generate -. writes .-> ref
```

- `components/index.ts` is generated: one import per component file ([index.ts:1-3](../../../../../../src/sim/components/index.ts#L1-L3)). `npm run dev` keeps it current through the Vite plugin ([vite.config.ts:12](../../../../../../vite.config.ts#L12)), and `npm run gen:components` rewrites it by hand. The same generator writes the Component Reference doc, loading each component file to read its params and ports ([load.ts:6-7](../../../../../../scripts/components/load.ts#L6-L7)). Adding a type means adding a file and nothing else; see [Adding a Component](../../Code/Adding%20a%20Component.md).
- `shared/` holds tables and helpers that more than one component uses: two-input gates, ALU op codes and MIPS decode tables. The UI's prototype bodies ([controlBody.tsx](../../../../../../src/ui/prototype/controlBody.tsx), [controlVisuals.tsx](../../../../../../src/ui/prototype/controlVisuals.tsx)) and the stub template ([stub.ts](../../../../../../src/templates/stub.ts)) also read them.

## Tools

```mermaid
flowchart LR
  subgraph tools["src/sim/tools/"]
    circuitFile["circuitFile.ts<br/>parseCircuit, circuitJson"]
    disasm["disassembler.ts"]
    builder["circuitBuilder.ts"]
  end
  ui["src/ui"]
  simulator["simulator.ts"]
  bits["bits.ts"]
  decode["shared/decodeTables.ts"]

  ui --> circuitFile & disasm
  circuitFile --> simulator
  disasm --> decode & bits
```

- `tools/` is for code outside the sim proper. `circuitFile` reads and writes circuit files ([circuitFile.ts:11-25](../../../../../../src/sim/tools/circuitFile.ts#L11-L25)), and `disassembler` turns instruction words into tokens for the UI.
- `circuitBuilder` imports nothing and nothing in `src/` imports it yet.
