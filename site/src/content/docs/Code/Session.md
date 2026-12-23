---
title: "Session"
---

`src/session/`: what has happened so far in a simulation, and what's happening now. It's the middle of the three [layers](../Decisions/Layers.md). It's built on the [Simulator](Simulator.md), and the UI reads it through hooks ([UI Architecture](UI%20Architecture.md)). Nothing in it imports from the UI or React, so it runs, and is tested, without a screen.

| File | What it does |
|---|---|
| `session.ts` | The `Session`: the document and the list of cycles, with Step, Back, Reset, set and edit |
| `document.ts` | The `CircuitDocument`: the open circuit, its layout and its program |
| `edits.ts` | The edits: every way the document can change |
| `layout.ts` | A layout matched to the circuit it belongs to |
| `changes.ts` | What changed on the last clock edge |
| `cycleRecord.ts` | A cycle's PC, instruction and effect |
| `program.ts` | Finds the PC, the register file and data memory; control outputs; the end of the program |
| `perCycle.ts` | Works something out once per cycle, or once per circuit |
| `activity.ts` | Which inputs are used this cycle |
| `fieldTrace.ts` | Where each instruction field's value goes this cycle |

## The open circuit: `document.ts`

**`session.document`** is the one copy of the open circuit ([Circuit Document](../Decisions/Circuit%20Document.md)). The canvas, the simulator, Export and the autosave all follow it. It has three parts:

| Part | Holds |
|---|---|
| `circuit` | The components and wires: how the circuit behaves |
| `layout` | Where the components and bend points are |
| `program` | The loaded program's name and words, or `null` |

A document is read-only, like a cycle. An edit makes a new one and leaves the old one as it was. It replaces only the parts it changes, so **a part that is still the same object hasn't changed**. `documentOf(file, program)` makes a document from a circuit file, and `fileOf(document)` gives the file's shape back. `nameOf(circuit, id)` is what the screen calls a component: its name, or its id.

## Changing it: `edits.ts`

`session.edit(…)` is the only way the document changes. It takes an **edit**, a function from one document to the next, made by one of these:

| Edit | Does | The run |
|---|---|---|
| `move({ alu: { x, y } })` | Moves components | Kept |
| `bend('alu.a', points)` | Sets a wire's bend points; an empty list takes them away | Kept |
| `setLayout(layout)` | Replaces the whole layout, for Reset layout | Kept |
| `rename('pc', 'counter')` | Names a component; a blank name takes it away | Kept |
| `loadProgram(program)` | Loads another program | Starts again at cycle 0 |

- An edit that changes nothing returns the document it was given, and nobody is told.
- After a layout edit or a rename `session.view` is the same object as before, so nothing that reads the cycle is drawn again.
- No edit changes how the circuit behaves yet. `edit` throws if one does (`sameBehaviour` compares the wires, and the components apart from their names), since the simulator can't be rebuilt mid-run until #7.

## The list of cycles: `session.ts`

The `Simulator` turns one read-only `Cycle` into the next, but doesn't know which one is current. A **`Session`** does: it keeps the list of cycles run so far, the current one last.

- Every action (`step`, `back`, `reset`, `set`, and loading a program) changes the list, bumps `version`, and calls its subscribers. Step adds a cycle and Back drops the last. At most 1000 earlier cycles are kept (`backLimit`); the oldest go first.
- **`set(id, key, value)`** sets a hand-set input (a `SwitchBank` signal) between clock edges via `sim.set()`. The clock stays put: the new cycle takes the current one's place in the list.
- **`dismissError()`** clears the error and calls the subscribers. The list of cycles and `version` stay as they are.
- **`subscribe(listener)`** calls `listener` after every change, edits included, and returns the function that stops it.
- **A circuit that can't run** has no cycles. The constructor checks it with `checkCircuit` and, if it has an error, makes no `Simulator`. If it can be built but cycle 0 throws (a misaligned address), that becomes a `cannot-start` problem. Either way it's open: edits work, and the other actions do nothing. Loading another program tries again: if it starts, the `cannot-start` goes, and if not, the program is still loaded and the problem gives the new reason. A circuit that is running refuses a program it can't start with: `edit` throws, and the document and the run stay as they were.
- **`epoch`** goes up on `reset()` and when a program is loaded, so a reader can clear what belonged to the old run.

Its user sends it actions and edits, and reads `session.view` and `session.document`. It should keep no copy of what the `Session` holds.

## What the view carries

**`session.view`** is a `CycleView`: a new object after each change to the run, the same object until then.

