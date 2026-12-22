---
title: "Vision"
---

What BroncoSPUR is becoming, who it's for and the ideas that shape it. What's being worked on now, and what comes next, is on the [BroncoSPUR Roadmap](https://github.com/users/officialbohaus/projects/3).

## What it is

BroncoSPUR is a tool for **building [datapaths](Glossary.md#datapath) and watching them run**. You place [components](Glossary.md#component) such as registers, an ALU, muxes and memories, wire them together, load a program, and step it one [clock edge](Glossary.md#clock-edge) at a time while every wire, [control signal](Glossary.md#control-signal), register and memory location shows its value. You can step back, too.

It comes with **presets**, starting with the MIPS single-cycle datapath from Patterson & Hennessy, so you can study a working design before changing it or building your own. A multi-cycle datapath is planned to join it later, running the same programs. The instruction set is meant to be yours to define as well: instruction formats, control signals and the decode table, with the assembler and disassembler following the definition.

It runs entirely in the browser. There's nothing to install and no account, and a [circuit](Glossary.md#circuit) is a plain JSON file you can save, share and reopen.

## Who it's for

- **Students** in computer architecture courses, who learn the datapath by stepping through it and then by changing it.
- **Instructors**, who want a datapath they can show in class and starter circuits they can hand out.
- **Contributors**, often students who took the course, who know MIPS and want to make the tool better for the next class.

## Principles

- **Make what's happening visible.** Values on wires, the control signals for the current instruction, and stepping forward and back are what turn a simulator into a teaching tool.
- **Control is drawn where it acts.** A control input is shown inside the component it controls, such as the path a mux selects, the operation an ALU performs or the bits a slice takes, not only as a label on a wire.
- **The simulator and the UI meet at a written contract.** The simulator knows nothing about the screen, and the UI knows nothing about how components compute. They meet at the circuit JSON and the [API Contract](API%20Contract.md).
- **Circuits are plain, versioned data.** Saving, sharing and starter circuits are small features because a whole design serializes cleanly.
- **The instruction set is pluggable.** Decoding and control are data, so another instruction set or datapath is a contained change.
- **Frontend only.** It's hosted free on GitHub Pages so anyone can try it from a link.

## Not planned for now

These have come up and been set aside. Any of them can come back as an initiative on the Roadmap.

- Designing your own components from gates.
- Benchmarking programs.
- Sharing a circuit by link.
- Pipelined or RISC-V presets.
- A server or user accounts.

## Where it came from

BroncoSPUR began as a course project, presented on 2026-12-02. The plans and schedule from that time are in [History](History/Overview.md).
