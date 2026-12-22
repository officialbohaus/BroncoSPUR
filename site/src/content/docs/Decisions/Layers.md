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

The UI uses the Session in two ways: it sends commands (`step`, `back`, `set`, `edit`), and it reads the current view and the open circuit. It keeps no copy of anything the Session owns.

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

## Used inputs and field traces

Settled 2026-12-22 (#139). They used to be worked out in the UI, from a table of rules by type.

- **Each component says which inputs it uses**, in two small functions beside `evaluate` and `clock` (`outputUses`, `clockUses`). Having `evaluate` return them was rejected: every component would have to change, and an adder would list what's obvious. Because the functions state the behaviour a second time, a test checks them against it for every component.
- **Each component lists its control outputs** (`controlOutputs`), instead of having one flag, because a component can have both kinds of output. Inputs aren't listed: the wiring already says which are driven by a control signal, and a second list could disagree with it. Using the `Control/` folder was rejected, because categories are only for browsing.
- **Following the wires** is the Session's (`activity.ts`, `fieldTrace.ts`). Colours, stripes and hover stay in the UI.
