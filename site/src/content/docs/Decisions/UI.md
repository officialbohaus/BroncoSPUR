---
title: "UI"
---

Settled 2026-11-28 by grilling the Figma mockup (`History/mockups/figma-canvas-2026-11-27.png`) against [Scope](../History/Scope.md). Piper has signed off.

## The mockup's role

- The mockup is the **Horizon 2 vision**: an editor with a component library, a wire tool, undo/redo, save and Run. The Dec 2 screen below is a stripped-down version of it that keeps its visual style.
- It's a **visual reference only**. None of the code from the Figma Make export (a separate app with Tailwind and its own canvas) is reused, and the export was removed from the repo on 2026-12-09. Colors, spacing and the panel style are copied over by hand.

## Dec 2 screen

### Header

- Shows the BroncoSPUR name.
- *(Added 2026-12-11)* The subtitle under the name, "Datapath simulator · docs", links to the docs site in a new tab: the copy deployed with the app (`docs/` beside it), or the published one under `npm run dev`.
- The circuit dropdown becomes a **program selector** for the 1–2 bundled demo programs. Switching programs resets the sim.
- "Saved" and the menu are hidden until Horizon 2.

### Toolbar

- On-screen **Back · Step · Reset** buttons only. There are no keyboard shortcuts yet, and no Start/Run.
- *(Changed 2026-12-03)* The buttons sit in the **program strip**, beside the current instruction's card (Step first), rather than floating at the top right of the canvas. While the strip is collapsed they move into its header.
- Back is disabled at cycle 0 or when the history runs out.
- Step is disabled once the PC is past the last loaded instruction (the same halt condition Run will use). The instruction slot then shows `— end of program —`.
- The mockup's select/wire/undo/redo palette is left out.
- A cycle chip at the bottom left shows `Cycle 004`, with no IDLE/RUNNING status. *(Cut 2026-12-03: the program strip's instruction card shows the cycle.)*

### Left panel

The mockup's library slot becomes the state panel. Every section can be collapsed, and the collapsed state doesn't persist across reloads.

1. **Inspector** (top): the selected node's name (or its id when it has none) and type, all its port values, and its state if it has any (the PC value, a memory's touched addresses). A named node shows its id too, since problems and ports go by it. A port with no value shows "–", and a component that can't be read shows a note saying so in place of its ports. *(Names, "–" and the note added 2026-12-22, #140.)* For the RegFile, it shows only the registers the current instruction reads or writes. The full list is in Registers.
2. **PC and current instruction**, both in hex, e.g. `0x0040_0008  lw $t1, 4($t0)`. *(Replaced 2026-12-03 by the program strip's focus; see "Instruction tracing".)*
3. **Registers**: all 32, shown as name and number (`$t0 / 8`). One format toggle in the section header, defaulting to hex plus signed decimal. *(Changed 2026-12-03: the toggle is gone, and listed registers are chips; see below.)* Only some are listed in full: the **special** registers (`$zero`, `$gp`, `$sp`, `$fp`, `$ra`), any whose value isn't its **starting value** (the RegFile's `init`, else 0), and any that has been **written**, even back to the same value. Listed registers are a **two-column grid of chips**, like the canvas's port chips: the name side has the register name as the most prominent text (`$t0`) with its number in decimal and hex beneath (`8 · 0x08`); the value side shows the value in **signed decimal**, and the full hex word (`0x0000_0005`) pops up while it's hovered or focused. A register that changed on the last step has a lime border and value. *(Chosen 2026-12-03 from a prototype of three options, chip rows, a chip grid and a register-file layout like the canvas node, kept as the local tag `prototype/register-chips`; the chip grid won, with the name, number and hex added.)* The rest are **hidden**: listed compactly by name in a wrapping block headed "Hidden"; hovering a name shows its number and value. **Clicking a register's name** moves it between the full list and Hidden, overriding the automatic choice either way; the choice lasts across Step, Back, Reset and program switches, and clears on reload. A hidden name is **lime with a glow** if the register changed on the last step, **white** if it holds a nonzero value other than its starting value, and gray otherwise.
4. **Data memory**: only addresses that have been written or were preloaded. One header toggle. *(Added 2026-12-03)* Address and value are distinct fields under **Address** and **Value** headings: the address in short hex (`0x04`, as on the canvas's data memory node) in a dimmed, outlined key field, and the value as the full bright 32-bit word (`0x0000_0008`) with its decimal beside it. The toggle changes only the value. The section starts collapsed and expands the first time a `lw`/`sw` touches memory.

All four start expanded except Data memory.

### Canvas

- React Flow with **step (orthogonal) edges**, built-in zoom controls and `fitView`. There's no custom zoom widget, selection chip or "?" button.
- Each port is a **named handle**, placed on the side and in the order the visual registry gives (see [Datamodel](Datamodel.md)). Boxes grow with their number of ports.
- **Ports on the grid** *(added 2026-11-30)*: ports on a side are spaced a whole number of 16px grid units apart, centred on the side, and node heights round to 32px, so every port lands on a grid line. Two ports either line up exactly, giving a straight wire, or are at least a grid step apart, never a few pixels off (which the router drew as a tiny jog). Preset positions must be on the grid too; the preset tests check it.
- **Two node tiers** in the registry:
  - Major units (PC, InstrMem, RegFile, ALU, DataMem, Control, AluControl) are full cards with an icon.
  - Everything else (Slice taps, Constant, ShiftLeft2, SignExtend, gates, adders, muxes) is a compact pill or tap with handles and a short label.
- **Card text:** the title is the component's name, or its id (`aluSrcMux`) when it has none, and the subtitle is the registry's type name (`Mux`). *(Swapped 2026-12-01: the id names the specific part, which is what the demo talks about.)* *(Names added 2026-12-22, #140.)*
- **Selection:** clicking a node selects it and fills the Inspector. Clicking empty canvas deselects it. *(Added 2026-12-01)* The selected node's input and output wires turn lime with a faint glow, drawn above the other wires so the color stays solid where routes share a path; its control wires show their dashed route back to Control. *(Changed 2026-12-08)* A selected node's wire that is also on a shown field trace joins the trace's combination as a **lime stripe** (`rs` + selected, or `rs` + selected + `other`) instead of being hidden by the trace; it goes when the node is unselected.
- **Rearranging** *(added 2026-11-28)*: nodes can be dragged, snapping to the 16px grid. This only changes layout, which the sim ignores, so nothing rebuilds and the API contract is unaffected. Dragged positions are autosaved ([Sharing](Sharing.md)). A **Copy layout** button puts the current arrangement on the clipboard as a preset's `layout` block, for pasting into `src/presets/`, and **Reset layout** moves every node back. Connecting, deleting and other editing are still Horizon 2. *(Added 2026-12-11, #16)* **Bend points:** in Edit mode, double-clicking a data wire adds a bend point (snapped to the grid) that the wire is routed through; the clicked wire shows its points as handles to drag or double-click away. They're autosaved, exported, written by Copy layout and put back by Reset layout. Control wires take none.
- **Removed from the mockup:**
  - The **Clock** component. There's one global clock, which is the Step button (see [Simulation Semantics](Simulation%20Semantics.md)).
  - The moving "active wire" animation. Everything settles at once. *(Changed 2026-12-01: what's used this cycle is now highlighted, without motion; see "Schematic visuals".)*

### Wire routing *(added 2026-11-28, `wire-routing` branch)*

- Wires are routed around nodes by **libavoid** (`libavoid-js`, a WebAssembly build of the Adaptagrams router), replacing React Flow's step edges, which ignore nodes. Chosen over `react-flow-smart-edge` because it also **keeps parallel wires apart**, which a datapath full of 32-bit buses needs.
- Each node's box, grown by the 8px the port chips stick out, is an obstacle. Each port is a fixed pin at its chip's tip, facing out of its side, and each wire is one connector. Wire ends never slide along a node's edge.
- **Fan-out:** wires driven by the same output may overlap, so they share a trunk and branch off, with a **junction dot** at each split, as on a schematic. Wires from different outputs are always nudged apart.
- **Wire jumps:** where wires from different outputs cross, the horizontal one jumps the vertical one with a small arc (radius 5px), as on a schematic. Crossings closer together than one jump merge into a single wider arc over the whole bundle. There are no jumps between wires from the same output (they meet at a junction dot instead), or within 2px of a bend or a port.
- Routing reruns whenever a node moves or resizes, including live during a drag. About 50ms for a MIPS-sized circuit (25 nodes, 60 wires), with libavoid's optional "unifying nudging" pre-pass turned off; with it on, about 900ms. A test guards this.
- Until the WebAssembly module loads, or if a wire can't be routed, it's drawn as a plain step edge.
- **Layout needs room:** libavoid keeps 8px between wires and nodes, so in gaps narrower than about 40px parallel wires get squeezed to a couple of pixels apart. Leave room between columns when laying out a preset.
- Icons come from **Lucide** (`lucide-react`, ISC; some icons MIT via Feather), drawn at a 1.7px stroke to keep the mockup's line style. The ALU is hand-drawn in Lucide's format, since Lucide has none (#44). Its license is in `THIRD_PARTY_NOTICES.md`.
- `libavoid-js` is **LGPL-2.1**, the only non-permissive dependency. Its `.wasm` is shipped as a separate file and loaded at runtime.

### Wire values

- **Port chips** *(added 2026-11-28)*: every port is drawn as a chip that sticks out a little past its node's edge, with the handle at the chip's tip so wires meet the port rather than the body. Output chips read `name | value` (`sum | 0x0000_0010`), with a vertical divider between the two, so values can be read without selecting anything. Clicking the name collapses the value and back. A collapsed chip keeps a hatched sliver of its value window after the divider, so it's clear a value is folded away, and clicking the sliver expands it; clicking the value cycles its format. Collapsed state is per port and lasts until reload. Outputs of `Constant` (the value is in the title) and of `Control`/`AluControl` (their wires carry labels) show no value. Every input always has a chip naming its port. The only ports without a chip are outputs with no value to show on a pill (a `Constant`'s `out`), which are drawn as a bare handle.
- **Hovering a port chip** *(added 2026-11-28)* highlights its wires, drawn thicker and brighter: every wire an output drives (with its junction dots), or the single wire feeding an input. No value labels appear, since the chip already shows the value.
- **Data wires** also show their value on hover. Clicking a wire **pins** its tooltip:
  - Only one pin exists at a time. Pinning another wire moves it.
  - The pin stays through Step and Back and shows the new value.
  - Reset or a click on empty canvas clears it.
- **Format toggle:**
  - On an output chip's value or a pinned tooltip, it cycles **hex → binary → decimal**.
  - It appears on every wire wider than 1 bit. On 1-bit wires all three formats look the same.
  - The choice is stored per **driving port** (e.g. `alu.out`), so the port's chip, every wire fanning out from it, and the Inspector show the same format.
  - Defaults are binary for **≤5 bits** (`rs`/`rt`/`rd`, `shamt`) and hex otherwise.
  - Binary is grouped in 4s (`0000 1000 …`). Decimal is signed for 16- and 32-bit values and unsigned otherwise.
  - *(added 2026-11-28)* On port chips and wire labels, long values wrap onto several right-aligned lines in smaller text, so a chip stays close to the same size whichever format is chosen: hex wider than 16 bits takes one line per 16 bits (`0x0040` / `0008`), and binary wider than 8 bits takes one line per byte (`0000 0000` ×4). Decimal, 1-bit and narrower values stay on one full-size line. A node spreads its ports out when chips get taller. The Inspector keeps values on one line.
  - Choices survive Step, Back, Reset and switching programs. They clear on page reload (persisting them is part of Horizon 2's localStorage work).
- **Control wires** are amber and drawn broken: see "Schematic visuals" below. *(Until 2026-12-01 they were full thin wires, each with an always-on label like `ALUSrc = 1`, dimmed at 0. That look was removed with the variant switcher.)*
- A wire counts as control if its **source component's type is `Control` or `AluControl`**. The UI works this out itself, so the `Circuit` JSON doesn't change. *(Changed 2026-12-22, #139: each component lists its control outputs.)* See "Arbitrary control sources" below for what has to change later.

### Schematic visuals *(added 2026-11-30, the only look from 2026-12-01)*

Prototyped on the `control-visuals` branch as one of three variants (A inline, B mechanical, C schematic) and adopted as C. On 2026-12-01 the other variants, the original look and the switcher were removed, so this is the only look. The code is in `src/ui/canvas/bodies/` (see [Nodes and Port Chips](../Code/Nodes%20and%20Port%20Chips.md)); the prototype is preserved on the `control-visuals` branch.

**The rule: a control signal is drawn inside what it controls**, so its effect is visible where it happens rather than only as a value on a wire.

- **Mux:** a P&H trapezoid drawn as a switch. A straight line runs in from the output to a pivot, and a lever swings to whichever input `sel` picks. The inputs are labeled `0`/`1`.
- **ALU:** the notched P&H outline, with the current operation as an expression (`a + b`) and a strip of all five operations with the current one lit.
- **Slice:** a small parallelogram with no port chips. A thin strip shows every input bit (a plain line when the circuit can't run, so it doesn't read as zeros), with the sliced range outlined; leader lines run from it to a box below holding the sliced bits written out, like a magnification drawing. Every slice of the same input width is the same size (room for a 16-bit field).
- **Control:** its outputs are on the bottom edge, in P&H Figure 4.18's column order (`RegDst ALUSrc MemtoReg RegWrite MemRead MemWrite Branch ALUOp`). The body shows the current decode-table row as a strip of digits, each above the port it drives with the signal's name running up from it, so it reads like the textbook table (`0 1 1 1 1 0 0 00` for `lw`). A don't-care shows `X`. The header decodes the opcode (`lw 100011`).
- **Register file:** three fixed rows, for the registers on `readReg1`, `readReg2` and `writeReg`, as `number | value` pills with the register name beside each. The write row shows the incoming value (`← 0x0000_0005`) while `regWrite` is 1, and is dimmed otherwise. The other registers are in the side panel.
- **Instruction memory:** a drum of five rows: the instruction at the PC in the middle, two before and two after, shrinking and fading with distance, rolling when the PC moves. Each row has the address, the word and its disassembly.
- **Data memory:** the preloaded or written words, plus the address being read or written now.
- **Input chips** also show their value, mirrored (`value | name`) and collapsed by default; clicking the name opens it.

**What's used this cycle.** The UI works backwards from the clock edge to find which inputs are actually used: the PC's `d` always, the register write inputs only while `regWrite` is 1, a mux's selected input but not the other, the DataMem's address only while reading or writing, and so on (`src/session/activity.ts`, from what each component says it uses). Wires and ports that feed something used are **active**; the rest are inactive.

**Broken control wires.** Control wires aren't drawn in full, as in an architectural drawing. Each is two short stubs ending in a break mark (`//`): one leaving the Control output and one leaving the port it drives. The driven port's chip is the entry point: it's amber and reads `value | SignalName`. Hovering either end, or selecting the node, shows the full path dashed. Control wires are left out of routing, so data wires get the room.

### Color

- **White:** active data, meaning wires, ports and values used this cycle (the read rows of the register file, the instruction at the PC). **Gray:** inactive data.
- **Lime:**
  - **"Changed since the previous cycle."** On the canvas, a value that changed on the last clock edge flashes lime, then fades to its normal color over 1.6s, so a change is noticed without the canvas staying lime: port chips, the hatch of a collapsed chip, wire labels and the register and memory rows. The side panel and the Inspector keep changed values lime for the whole cycle. The Session compares whole cycles (`src/session/changes.ts`), always cycle N−1 with N, including after Back, so a given cycle always looks the same. Reset clears it.
  - The wires of the **selected node** (added 2026-12-01).
  - The primary-action accent.
- **Amber:** control. A control chip, its stubs and its digit on the Control node are amber only when the signal is **used this cycle and nonzero**; otherwise they're dim. This includes multi-bit codes, so `ALUOp = 00` is dim even though it means "add". Becoming lit or dim fades over 0.6s, and a signal that changes between two nonzero values while used flares bright amber and settles over 1.4s. With reduced motion, these effects are switched off.
- The theme is dark. *(Added 2026-12-01)* A **light theme** is the projector fallback, switched with the **Light / Dark** button in the header and remembered across reloads. It keeps the same roles retuned for a white canvas: active data is near-black instead of white, and lime and amber are darkened to read on white.

### Sizing

- All interface text and spacing outside the canvas is in `rem`, and an on-screen **A− / A+** control picks **Compact / Default / Projector**. Default text is at least 13px for anything the audience reads.
- The canvas scales separately through its own zoom.
- The smallest supported window is a 1280px laptop. Phones are out of scope.
- Test on the room's projector during the Tue 12/1 rehearsal.

## Instruction tracing *(settled 2026-12-03, `instruction-tracing` branch)*

Settled 2026-12-03 by grilling gaps found in a review of the UI: the canvas shows *which* parts the current instruction uses, but not how it got there, which field of the instruction a wire carries, or what earlier cycles did. Two features answer that, built in this order: the **trace strip** (now the program strip) first, then **linking the instruction to the datapath**, which reuses the strip's per-field disassembly.

### Program strip *(replaced the trace strip 2026-12-03)*

- A strip **under the canvas only** (the left panel stays full height), a fixed height, collapsible, not resizable, with clear space at the bottom. The step controls moved into the strip, and the canvas's cycle chip was cut *(both 2026-12-03)*. It replaces the panel's "PC and instruction" section. Collapsed, its header shows the current instruction.
- **Focus** (left): the current instruction on a **card**, with the cycle and PC, the **current instruction large**, its word in hex beneath it (lit bit by bit by the shown traces), and **what Step will do** (labelled "On Step"):
  - register write: `$t3 ← 8`; a load also names its source: `$t3 ← 8 (mem[0x0])`
  - store: `mem[0x4] ← 3`
  - branch: `taken → 0x18` or `not taken`. *(2026-12-22)* No effect is shown when the instruction address doesn't come from a Register, since nothing can branch.
  - a write to `$zero`: `$zero ← 6 (discarded)`

  Values are signed decimal and addresses hex, whatever the panel's format toggles say. Past the last instruction it reads `— end of program —`.
- *(Added 2026-12-03)* The **previous instruction** is a card **tucked behind** the current one: only its top edge shows, with its cycle and instruction. **Clicking it is Back**; it lifts on hover and shows a Back hint. It isn't there at cycle 0 or once the history runs out (when Back is disabled).
- *(Added 2026-12-03)* **Stepping animates the cards**, so a step reads as movement rather than an instant swap: on Step the old card slides back into the tucked slot as the new card rises in front of it; on Back the front card drops out of the panel, uncovering the tucked card as it comes forward. *(Refined 2026-12-03)* A card going back **crossfades** from its full front contents to the back card's header (cycle and instruction), and coming forward runs the same in reverse. A version that flew the cycle and instruction from their front positions into the header was tried and dropped: the moving text didn't look right. It's snappy, about a fifth of a second, with the new card rising at once rather than after the old one has moved. Reset and program switches jump without animating, and the animation is off under reduced motion. The step controls (Back · Step · Reset) are a column beside the cards.
- **Program** (right): **every loaded instruction** (address, word, disassembly) with a **▶ pointer at the running line**, always on screen: whenever the line changes the listing scrolls smoothly to centre it (as far as the ends allow), the lines fading out at the top and bottom edges. Past the last instruction the pointer moves to an end-of-program line.
- **No cycle history.** The first version (2026-12-03) was a table of one row per cycle (cycle · PC · instruction · effect) where clicking a row stepped back to it; the program listing replaced it, and Back and Reset are the ways back. The UI still keeps one row per cycle internally, for the pending effect and for which registers have been written.

### Linking the instruction to the datapath

- **Tokens:** each register maps to its field's slice (`rs`, `rt` or `rd`), the immediate to `imm`, and the mnemonic to `opcode` (plus `funct` for R-type). In `4($t0)`, `4` is `imm` and `$t0` is `rs`.
- Only the **current instruction** links: the program strip's focus and the drum's middle row. *(Added 2026-12-03)* The focus also shows the **instruction word in hex** under the text (`0x8C0B_0000`), lit by the shown traces. Fields don't line up with hex digits (`rs` is bits 25–21), so each digit is coloured **bit by bit**, a digit shared by two fields showing both hues in proportion, with a thin four-segment bar under each digit marking exactly which bits are lit.
- **Both directions:** hovering a token lights its trace on the canvas; hovering any wire or port on a trace lights its token. Clicking a token **pins** the trace; clicking it again unpins it, and clicking empty canvas unpins them all. *(Changed 2026-12-03: several traces can be pinned at once; it was one.)*
- **How far a trace reaches:** forward along this cycle's active wires. ~~It continues through a component's output only if every **non-control** input that output depends on this cycle is already on the trace; otherwise it **stops at that input port**.~~ *(Changed 2026-12-08)* It continues through every component it feeds, to where it's consumed on the clock edge (or stops at a control input). Where it's combined with a **non-control** input that isn't traced, the output goes on carrying the trace plus **`other`**, the untraced part of the value. `other` has no hue: the wire alternates between the trace's hue and its plain untraced look, and chips and end rings leave its slot empty. So `rs` alone on an `add` runs through the ALU to `writeData` striped cyan and white, and `imm` on `beq` runs through the branch adder to `pc.d`. Traces that meet still combine with no `other` (`rs` + `rt` through the ALU).
- **Combining** *(added 2026-12-03)*: the pinned and hovered traces are computed together, and "on the trace" means on *any* of them. So where two meet, they go on as a **combination**: with `rs` and `rt` pinned on an `add`, the ALU's output carries both, through the write-back mux to `writeData`. A single trace goes on with `other` (see above). An output carries the fields of its non-control inputs; control inputs don't pass theirs on, so a mux's `sel` stays an end for the mnemonic while `rt` goes through. A memory read is treated like the register file: a traced address goes on as the loaded word (`lw`: `rs` + `imm` → `dmem.addr` → `readData` → `writeData`). "Depends on" is what each component says it uses (`cycle.usedByOutput`), so no component needs a special case. In the MIPS preset: `rs` runs through the ALU (with `other` past it); `rt` through the ALU, to `dmem.writeData` or to `writeReg` depending on the instruction; `imm` through `signExt` and the ALU (and through `branchAdd` to `pc.d` on `beq`); the mnemonic through Control to its used control signals, and `funct` stops at `aluControl`.
- **Look:**
  - **one hue per field** *(changed 2026-12-03 from a single trace hue)*, the same every cycle: the mnemonic red, `rs` cyan, `rt` magenta, `rd` blue, `imm` violet (retuned for the light theme). They keep clear of white, gray, lime and amber, and the pairs that combine most (`rs`+`rt`, `rs`+`imm`) are far apart. The tokens in the text take their field's hue too.
  - a trace's wires and port chips in its hue, its Slice node outlined with the Slice's own callout (the range on its bit strip, the lens and leaders, the sliced bits and their indices) in that hue *(callout added 2026-12-03)*, and an **end marker** (a ring) on the port where it stops, so "combined here" is visible
  - *(added 2026-12-03)* a register named by a lit register field (`rs`, `rt`, `rd`) is highlighted in the **Registers panel** in that field's hue, as on the canvas: a listed register's chip gets a coloured border and name (striped if two fields name it, as `$t1` in `add $t1, $t1, $t0`), and a hidden register's name is tinted. "Lit" is the same as for the tokens, so hovering a wire on a register field's trace lights the register too
  - a **combination** is drawn in **alternating stripes** of its fields' hues; a combined chip gets a striped border, and a ring where several stop is split between their hues
  - the mnemonic's control wires show their full dashed path
  - a **pinned** trace shows values along the way (`rs = 8`, `readData1 = 5`, …), and so does a combination that includes one; a hovered one doesn't, to avoid flicker
  - precedence: wire hover or tooltip pin > trace > selected node > active/inactive

### To revisit with a working build

- Whether stopping where a field is combined feels right in practice.
- Whether five hues and the stripes read well on the projector.
- **Pins across Step** are undecided. The current build keeps the pinned *fields* across Step (moving to the next instruction's `rs` token, say), each lit only while the instruction uses it; the alternative is that Step clears the pins.
- Whether a memory read should pass a trace on (address → loaded word) or stop at the address.

## Arbitrary control sources (Horizon 2)

Control signals will later come from sources other than `Control`/`AluControl`, starting with the manual switch bank in [Control Signals](Control%20Signals.md). These UI pieces would then need to change:

1. **Classification.** "The source type is `Control`/`AluControl`" stops working. There are two options:
   - A per-port `kind: "control"` flag in the visual registry. The contract stays the same.
   - Port or wire metadata in the `Circuit` JSON. This changes the contract, so it gets a dated entry in [API Contract](../API%20Contract.md).
2. **Dimming rule.** "Dim at 0" assumes 0 is the resting value. The schematic visuals currently dim every control signal at 0, a choice made 2026-12-01 to try out, even though for selects and codes 0 is a real choice (`MemtoReg = 0`, `ALUOp = 00` = add). Arbitrary signals may need their own inactive value, or a split between enables (where 0 means off) and selects (where 0 is a real choice).
3. **Don't-cares.** `X` simulates as 0 (see [Control Signals](Control%20Signals.md)), so wires and chips can't show `X` or dim it differently from a real 0. The Control node shows `X` only because it reads its own decode table (the `table` param). Doing it everywhere needs the sim to expose don't-care-ness, which changes the API.
4. **Label text.** Labels and entry chips now use the Control output's port name. Other sources may need a name taken from the destination port, or a custom name.
5. **Label density and fan-out.** With more labeled wires, decide whether a label appears once per source port or on every wire.
6. **Recomputing styling.** Control styling is currently computed once in `toFlow`. With the editor, it has to be recomputed after every structural edit.
7. **What's used.** Which inputs each component uses is a table of rules by type in `activeWires.ts`. A new stateful type gets no rule, so it isn't treated as consuming anything on the clock edge. This belongs on `ComponentDef` (e.g. `uses(inputs)`, next to `evaluate`), which is a sim API change.

> **Settled (2026-12-22, #139):** 1 and 7. Each component lists its control outputs (`controlOutputs`) and says which inputs it uses ([Layers](Layers.md#used-inputs-and-field-traces)).

## Horizon 2 parts of the mockup kept for later

The component library with search and **+**, the wire tool, undo/redo, the "Saved" indicator, the menu, Start/Run, and choosing a circuit from the header dropdown.
