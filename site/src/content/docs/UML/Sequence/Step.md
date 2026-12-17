---
title: "Pressing Step"
---

What happens, in order, from the Step button or → key to the canvas showing the next cycle, including the error path.

**Covers:** [mode.ts `pressKey`](../../../../../../src/ui/mode.ts#L51), [SimContext.ts `step`](../../../../../../src/ui/SimContext.ts#L162), [simulator.ts `step` and `settle`](../../../../../../src/sim/simulator.ts#L260-L295)
**Checked against:** `3fecbd7`

```mermaid
sequenceDiagram
  actor User
  participant SV as SimView (SimContext.ts)
  participant S as Simulator
  participant D as ComponentDef (each)
  User->>SV: step() (→ key or Step button)
  SV->>S: step()
  S->>S: before = getSimState()
  loop every component with clock()
    S->>D: clock(inputs, state)
    D-->>S: next state
  end
  S->>S: settle(): evaluate() in topo order
  alt a component throws
    S->>S: restore before
    S-->>SV: throw
    SV->>SV: setError(message), cycle unchanged
  else ok
    S->>S: history ← before, cycle++
    SV->>SV: push snapshot + cycle record, bump version
  end
  SV-->>User: canvas re-renders values
```

## Reading it

- The → key goes through [`pressKey` (mode.ts:51)](../../../../../../src/ui/mode.ts#L51), which only steps when `canStep` is true.
- All next states are computed before any is stored ([simulator.ts:279-287](../../../../../../src/sim/simulator.ts#L279-L287)), so clocked components see the same cycle's inputs. Then `settle()` ([simulator.ts:260](../../../../../../src/sim/simulator.ts#L260)) evaluates every component in topological order.
- `step()` is all or nothing: on a throw it restores `before` and rethrows ([simulator.ts:290-293](../../../../../../src/sim/simulator.ts#L290-L293)). The SimView catches it and sets `error` ([SimContext.ts:167](../../../../../../src/ui/SimContext.ts#L167)), which makes `canStep` false.
- `version` going up is what tells per-cycle caches to recompute.
