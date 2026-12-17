---
title: "Render and Route"
---

How the open circuit becomes nodes and wires on the canvas, and how wires are routed around nodes and through their bend points.

**Covers:** [Canvas.tsx](../../../../../../src/ui/Canvas.tsx#L37-L139), [toFlow.ts](../../../../../../src/ui/toFlow.ts#L52), [routing/useWireRoutes.ts](../../../../../../src/ui/routing/useWireRoutes.ts#L37), [routing/route.ts `routeWires`](../../../../../../src/ui/routing/route.ts#L40), [WireEdge.tsx](../../../../../../src/ui/WireEdge.tsx#L32), [registry.ts](../../../../../../src/ui/registry.ts)
**Checked against:** `3fecbd7`

```mermaid
sequenceDiagram
  participant C as Canvas
  participant TF as toFlow.ts
  participant RF as React Flow
  participant WR as useWireRoutes
  participant LA as libavoid (route.ts)
  participant WE as WireEdge

  C->>TF: toFlow(circuit)
  TF->>TF: describe(type, params) for ports, visualFor(type) for sides
  TF-->>C: nodes + edges
  C->>RF: nodes, edges (selected node's wires, then traced wires, last)
  RF->>RF: render ComponentNode, measure size and handles
  C->>WR: useWireRoutes(data edges only, bends)
  WR->>WR: load libavoid wasm once
  WR->>RF: read node positions and handle bounds
  Note right of WR: reruns only when that geometry<br/>or the bend points change
  WR->>LA: routeWires(nodes, wires with bends)
  LA-->>WR: route per wire
  WR->>WR: junction dots per driving port, hops where wires cross
  WR-->>C: { routes, dots, hops } via RoutesContext
  RF->>WE: render each edge
  WE->>WR: useRoutes()
  alt a control wire
    WE->>WE: ControlBreak (two stubs, never routed)
  else a routed data wire
    WE->>WE: pathD(route, hops)
  else not routed yet, or routing failed
    WE->>WE: plain step edge
  end
```

## Reading it

- `toFlow` is the only place a circuit becomes React Flow data ([toFlow.ts:52](../../../../../../src/ui/toFlow.ts#L52)). Ports and widths come from the sim's `describe`, and sides and drawing come from the visual `registry`. Components with no saved position are placed by [`placeUnpositioned` (defaultLayout.ts:17)](../../../../../../src/ui/defaultLayout.ts#L17).
- Edges are drawn in array order, so `selectedLast` puts the selected node's wires after the rest and traced wires after those, to keep them on top ([Canvas.tsx:149](../../../../../../src/ui/Canvas.tsx#L149)).
- Control wires aren't routed. They are drawn broken, as `ControlBreak`, so data wires get the room ([Canvas.tsx:55](../../../../../../src/ui/Canvas.tsx#L55), [WireEdge.tsx:61](../../../../../../src/ui/WireEdge.tsx#L61)).
- Routing waits for React Flow to measure every node. Until then, and if libavoid fails, it returns no routes ([useWireRoutes.ts:60-81](../../../../../../src/ui/routing/useWireRoutes.ts#L60-L81)), and `WireEdge` draws a step edge instead.
- Routing reruns on a fingerprint of node positions, sizes and handles, not on every store update ([useWireRoutes.ts:47-56](../../../../../../src/ui/routing/useWireRoutes.ts#L47-L56)).
- Bend points live in `Canvas` state while they're edited ([Canvas.tsx:57](../../../../../../src/ui/Canvas.tsx#L57)). They go up through `onBends` once an edit is done, and are saved as described in [Open and Save](Open%20and%20Save.md).
