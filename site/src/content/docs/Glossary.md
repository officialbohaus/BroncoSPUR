---
title: "Glossary"
---

BroncoSPUR is a tool for learning how a processor's datapath works and how to build one: you build circuits from components, then step them cycle by cycle. These are the words the docs, the issues and the UI use. Where several words exist for one idea, the entry picks one and lists the others under *Avoid*.

## Circuits and components

**Circuit**:
Everything you build and save: components, the wires between them, and their layout. A circuit file holds exactly one.
_Avoid_: design, schematic, project

**Datapath**:
A circuit that implements a processor, such as the MIPS single-cycle datapath.
_Avoid_: CPU, processor diagram

**Template**:
A read-only circuit you open and copy to make your own, such as the MIPS template.
_Avoid_: preset, example, starter

**Component**:
One placed part of a circuit, with its own ID, such as `pc` or `alu`. It can also have a name, which the screen shows instead of the ID.
_Avoid_: node, block, part, element, instance

**Component type**:
The kind of a component, such as ALU, Mux or Register. The library lists every component type.
_Avoid_: class, def, kind

**Library**:
The list of component types you can place, each with a one-line description.
_Avoid_: palette, toolbox

**Param**:
A setting of one component that shapes its behaviour or ports, such as a register's width or a mux's input count.
_Avoid_: property, attribute, option

**Limits**:
The values a param allows, such as 1 to 32 for a width.
_Avoid_: range, constraints

**Port**:
A named input or output of a component, with a fixed width in bits.
_Avoid_: pin, terminal, handle

**Width**:
The number of bits a port or wire carries. A wire's two ends must have the same width.
_Avoid_: size, bus width

**Wire**:
One connection from exactly one output port to one input port.
_Avoid_: edge, net, connection, signal line

**Fan-out**:
Several wires driven by the same output port, drawn as one trunk with branches and junction dots.
_Avoid_: net, bus

**Layout**:
Where components and wire bend points sit on the canvas. It changes how a circuit looks, never how it behaves.
_Avoid_: positions (for the whole layout), arrangement

**Node position**:
The x and y of one component's top-left corner on the canvas: the part of a layout a drag changes, without rotation or bend points. Code that carries only these, such as Copy layout, calls a set of them *positions*.
_Avoid_: location, coordinates (for a whole node position)

**Bend point**:
A point you place on a wire to route it by hand.
_Avoid_: waypoint, vertex

## Simulation

**Cycle**:
One numbered state of the circuit between two clock edges: every value and every component's state, kept as it was so Back can return to it. Cycle 0 is the state right after the circuit is built or reset, with the program loaded.
_Avoid_: tick, step (as a noun)

**Clock edge**:
The moment every stateful component takes its next state at once, moving the circuit to the next cycle.
_Avoid_: tick

**Step / Back**:
Step advances one clock edge; Back returns to the previous cycle exactly as it was.
_Avoid_: next/previous, forward/rewind, undo (for Back)

**Reset**:
Returns the circuit to cycle 0 with the program reloaded.
_Avoid_: restart (except "Restart at cycle 0" in live edit)

**Run**:
Steps until the program ends or a cycle limit is reached.
_Avoid_: play, execute

**Program**:
The instruction words loaded into instruction memory.
_Avoid_: code, binary

**Instruction subset**:
The MIPS instructions the MIPS datapath supports: `add sub and or slt lw sw beq j addi`.
_Avoid_: ISA (for the subset)

**Effect**:
What the current instruction will do on the next clock edge, such as a register write or a taken branch.
_Avoid_: result, outcome

**Cycle record**:
What the app keeps about one cycle: its PC, its instruction and that instruction's effect. The program strip is drawn from them.
_Avoid_: trace row, trace, log entry

**Session**:
One open circuit being simulated: its circuit document, its simulator and the list of cycles run so far. It's a layer of its own, between the simulator and the UI. Opening another circuit starts a new one; Reset and loading a program start it over.
_Avoid_: run (a Run steps to the end of the program), sim context

**Circuit document**:
The one copy of the open circuit: its components and wires, its layout and its program. It's read-only, and every edit makes a new one. In code, a `CircuitDocument`.
_Avoid_: model, store, state

**Edit**:
One change to the circuit document, such as moving a component or loading another program.
_Avoid_: action (for the change itself), command, mutation

**Problem**:
One thing wrong with a circuit: a construction error or a warning. It has a code, a message, and the components or wires at fault.
_Avoid_: issue, diagnostic

**Construction error**:
A problem that stops the circuit from simulating, such as a width mismatch or a loop with no register; it points at the culprit, and Step is off until it's fixed. A circuit with one still opens, except for repeated or unusable ids.
_Avoid_: build error, compile error

**Warning**:
A problem that doesn't stop simulation, such as an unconnected input.
_Avoid_: lint, notice

## Control

**Control signal**:
A value that selects or enables something in the datapath, such as `RegWrite` or `ALUSrc`. Each component says which of its outputs are control signals.
_Avoid_: control line, flag

**Control wire**:
A wire carrying a control signal, drawn in amber and broken, with the signal drawn inside the component it controls.
_Avoid_: control line

**Decode table**:
The table that maps an instruction's opcode (or ALUOp and funct) to its control signals.
_Avoid_: truth table, control table, microcode