- **`cycle`** is the current cycle, or `null` when the circuit can't run.
- **`problems`** is everything wrong with the circuit, warnings included.
- **`version`** goes up whenever the current cycle is replaced: Step, Back, Reset, set and loading a program.
- **`changed`** is what changed on the last clock edge: output ports, plus registers and memory words keyed `stateKey(id, index)` (e.g. `regs[8]`, `dmem[4]`).
- **`records`** are the cycle records so far, the current cycle last (empty without an InstrMem, or without a cycle).
- **`canStep`** is false once the PC is past the last loaded instruction (`atProgramEnd`, below), while `error` is set, and when the circuit can't run.
- **`canBack`** is false at cycle 0, and once every cycle kept has been undone.
- **`error`** says which action threw (Step, Reset or `set`) and gives its message. A failed action makes no cycle, so the Session is still on the same one. Back, loading a program, `dismissError()` and a Reset that works clear it.

## Change tracking: `changes.ts`

The UI draws in lime what changed on the last clock edge. `changedSince(before, now)` compares the current cycle with the one before it in the `Session`'s list, and gives nothing at cycle 0. Because it always compares cycle N−1 with N, a cycle looks the same whether you stepped into it or came back to it.

Registers and memory are compared too: `stateEntries(id, state)` turns an array state into `id[i]` entries and a Map state into `id[address]` entries, so a word written for the first time counts as changed. The functions are pure and tested in `test/session/changes.test.ts`.

## Cycle records: `cycleRecord.ts`

There is one **cycle record** per cycle in the `Session`'s list. It's worked out from the cycle once, on first use, and kept as long as the cycle is (`perCycle` in `perCycle.ts`). The current record feeds the program strip's focus; past records' effects tell the Registers panel which registers were written.

- **`cycleRecord(circuit, cycle)`** takes the record for a cycle *before* its clock edge: the PC, the instruction word and its tokens (`disassembleTokens`), and its **effect**, what the next Step does, as data (the UI words it with `formatEffect`). Past the end of the program the tokens are `null`. Without an InstrMem it returns `undefined`, since there's nothing to trace.
- The effect is read from the inputs of the components that change on the edge, found without assuming ids: a register write when the RegFile's `regWrite` is 1 (with the load address if the DataMem's `memRead` is also 1), a store when `memWrite` is 1, and for `beq`, taken when the value into the PC's `d` isn't PC + 4. A `beq` has no effect when what addresses the InstrMem isn't a Register, since nothing can branch.
- **`disassembleTokens(word)`** (`src/sim/tools/disassembler.ts`) splits the text into tokens tagged with the instruction field each comes from (`rs`, `rt`, `rd`, `imm`; `opcode`, plus `funct` for R-type mnemonics). The current instruction's tokens use them to link to the datapath ([UI Architecture](UI%20Architecture.md)).

## End of program: `program.ts`

- **`pcPort(circuit)`** finds the `InstrMem` and follows the wire into its `addr` input back to its driver, which is the PC's output (`pc.q` in MIPS). It doesn't assume the PC's id.
- **`atProgramEnd(circuit, cycle)`** is true when that PC value is past the highest loaded address (or nothing is loaded). Circuits without an InstrMem, like the stub, never end.
- **`regFileId`, `dataMemId`, `driverOf`** find components and wire sources without assuming ids. **`touchesMemory(circuit, cycle)`** is true while the DataMem's `memRead` or `memWrite` is 1.
- **`controlPorts(circuit)`** is every output that is a control signal, from each component's `controlOutputs`. A component whose params are wrong has its type's default ones; an unknown type has none. It's worked out once per circuit (`perCircuit`, below).

## Worked out once: `perCycle.ts`

**`perCycle(compute)`** wraps a function of a cycle so each cycle's answer is worked out on first use and kept as long as the cycle is. A cycle never changes, so the answer can't go out of date. Cycle records use it, and so do used inputs and field traces.

**`perCircuit(compute)`** does the same for a function of a circuit. An edit makes a new circuit, so this answer can't go out of date either. `controlPorts` uses it, because every node and wire asks on every render.

## Used inputs and field traces: `activity.ts`, `fieldTrace.ts`

- **`activity(cycle)`** gives the inputs used this cycle and the outputs something uses. It starts from the inputs each component's clock edge uses (`cycle.usedByClock`), and walks back: the output driving a used input is live, and a live output uses the inputs it depends on (`cycle.usedByOutput`). Each component says which those are, in its own definition ([Components](../Concepts/Components.mdx)).
- **`traceFields(cycle, groups)`** follows instruction fields forward along those used inputs. The rule is in [UI Architecture](UI%20Architecture.md#linking-the-instruction-to-the-datapath-fieldlinkts).

## Tests

`test/session/` has a file per module, plus `history.test.ts` (Step, Back, Reset and the Back limit) and `layer.test.ts` (the layer rule). See [Testing](Testing.md).
