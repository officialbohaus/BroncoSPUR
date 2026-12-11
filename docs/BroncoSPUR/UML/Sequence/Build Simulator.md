# Build Simulator

What `new Simulator(circuit)` does, and where it rejects a circuit that can't be simulated.

**Covers:** [simulator.ts constructor through `topoSort`](../../../../src/sim/simulator.ts#L79-L240), [params.ts `checkParams`](../../../../src/sim/params.ts#L34), [library.ts](../../../../src/sim/library.ts)
**Checked against:** `3fecbd7`

```mermaid
sequenceDiagram
  participant Caller as SimContext or parseCircuit
  participant S as Simulator
  participant L as library
  participant P as params.ts
  participant D as ComponentDef

  Caller->>S: new Simulator(circuit)
  loop instantiate: each component
    S->>S: validateID (no ".", unique)
    S->>L: library[type]
    S->>P: checkParams(factory, params)
    S->>L: factory(params)
    L-->>S: ComponentDef
    S->>D: initState()
    S->>S: register ports, check combInputs are inputs
  end
  loop connect: each wire
    S->>S: parseWire: ports exist, output → input, widths match
    S->>S: driver[to] = from (one driver per input)
  end
  S->>S: topoSort over combInputs edges
  S->>S: settle(): evaluate in order
  S->>S: cycle 0, empty history, save initial state
  S-->>Caller: Simulator
  Note over Caller,S: Any check that fails throws an Error naming the component, wire or loop
```

## Reading it

- Every rejection is a thrown `Error` with a message for a person:
  - unknown type ([simulator.ts:109](../../../../src/sim/simulator.ts#L109))
  - bad params ([simulator.ts:110](../../../../src/sim/simulator.ts#L110))
  - a bad or duplicate id ([simulator.ts:156](../../../../src/sim/simulator.ts#L156))
  - a wire to a missing port, the wrong direction or a different width ([simulator.ts:173](../../../../src/sim/simulator.ts#L173))
  - an input with two drivers ([simulator.ts:141](../../../../src/sim/simulator.ts#L141))
  - a combinational loop ([simulator.ts:234](../../../../src/sim/simulator.ts#L234))
- Only an input listed in `combInputs` makes a same-cycle edge. A loop that passes through a clocked input, such as a register's, is fine.
- Two callers build one. `useSimulator` builds the running sim ([SimContext.ts:110](../../../../src/ui/SimContext.ts#L110)), and `parseCircuit` builds a throwaway one to check an imported file ([circuitFile.ts:44](../../../../src/sim/tools/circuitFile.ts#L44)).