**Don't-care**:
A decode-table entry whose value doesn't matter for that instruction, shown as `X`; it simulates as 0.
_Avoid_: undefined, null

## Seeing the datapath

**Card / Pill**:
The two forms a component is drawn in: a card is a large box with port chips (the ALU), a pill is a small label (a Slice).
_Avoid_: tier

**Drawn body**:
A component's schematic drawing inside its node, such as a mux's trapezoid or the ALU's op box, from `bodyFor(type)`.
_Avoid_: proto, visual

**Port chip**:
The tab on a component's edge that shows one port's name and current value.
_Avoid_: port label, badge

**Used this cycle**:
Whether a wire's value actually matters this cycle, such as a mux's selected input but not the other; used wires are highlighted, unused ones dimmed.
_Avoid_: active wire

**Field trace**:
The coloured path an instruction field, such as `rs` or `imm`, takes through the datapath this cycle.
_Avoid_: instruction trace, instruction tracing, trace

**Changed**:
The lime highlight on a value that differs from the previous cycle.
_Avoid_: dirty, updated, modified

**Pinned value**:
A wire's value label kept on screen by clicking it, instead of only on hover.
_Avoid_: sticky tooltip

**Program strip**:
The strip under the canvas holding the instruction cards and the Step and Back buttons.
_Avoid_: timeline, instruction bar

**Instruction card**:
A card in the program strip showing one cycle's instruction and its effect; the front card is the current cycle.
_Avoid_: trace row

**Inspector**:
The panel showing the selected component's name (or its ID when it has none), type, port values and state.
_Avoid_: properties panel, details

## Editing and history

**Simulate mode**:
The default mode: the circuit is locked, and only Step and Back change what you see. See [Live Edit](Decisions/Live%20Edit.md).
_Avoid_: view mode, run mode

**Edit mode**:
The mode for changing the circuit: the library, wire tool, Undo and Redo appear alongside Step and Back.
_Avoid_: design mode, build mode

**Live edit**:
An edit made at a cycle after 0, which keeps the run going instead of resetting.
_Avoid_: hot edit, mid-run edit

**Static edit**:
An edit made at cycle 0 of the first revision.
_Avoid_: offline edit

**Revision**:
One version of the circuit's behaviour together with the cycles it ran; a behaviour edit starts a new one, and a Step seals it.
_Avoid_: snapshot, version, checkpoint

**Action undo / redo**:
Reverses or replays one action, such as connecting ports, adding, moving or deleting a component, or changing a param, made since the last Step.
_Avoid_: undo (alone, when the kind matters)

**Revision undo / redo**:
Moves between revisions: undo lands on the previous revision at the moment of the edit, and redo returns to the revision and cycle undone.
_Avoid_: snapshot undo, edit undo

**Layout edit**:
Moving a component or bend point. It can be action-undone and never starts a revision.
_Avoid_: cosmetic edit

**Autosave**:
What the app keeps in this browser so a reload brings back where you left off: which circuit is open, the whole layout of each template whose layout you've edited (kept until Reset layout), and the imported circuit, both as imported and with its layout as edited. It's one localStorage entry, an `AutosaveEntry` in code. It isn't the simulation (a reload starts again at cycle 0), an exported file, or undo history.
_Avoid_: store, save (for the autosave), session

## Planning

**Initiative**:
A large piece of work on the [Roadmap](https://github.com/users/officialbohaus/projects/3), with a why; the parent of its features and tweaks. Initiatives are ordered by Priority (Now, Next, Later), never by date.
_Avoid_: epic, phase, milestone

**Horizon**:
Historical: how work was staged before the Roadmap, each stage with its own finish line and GitHub milestone (Horizon 2, "build or change a datapath, and it simulates correctly"; Horizon 3, "understand a program"). Initiatives replace them; see [History](History/Overview.md).
_Avoid_: horizon (for current planning)

**Feature**:
A user-visible capability: an issue at Level Feature on the Roadmap, written as 2–5 Given/When/Then scenarios, each of which becomes a test of the same name. Its tasks are sub-issues. Smaller changes are tweaks, with a "done when" line instead of scenarios.
_Avoid_: story, epic

**Tweak**:
A small change, or one step of a feature: an issue at Level Tweak on the Roadmap, with a "Done when:" line instead of scenarios. A bug's fix is usually a tweak.
_Avoid_: task (for a tweak on the Roadmap), chore

**Level**:
The Roadmap field that says how big an issue is and what it contains: Initiative, Feature or Tweak.
_Avoid_: size, type

**Track**:
The Roadmap field that says which part of the project an issue touches: Sim, UI, Docs, Infra or ISA. It replaced the `area:*` labels.
_Avoid_: area, component (for a part of the project)

**Priority**:
The Roadmap field that says when, relative to everything else: Now (being worked on or ready to pick up), Next or Later. Work is ordered, never dated.
_Avoid_: milestone, deadline

**Story**:
Historical: what a feature was called before the Roadmap, as an issue labelled `story`. Those issues become features when they're triaged.
_Avoid_: story (for current work)

**Proposal tiers**:
The original proposal's Minimum, Ideal and Stretch levels. Historical: horizons replace them.
_Avoid_: tier (alone)

## People

**Student**:
In an architecture course, learning how a datapath works and how to build one.

**Instructor**:
Shows a datapath in lecture or office hours, and builds variants quickly.

**Designer**:
Builds or changes a datapath and wants to find out whether it works.
