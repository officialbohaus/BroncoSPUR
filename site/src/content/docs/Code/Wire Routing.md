---
title: "Wire Routing"
---

`src/ui/canvas/routing/`. Wires are routed around nodes by **libavoid**, so they never cross a component, parallel wires stay apart, fan-out branches from a shared trunk with junction dots, and crossings get schematic-style wire jumps. The rules are in [UI](../Decisions/UI.md) ("Wire routing"); this page explains the code.

## Why libavoid

React Flow's built-in step edges ignore nodes and stack parallel wires on top of each other. Three libraries were compared on 2026-11-28:

| Library | What it does | Why not / why |
|---|---|---|
| `libavoid-js` 0.5.0 | WebAssembly build of the Adaptagrams connector router. Routes every connector together and **nudges parallel wires apart**. | **Chosen**: a datapath has many parallel 32-bit wires, and it's the only option that separates them |
| `@tisoap/react-flow-smart-edge` | A* pathfinding per edge, drop-in for React Flow | Routes each wire alone, so parallel wires still overlap |
| `elkjs` | Automatic layout plus routing | Places the nodes itself, which fights a hand-made P&H layout |

`libavoid-js` is **LGPL-2.1**, the project's only non-permissive dependency. Its `.wasm` is shipped as a separate file and loaded at runtime.

## The three files

| File | Role | React? |
|---|---|---|
| `route.ts` | `routeWires(Avoid, nodes, wires)`: builds a libavoid router, returns each wire's points | No (testable in Node) |
| `geometry.ts` | Paths, midpoints, where fan-out wires split (`junctions`), wire jumps (`findHops`, `pathD`) | No |
| `useWireRoutes.ts` | Loads the wasm, reads node geometry from React Flow, reroutes when it changes | Yes |

## How a circuit is routed: `route.ts`

1. **One router** with orthogonal routing (horizontal and vertical segments only).
2. **Each node is an obstacle**: its box, grown by `ROUTING.margin` (8px, how far port chips stick out).
3. **Each port is a pin** at its handle (the chip's tip), allowed to connect only in the direction its side faces (a top input like `mux.sel` is entered from above). Pins are set **non-exclusive**, because libavoid by default lets only one wire use a pin that has a direction, and an output can drive several wires.
4. A handle drawn on the node's body (no chip, e.g. a Constant's `out`) is pushed out to the obstacle box's edge for routing, and the route is joined back to the real handle afterwards.
5. **Each wire is one connector** between two pins. A wire's hand-placed bend points (`Layout.wires`) are passed to libavoid as the connector's routing checkpoints (libavoid's term; in BroncoSPUR they're **bend points**), so the route passes through each in order and still routes around nodes between them. libavoid skips a bend point that's inside an obstacle (a node moved on top of it) or within about 8px of the wire's target port, and all of a wire's bend points when two in a row are on the same spot. `router.processTransaction()` routes everything; each connector's `displayRoute()` gives its points. A wire libavoid can't route is left out, and drawn as a plain step edge instead.
6. `router.delete()` frees the wasm memory.

### The settings, and why

| Setting | Value | Why |
|---|---|---|
| `shapeBufferDistance` | 8 | Space kept between wires and node boxes |
| `idealNudgingDistance` | 8 | Gap between parallel wires once nudged apart |
| `segmentPenalty` | 50, never below 1 | Cost per bend, so routes prefer fewer corners. **A value of 0 trips an assertion that aborts the whole wasm module.** |
| `nudgeSharedPathsWithCommonEndPoint` | **off** | Wires from the same output carry the same value, so they may overlap and branch (fan-out), instead of being drawn as parallel lines that look like separate buses |
| `nudgeOrthogonalSegmentsConnectedToShapes` | **off** | When on, libavoid slides a wire's end along the node's edge, so wires left ports sideways (seen on `pc.q`). Ports are fixed points. |
| `performUnifyingNudgingPreprocessingStep` | **off** | An optional pre-pass that dominated the cost: about 900ms vs 50ms for 25 nodes and 60 wires. Nudging covers the whole circuit, so even moving one node paid it. |

Each of the last three has a test that fails if it's switched back.

## When routing runs: `useWireRoutes.ts`

