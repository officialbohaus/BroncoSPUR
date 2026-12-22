---
title: "Layers"
---

Settled 2026-12-22 (#146).

## The rule

The code has three layers. Each may import only from the ones above it in this table:

| Layer | The question it answers |
|---|---|
| **Simulator** (`src/sim/`) | How does a circuit behave? |
| **Session** (`src/session/`) | What has happened so far, and what's happening now? |
| **UI** (`src/ui/`, `src/App.tsx`) | How is it shown, and what is the person pointing at? |

To place something, ask: **would a version with no screen need this?** If yes, it doesn't go in the UI. Hover, pins, number formats, wire routing and node sizes stay in the UI.

The UI uses the Session in two ways: it sends commands (`step`, `back`, `set`), and it reads the current view. It keeps no copy of anything the Session owns.

The built-in circuits (`src/templates/`) are plain data for the simulator, so they keep to the simulator's rule.

## Why

The `Session` had no React in it, but it lived in the UI's folders, among the hooks and hover state. Nothing stopped more of the simulation's logic from collecting there. With a layer of its own:

- the UI holds only on-screen logic, and can't make the simulation wrong;
- the simulation can be tested, or shown somewhere other than the app (#115), without a screen.

## An example: an instruction's effect

What an instruction does is a fact about the simulation, so the Session gives it as data: register 8 gets 5. A version with no screen would need that. The words on the card, `$t0 ← 5`, are how it's shown, so the UI writes them (`formatEffect`).

## How it's kept

ESLint fails when a file imports from a layer below its own, and names the import. The same goes for tests in `test/sim/`, `test/session/` and `test/templates/`, so a layer's tests also run without the ones below it. It checks `import` and `export … from` lines, not `import()` calls inside code.

The React hooks that read the Session are in `src/ui/workbench/`, not a second folder called `session`, so the name means one thing.

## Not there yet

- **Used wires and field traces** are worked out in the UI (`src/ui/tracing/`). They move out once each component says which inputs it uses and whether it's a control source (#139).
- **The open circuit** is held in several places. It becomes one document in the Session layer (#140): [Circuit Document](Circuit%20Document.md).
