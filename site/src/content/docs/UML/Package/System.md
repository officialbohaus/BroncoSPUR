---
title: "System packages"
---

What depends on what across the whole app: the sim, the UI, the templates and the outside libraries. Read it to see the seams: the UI builds and drives its running `Simulator` only through `SimContext`, and libavoid stays inside `ui/routing`.

**Covers:** [App.tsx](../../../../../../src/App.tsx), [src/ui/](../../../../../../src/ui) (top-level modules and `routing/`), [src/sim/](../../../../../../src/sim) (`simulator`, `library`, `types`, `components/`, `tools/`, `bits`), [src/templates/](../../../../../../src/templates)
**Checked against:** `3fecbd7`

```mermaid
flowchart LR
  app["App.tsx"]
  subgraph ui["src/ui"]
    SimContext["SimContext.ts<br/>useSimulator → SimView"]
    Canvas["Canvas.tsx"]
    toFlow["toFlow.ts"]
    registry["registry.ts<br/>Visual per type"]
    autosave["autosave.ts<br/>Store"]
    circuitFile["circuitFile.ts"]
    subgraph routing["routing/"]
      useWireRoutes["useWireRoutes.ts"]
      route["route.ts"]
    end
  end
  subgraph sim["src/sim"]
    Simulator["simulator.ts<br/>Simulator"]
    library["library.ts"]
    types["types.ts"]
    components["components/*<br/>(generated index)"]
    helpers["tools/ and bits.ts<br/>circuitFile, disassembler"]
  end
  templates["src/templates"]
  xyflow[["@xyflow/react"]]
  libavoid[["libavoid-js"]]
  storage[("localStorage")]

  app --> SimContext & Canvas & autosave & templates
  SimContext --> Simulator & library
  Canvas --> toFlow & useWireRoutes & circuitFile
  toFlow --> registry & library
  useWireRoutes --> route --> libavoid
  Canvas --> xyflow
  autosave --> storage
  Simulator --> library --> components
  templates --> types
  ui -. helpers .-> helpers
```

## Reading it

- An arrow is an import. Only the imports that cross a module boundary are drawn; leaf helpers (`format`, `theme`, `geometry` and the like) are left out.
- The UI also uses sim helpers directly (dotted arrow): `tools/circuitFile` to import, export and autosave circuits, `tools/disassembler` for instruction text, and `bits` for signed values. Several modules name `Simulator` as a type. The sim's insides are in [Sim](Sim.md).
- The sim imports nothing from the UI. [simulator.ts:1-4](../../../../../../src/sim/simulator.ts#L1-L4) reaches only `bits`, `library`, `params` and `types`.
- The UI builds its `Simulator` in one place, [`useSimulator` in SimContext.ts:108](../../../../../../src/ui/SimContext.ts#L108). The rest of the UI reads it through `SimView` ([SimContext.ts:20](../../../../../../src/ui/SimContext.ts#L20)).
- `library` is the generated index of `components/` ([library.ts:10](../../../../../../src/sim/library.ts#L10)), so adding a component type doesn't touch this diagram.
- `toFlow` asks `library.describe` for ports and `registry` for how to draw them ([toFlow.ts](../../../../../../src/ui/toFlow.ts)).