- **Loading**: the wasm module loads once per page (`AvoidLib.load()`, found with `new URL('libavoid.wasm', import.meta.url)`). `vite.config.ts` excludes `libavoid-js` from dependency pre-bundling, which would otherwise break that URL in dev; the production build ships the `.wasm` (476 kB, 180 kB gzipped) as its own asset. Until it loads, every wire is a step edge.
- **Geometry**: React Flow measures nodes and handles after rendering. The hook reads each node's position, size and handle positions from React Flow's store (`nodeLookup`).
- **Bend points**: `Canvas` passes the current bend points in; routing also reruns when they change, so a wire follows a dragged point live.
- **Fingerprint**: it turns all of that into a string. Routing reruns only when the string changes: a node moved or resized (dragging, a chip collapsing, a format change that widens a node). Each rerun is a full route: about 50ms at MIPS size, 22ms when one node moves, so it runs live during a drag.
- **Output**: `{ routes, dots, hops }`, provided to every wire through `RoutesContext`. If routing throws, it logs the error and falls back to step edges.

## Geometry: `geometry.ts`

- **`pathD(points, hops)`** builds the SVG path, drawing each wire jump as a half-ellipse bulging upward on horizontal segments. The arc's sweep flag depends on which way the segment runs, so it always bulges up.
- **`midpoint(points)`** is where a wire's value label goes (half its length along the route).
- **`junctions(routes)`**: for the wires leaving one output, `sharedLength` walks two routes side by side to find how far they run together; the point where they split gets a dot. No dot if they split right at the port, or if one wire ends on the other's path.
- **`findHops(wires)`**: every point where a horizontal segment crosses a vertical segment of a wire from a **different** output. The horizontal wire jumps. Crossings closer together than one jump (2 × 5px) merge into one wider arc, so a wire bridges a bundle of parallel wires once. No jump at a touch, between wires from the same output, or within 2px of a bend or port.

## Bend points: `bends.ts`

In Edit mode, double-clicking a data wire adds a bend point there, snapped to the 16px grid (`snap`), and pins the wire. The pinned wire shows its points as handles (`BendHandles` in `WireEdge.tsx`), the same size on screen at any zoom: drag one to move it, double-click one to remove it. `insertBend` puts a new point in order: before the first existing point that's further along the drawn route (`along`). A point added onto or dragged onto its neighbour merges with it (`tidy`), and none is added or dragged within one grid cell of either port (`nearPort`), since libavoid would ignore it. `Canvas` hands the document's points to each wire through `BendsContext`. It holds a wire's points itself only while one is dragged; letting go makes them one `bend` edit ([Session](Session.md)), and so does a drag the browser cancels. React Flow's double-click zoom is off in Edit mode. Bend points don't move with their nodes.

Control wires take no bend points: they aren't routed.

## Control wires aren't routed

Control wires are drawn as two short stubs with break marks rather than full paths ([UI](../Decisions/UI.md), "Schematic visuals"), so `Canvas` leaves them out of the wires passed to `useWireRoutes`. Data wires get the room, and routing has fewer connectors.

## Layout matters

libavoid keeps 8px between wires and node boxes. In a gap narrower than about 40px there isn't room to separate several wires, and they end up a couple of pixels apart. With the stub's original layout, three wires shared a 22px gap; with 48px more room the fan-out ran on one clean trunk. **Leave room between columns when laying out a template.**

## Tests

- `test/ui/canvas/routing/geometry.test.ts` (16): paths, distances, shared lengths, junction dots, wire jumps, arc direction.
- `test/ui/canvas/bends.test.ts` (6): snapping, distance along a route, where a new point goes, merging a point onto its neighbour, keeping points away from ports.
- `test/ui/canvas/routing/route.test.ts` (8), against the real libavoid build:
  - a wire passing through its bend points, in order
  - routing around a node in the way, handle to handle, orthogonally
  - parallel wires from different outputs nudged apart
  - fan-out sharing a trunk with one junction dot
  - **the stub's real geometry, measured in Chrome** (`stub-geometry.json`): every wire leaves and enters its ports in the right direction and crosses no node. This catches the sliding-ends setting.
  - a body-edge handle joined back to the route
  - **25 nodes and 60 wires in under 400ms**. This catches the slow pre-pass.
