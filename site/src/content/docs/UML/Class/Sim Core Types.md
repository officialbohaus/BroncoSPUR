---
title: "Sim core types"
---

The data shapes the sim is built on, and who owns what: a component's definition, the circuit and its file format, and the `Simulator` that runs one.

**Covers:** [src/sim/types.ts](../../../../../../src/sim/types.ts), [src/sim/simulator.ts](../../../../../../src/sim/simulator.ts) (public API and fields)
**Checked against:** `3fecbd7`

```mermaid
classDiagram
  class ComponentDef~S~ {
    +Port[] inputs
    +Port[] outputs
    +string[] combInputs
    +initState() S
    +evaluate(inputs, state) Values
    +clock(inputs, state) S
    +load(words, base) S
    +set(state, key, value) S
  }
  class Simulator {
    -Map defs (id → ComponentDef)
    -string[] order
    -SimState[] history
    +number cycle
    +step()
    +back()
    +reset()
    +get(port) number
    +load(words, base)
    +set(id, key, value)
  }
  class Circuit {
    +version = 1
    +ComponentInstance[] components
    +Wire[] wires
  }
  class CircuitFile {
    +Layout layout
  }
  class Layout {
    +nodes (id → ComponentPos)
    +wires (port → WirePoint[])
  }
  class ComponentInstance {
    +string id
    +string type
    +params
  }
  class Wire {
    +string from
    +string to
  }
  Circuit <|-- CircuitFile
  CircuitFile *-- Layout
  Circuit *-- "many" ComponentInstance
  Circuit *-- "many" Wire
  Simulator ..> Circuit : built from
  Simulator o-- "many" ComponentDef : one per instance, from library
```

## Reading it

- `ComponentDef` is an interface ([types.ts:10](../../../../../../src/sim/types.ts#L10)). `clock`, `load`, `set` and `initState` are optional: only stateful, program-holding or hand-set components have them.
- `CircuitFile` is a `Circuit` plus `layout` ([types.ts:35](../../../../../../src/sim/types.ts#L35)). The sim ignores `layout`; the UI reads all of it. `CircuitDesign` ([types.ts:44](../../../../../../src/sim/types.ts#L44)) is the same shape with components type-checked against the library, for templates written by hand.
- `Layout.wires` keys a wire's bend points by its destination port, since an input has exactly one driver.
- The `Simulator` builds one `ComponentDef` per instance by calling `library[type](params)` ([simulator.ts:104](../../../../../../src/sim/simulator.ts#L104)), then fixes an evaluation `order` by topological sort ([simulator.ts:192](../../../../../../src/sim/simulator.ts#L192)). `history` holds the state before each step, for `back()`.
