---
title: "Circuit Document"
---

Settled 2026-12-22. This note records choices that several issues build on, so they are made once. How each is coded is decided in its own issue.

**Built (#140):** the document, its layout edits, the program as part of it, broken circuits staying open, and names ([Session](../Code/Session.md)). Undo, the instruction set and the rest below have their own issues.

The **circuit document** is the one copy of the open circuit, which every edit goes through (#140). It belongs to the Session [layer](Layers.md), beside the cycles, because an edit made mid-run needs both.

## What was settled

| Choice | Why | Issue |
|---|---|---|
| **A broken circuit stays open**, with a list of all its problems. With an error in the list, Step is off. | Building a circuit passes through broken states. Refusing them would lose work. | #8, #140 |
| **A component has a permanent id and, optionally, a name.** Wires, layout and carried-over state use the id; the canvas shows the name, or the id when there is none. A deleted component's id isn't used again. | Renaming then touches nothing else, and existing files open unchanged. | #140 |
| **Undo keeps old versions.** The document is read-only, like a cycle: an edit makes a new one, and undo goes back to an earlier one. | No edit needs a reverse of its own. | #25, #140 |
| **The program is part of the document**, and later the instruction set is too. | They then save, share and undo with the circuit. The file format stays as it is until people can write their own programs. | #47, #140 |
| **What a component is can be read as data**: its one-line description, and each setting's type, default and limits. | The component library (#31) and the Inspector's form (#33) can be built from it. | #139 |
| **The instruction set is handed in**, with MIPS as the default, not built in. | Another instruction set can be supplied later (#110) without redoing the work. | #142 |

## How it's built

Settled 2026-12-22 (#140).

- **Three parts**: the circuit (components and wires), the layout and the program. A part that is still the same object hasn't changed, so a layout edit can't disturb the run, and a part of the screen can listen to one part only.
- **One way to change it**: `session.edit(…)`, given a named edit such as `move`. Undo, checking and saving can then attach in one place.
- **Saving follows it.** Every edit to the circuit or the layout is written to the autosave. Picking a program isn't, because the program isn't saved yet. A template's layout is kept only while it isn't the one in its code (#128).
- **Picking a program is an edit**, by the rule in [Live Edit](Live%20Edit.md): if it's saved in the circuit file, Undo covers it. It starts the run again at cycle 0. A running circuit refuses a program it can't start with. One that couldn't start takes it anyway, and the list says why it still can't start.
- **A circuit that can't run has no cycle.** Values read "–", not 0, and Step, Back and Reset are off. A stand-in cycle of zeros would show values on wires that never ran.
- **A broken circuit is drawn as far as it can be.** A component that can't be read is a dashed box. A wire with a missing end, or one that doesn't run from an output to an input, isn't drawn, but it's always in the list of problems, even when its other end is on a component that can't be read. The list of problems sits over the canvas and stays until they're fixed; it can only be folded to one line. Warnings aren't in it, since a circuit runs with them.
- **A name is only a label.** It's optional in the file (`{ id: 'pc', type: 'Register', name: 'counter' }`), two components may share one, and a rename leaves the run alone. The canvas and the side panel show it; the Inspector shows the id too, since problems name components and ports by id. There's no box to type one in until #33. An older version of the app drops names when it saves.
- **A renamed component in a template isn't remembered** after a reload, because a template is saved as its layout only. #33 has to settle that.
- **Repeated and unusable ids are still refused**, unlike other errors: wires, positions and values are all looked up by id.

## The instruction set and the decode tables are kept apart

The **instruction set** says what the instructions are: their names, formats, opcodes and syntax. It belongs to the document. The **decode tables** say how one datapath carries them out: the signals for each instruction, and how `ALUOp` and `funct` choose the ALU's operation. They are settings of `Control` and `AluControl`.

Two datapaths can then share an instruction set and run the same program, each with its own signals (#47).

## Related

[Live Edit](Live%20Edit.md) says what undo and revisions do for the person editing. [Datamodel](Datamodel.md) has the file format as it is today.
