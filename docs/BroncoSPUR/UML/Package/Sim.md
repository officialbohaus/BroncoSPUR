# Sim packages

Inside `src/sim/`: the simulator, the component library and how it's generated, and the helpers the UI and templates borrow.

**Covers:** [src/sim/](../../../../src/sim) (all of it), [scripts/gen-components.ts](../../../../scripts/gen-components.ts), [scripts/components/](../../../../scripts/components), [scripts/new-component.ts](../../../../scripts/new-component.ts), [vite.config.ts](../../../../vite.config.ts)
**Checked against:** `3fecbd7`

```mermaid
flowchart LR
  subgraph sim["src/sim"]
    simulator["simulator.ts"]
    library["library.ts"]
    params["params.ts"]
    types["types.ts"]
    bits["bits.ts"]
    subgraph comps["components/"]
      index["index.ts<br/>(generated)"]
      files["Arithmetic/ Control/ Logic/<br/>State/ Wiring/<br/>one file per type"]
    end
    subgraph shared["shared/"]
      gates["gates.ts"]
      aluOps["aluOps.ts"]
      decode["decodeTables.ts"]
    end
    subgraph tools["tools/"]
      circuitFile["circuitFile.ts<br/>parseCircuit, circuitJson"]
      disasm["disassembler.ts"]
      builder["circuitBuilder.ts"]
    end
  end
  subgraph scripts["scripts/"]
    gen["gen-components.ts"]
    plugin["components/vitePlugin.ts"]
    generate["components/generate.ts"]
    newc["new-component.ts"]
  end
  ui["src/ui"]
  templates["src/templates"]
  ref[/"Component Reference.md"/]

  simulator --> library --> index --> files
  simulator --> params & bits
  files --> shared
  circuitFile --> simulator
  disasm --> decode & bits
  gen & plugin & newc --> generate
  generate --> params & types
  generate -. writes .-> index
  generate -. writes .-> ref
  ui --> simulator & library & types & circuitFile & disasm & bits
  templates --> types & aluOps
```

## Reading it

- `components/index.ts` is generated: one import per component file ([index.ts:1-3](../../../../src/sim/components/index.ts#L1-L3)). `npm run dev` keeps it current through the Vite plugin ([vite.config.ts:9](../../../../vite.config.ts#L9)), and `npm run gen:components` rewrites it by hand. The same generator writes the Component Reference doc, loading each component file to read its params and ports ([load.ts:6-7](../../../../scripts/components/load.ts#L6-L7)). Adding a type means adding a file and nothing else; see [[Code/Adding a Component|Adding a Component]].
- `library` is that index as a map from type name to factory ([library.ts:10](../../../../src/sim/library.ts#L10)). `describe` reads a type's ports without building a sim ([library.ts:18](../../../../src/sim/library.ts#L18)).
- `shared/` holds tables and helpers that more than one component uses: two-input gates, ALU op codes and MIPS decode tables. The UI's prototype bodies ([controlBody.tsx](../../../../src/ui/prototype/controlBody.tsx), [controlVisuals.tsx](../../../../src/ui/prototype/controlVisuals.tsx)) and the stub template ([stub.ts](../../../../src/templates/stub.ts)) also read them.
- `tools/` is for code outside the sim proper. `circuitFile` reads and writes circuit files ([circuitFile.ts:11-25](../../../../src/sim/tools/circuitFile.ts#L11-L25)), and `disassembler` turns instruction words into tokens for the UI. `circuitBuilder` imports nothing and nothing in `src/` imports it yet.
- The sim imports nothing from `src/ui` or `src/templates`.
