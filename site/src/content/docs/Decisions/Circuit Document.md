---
title: "Circuit Document"
---

Settled 2026-12-22. **Not built yet:** this note records choices that several issues build on, so they are made once. How each is coded is decided in its own issue.

The **circuit document** is the one copy of the open circuit, which every edit goes through (#140). It belongs to the Session [layer](Layers.md), beside the cycles, because an edit made mid-run needs both.

## What was settled

| Choice | Why | Issue |
|---|---|---|
| **A broken circuit stays open**, with a list of all its problems. With an error in the list, Step is off. | Building a circuit passes through broken states. Refusing them, as today, would lose work. | #8, #140 |
| **A component has a permanent id and, optionally, a name.** Wires, layout and carried-over state use the id; the canvas shows the name, or the id when there is none. A deleted component's id isn't used again. | Renaming then touches nothing else, and existing files open unchanged. | #140 |
| **Undo keeps old versions.** The document is read-only, like a cycle: an edit makes a new one, and undo goes back to an earlier one. | No edit needs a reverse of its own. | #25, #140 |
| **The program is part of the document**, and later the instruction set is too. | They then save, share and undo with the circuit. The file format stays as it is until people can write their own programs. | #47, #140 |
| **What a component is can be read as data**: its one-line description, and each setting's type, default and limits. | The component library (#31) and the Inspector's form (#33) can be built from it. | #139 |
| **The instruction set is handed in**, with MIPS as the default, not built in. | Another instruction set can be supplied later (#110) without redoing the work. | #142 |

## The instruction set and the decode tables are kept apart

The **instruction set** says what the instructions are: their names, formats, opcodes and syntax. It belongs to the document. The **decode tables** say how one datapath carries them out: the signals for each instruction, and how `ALUOp` and `funct` choose the ALU's operation. They are settings of `Control` and `AluControl`.

Two datapaths can then share an instruction set and run the same program, each with its own signals (#47).

## Related

[Live Edit](Live%20Edit.md) says what undo and revisions do for the person editing. [Datamodel](Datamodel.md) has the file format as it is today.
