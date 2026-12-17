---
title: "UI core types"
---

The shapes UI code passes around: the open circuit and its autosave, the simulator view every panel reads, the per-cycle records, and what each canvas node and wire carries. The overview shows the three groups and how they meet; each section below draws one group's types.

**Covers:** [SimContext.ts `SimView`](../../../../../../src/ui/SimContext.ts#L20), [autosave.ts `OpenCircuit`, `Store`](../../../../../../src/ui/autosave.ts#L21), [registry.ts `Visual`](../../../../../../src/ui/registry.ts#L16), [toFlow.ts `ComponentData`, `WireData`](../../../../../../src/ui/toFlow.ts#L8-L36), [cycleRecord.ts](../../../../../../src/ui/cycleRecord.ts#L14-L32), [changes.ts `Snapshot`](../../../../../../src/ui/changes.ts#L7), [templates `Template`](../../../../../../src/templates/index.ts#L10)
**Checked against:** `c16ffa9`

## Overview

```mermaid
flowchart LR
  save["Saving<br/>OpenCircuit, Store, Template"]
  sim["Simulating<br/>SimView, CycleRecord, Effect"]
  canvas["Canvas<br/>ComponentData, Visual, WireData"]
  save -- "the open circuit builds the simulator" --> sim
  save -- "toFlow builds nodes and edges" --> canvas
  canvas -. "nodes and wires read live values" .-> sim
```

- The open circuit's `CircuitFile` feeds both other groups: `useSimulator` builds the `SimView` from it ([SimContext.ts:108](../../../../../../src/ui/SimContext.ts#L108)), and [`toFlow`, toFlow.ts:52](../../../../../../src/ui/toFlow.ts#L52) turns it into React Flow nodes and edges.
- The canvas types hold no values. Nodes and wires read them from the `SimView` through [`useSim`, SimContext.ts:95](../../../../../../src/ui/SimContext.ts#L95).

## Saving

```mermaid
classDiagram
  class OpenCircuit {
    +string name
    +CircuitFile circuit
    +Program[] programs
    +template: number or null
  }
  class Store {
    +open: template name or null
    +layouts (name → Positions)
    +bends (name → Bends)
    +imported: name and file, or null
  }
  class Template {
    +string name
    +CircuitFile circuit
    +Program[] programs
  }
  Store ..> OpenCircuit : remember / openFrom
  OpenCircuit ..> Template : template index
```

- `OpenCircuit` is what's showing and `Store` is what's saved. They meet in [`remember`](../../../../../../src/ui/autosave.ts#L100) and [`openFrom`](../../../../../../src/ui/autosave.ts#L79). See [Open and Save](../Sequence/Open%20and%20Save.md).

## Simulating

```mermaid
classDiagram
  class SimView {
    +Simulator sim
    +CircuitFile circuit
    +number version
    +boolean canStep
    +error: string or null
    +changed: set of ports
    +CycleRecord[] records
    +pinned, hovered, fieldPins
    +step() back() reset()
    +load(words) set(id, key, value)
    +formatOf(port, width) Format
  }
  class CycleRecord {
    +number cycle
    +number pc
    +word: number or null
    +tokens: Token[] or null
    +effect: Effect or null
  }
  class Effect {
    <<union>>
    reg write
    mem write
    branch
  }
  SimView *-- "many" CycleRecord
  CycleRecord *-- Effect
```

- `SimView` ([SimContext.ts:20](../../../../../../src/ui/SimContext.ts#L20)) is the only way panels reach the sim. It is the `Simulator` plus what the screen adds:
  - the error
  - hover and pin state
  - field traces
  - display formats
  - `changed`: which ports changed since the last cycle, worked out from `Snapshot`s ([changes.ts:7](../../../../../../src/ui/changes.ts#L7))
  - `records`: one `CycleRecord` per cycle for the program strip ([cycleRecord.ts:21](../../../../../../src/ui/cycleRecord.ts#L21))
- `version` goes up on every action that changes the sim. Per-cycle caches key on it.

## Canvas

```mermaid
classDiagram
  class Visual {
    +string title
    +form: card or pill
    +icon
    +ports by side
    +summary(params)
  }
  class ComponentData {
    +string id
    +string type
    +params
    +Visual visual
    +Port[] inputs
    +Port[] outputs
  }
  class WireData {
    +string from
    +number width
    +boolean control
    +string signal
  }
  ComponentData *-- Visual
```

- `ComponentData` and `WireData` ([toFlow.ts:8-31](../../../../../../src/ui/toFlow.ts#L8-L31)) are what each React Flow node and edge carries. `Visual` ([registry.ts:16](../../../../../../src/ui/registry.ts#L16)) is how a component type is drawn, kept apart from the sim's `ComponentDef`. See [Render and Route](../Sequence/Render%20and%20Route.md).
