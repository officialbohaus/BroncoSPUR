# Glossary

Terms with a specific meaning in BroncoSPUR. Where a word is used two ways, the entry says which meaning wins.

## Editing and history

- **Simulate mode**: the default mode. The circuit is locked; Step and Back are shown. See [[Live Edit]].
- **Edit mode**: the component library, wire tool, Undo and Redo are shown, alongside Step and Back.
- **Live edit**: an edit made at a cycle after 0. It keeps the run going instead of resetting.
- **Static edit**: an edit made at cycle 0 of the first revision. Only action undo applies.
- **Revision**: one version of the circuit's behaviour plus the cycle history it produced. A behaviour edit starts a new one; a Step seals it. Brad's working name was *snapshot*, but that word is taken (below).
- **Action undo / redo**: reverses or replays one action (connect ports, add, move or delete a component, change a param) made since the last Step.
- **Revision undo / redo**: moves between revisions. Undo lands on the previous revision at the moment of the edit; redo returns to the revision and cycle undone.
- **Layout edit**: moving a component or bend point. Action-undoable, never starts a revision.
- **Snapshot**: the state saved for one cycle, so Back can restore it (see [[Simulation Semantics]]). Not a revision.

## Simulation

- **Step / Back**: advance one clock edge / restore the previous cycle's snapshot.
- **Cycle 0**: the state right after construction or Reset, with the program loaded.
- **Construction error**: a problem that stops the circuit from simulating, carrying a `code` and the culprit component or wire. Step is disabled until it's fixed.
- **Warning**: a problem that doesn't stop simulation, such as an unconnected input.

## People

- **Student**: in an architecture course, learning how a datapath works and how to build one.
- **Instructor**: shows a datapath in lecture or office hours, and builds variants quickly.
- **Designer**: builds or changes a datapath and wants to find out whether it works.
