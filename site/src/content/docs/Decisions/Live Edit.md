---
title: "Live Edit"
---

Settled 2026-12-09. Replaces "reset to cycle 0 on every structural edit" from [Simulation Semantics](Simulation%20Semantics.md).

## Why

Building a datapath is debugging. A student steps through cycles, notices that a cycle didn't do what it should, backs up, changes the circuit, and keeps stepping. Later they may find their first fix was wrong, or that the real problem was an earlier cycle. They need to go back through **both edits and cycles**, in any mix, without losing the run they've built up. Resetting to cycle 0 on every edit would make that impossible.

The editor has to work for a novice learning to build a datapath and for an expert, such as an instructor, building one quickly. Live edit is one interface for both.

## Modes

- **Simulate** (the default): the circuit is locked, including dragging. Step and Back are shown.
- **Edit**: the component library, the wire tool, and Undo and Redo are shown. Step and Back **stay**, so you can edit and step together while debugging. The canvas shows a dot grid, so the mode is obvious at a glance.

Undo and Redo look different from Back and Step and are used differently:

| | Icons | Keys | Reverses |
|---|---|---|---|
| Undo / Redo | curved arrows | ⌘Z / ⇧⌘Z | changes to the circuit |
| Back / Step | ⏮ ⏭ | ← / → | clock cycles |

⌘Z never moves the clock. The rule a novice learns: **if it's saved in the circuit file, Undo covers it; if it's the clock or a value, Back covers it.** Setting a register or memory word by hand (`Session.set`) changes a value, so it belongs to the clock side and isn't undoable.

## Revisions

> Brad's working name for this was **snapshot**. The code and docs already use "snapshot" for the state saved for one cycle (`Session` in `src/session/session.ts`, `changes.ts`, [Simulation Semantics](Simulation%20Semantics.md)), so this note calls it a **revision**. _(Amended in #84: `SimContext` became `Session`. Amended in #138: the state saved for one cycle is now just the **cycle**, a read-only object, and "snapshot" is no longer used.)_

A **revision** is one version of the circuit's behaviour together with the cycle history it produced, from the cycle where it began to the last cycle stepped under it.

- **A live edit** is an edit made at a cycle after 0. A behaviour edit (adding or removing a component or wire, or changing a param) at cycle *k* ends the current revision at *k* and starts a new one, also at *k*. Both share cycle *k*: the same register and memory values, with the wires re-evaluated through the new circuit.
- **State carries across.** Each component's state is matched by component ID. Removed components lose their state. New stateful components start at their initial value.
- **All actions made on one cycle form one revision.** Adding a register, wiring it and setting its width while sitting on cycle 5 is one revision. The next Step **seals** it.
- **Layout never makes a revision.** Moving components or bend points is recorded for action undo but doesn't touch the cycle history, so Back keeps working across layout changes.
- **A static edit** is an edit at cycle 0 of the first revision. It changes that revision's circuit directly and offers only action undo. If later revisions exist, a static edit discards them, along with this revision's cycles after 0, after a warning such as "This discards 3 live edits and 12 cycles". Action undo reverses it.

## Two kinds of undo

| | Reach | Lands on |
|---|---|---|
| **Action undo / redo** | Individual actions made since the last Step: connecting ports, adding, moving or deleting components, changing params. | The same cycle, one action earlier or later. |
| **Revision undo / redo** | Whole revisions, during live edits. | Revision undo: the previous revision at its last cycle, i.e. the moment of the edit, before any change. Revision redo: the revision and cycle just undone. |

- Once you've stepped, earlier edits can be reached only by revision undo.
- The revision-redo stack empties on forward progress: a Step, or a new edit.
- Revision undo leaves the **layout** alone. Components appear and disappear, and a returning component goes back to where it was.
- After a revision undo, you can step back further in the earlier revision and make **new** edits there. Moving an existing edit to an earlier cycle is not part of this decision; it may become its own story later.

## At the start of a revision

Back can't go before a revision's first cycle, because that cycle never ran under this circuit. There Back becomes a split choice, and the app says that no earlier history is valid for this circuit:
- **Undo edit**: a revision undo.
- **Restart at cycle 0**: rerun from the beginning with the current circuit.

At cycle 0 of the first revision, Back is disabled.

## Invalid circuits

An edit is allowed even when it leaves the circuit invalid, and is flagged like any construction error ([Simulation Semantics](Simulation%20Semantics.md), "Halting and errors"): the culprit is highlighted with a plain-words explanation, and **Step is disabled until it's fixed**. (The highlighting is #34 and isn't built yet. Until then the list of problems describes the culprit in words.) Because only a Step seals a revision, an invalid circuit is never sealed into history. It can be fixed with more actions, with action undo, or by revision undo.

This includes a param change that the carried state no longer fits, for example narrowing a register that holds a 32-bit value to 16 bits. The fix is a Slice or Shift in the datapath, so the conversion is visible, not a silent truncation.

## History storage

The `Session`'s single list of cycles (#138; a ring buffer when this was decided) becomes a **stack of per-revision cycle arrays**. Revision undo pops the top revision onto the redo stack, which keeps its cycles, so redo just pushes it back. One memory cap (about 1000 cycles) is shared by all revisions. When it's reached the oldest cycles go first, and a revision left with no cycles is merged away.

## Scope

- Undo history and revisions last for the session and survive mode switches. They're lost on reload: autosave stores the circuit, not its history.
- Horizon 2 ([Scope](../History/Scope.md)). Tracked in the "Rebuild the simulator on structural edits" issue (#7) and a new undo/redo issue.
