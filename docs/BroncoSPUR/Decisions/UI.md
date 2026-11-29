# UI

Settled 2026-11-28 by grilling the Figma mockup (`mockups/figma-canvas-2026-11-27.png`) against [[Scope]]. Piper has signed off.

## The mockup's role

- The mockup is the **Horizon 2 vision**: an editor with a component library, a wire tool, undo/redo, save and Run. The Dec 2 screen below is a stripped-down version of it that keeps its visual style.
- It's a **visual reference only**. The Figma Make export (`Datapath Simulator Canvas/`, a separate app with Tailwind and its own canvas) isn't committed and its code isn't reused. Colors, spacing and the panel style are copied over by hand.

## Dec 2 screen

### Header

- Shows the BroncoSPUR name.
- The circuit dropdown becomes a **program selector** for the 1–2 bundled demo programs. Switching programs resets the sim.
- "Saved" and the menu are hidden until Horizon 2.

### Toolbar

- On-screen **Back · Step · Reset** buttons only. There are no keyboard shortcuts yet, and no Start/Run.
- Back is disabled at cycle 0 or when the history runs out.
- Step is disabled once the PC is past the last loaded instruction (the same halt condition Run will use). The instruction slot then shows `— end of program —`.
- The mockup's select/wire/undo/redo palette is left out.
- A cycle chip at the bottom left shows `Cycle 004`, with no IDLE/RUNNING status.

### Left panel

The mockup's library slot becomes the state panel. Every section can be collapsed, and the collapsed state doesn't persist across reloads.

1. **Inspector** (top): the selected node's registry name and id, all its port values, and its state if it has any (the PC value, a memory's touched addresses). For the RegFile, it shows only the registers the current instruction reads or writes. The full list is in Registers.
2. **PC and current instruction**, both in hex, e.g. `0x0040_0008  lw $t1, 4($t0)`.
3. **Registers**: all 32, shown as name and number (`$t0 / 8`). One format toggle in the section header, defaulting to hex plus signed decimal.
4. **Data memory**: only addresses that have been written or were preloaded. One header toggle. The section starts collapsed and expands the first time a `lw`/`sw` touches memory.

All four start expanded except Data memory.

### Canvas

- React Flow with **step (orthogonal) edges**, built-in zoom controls and `fitView`. There's no custom zoom widget, selection chip or "?" button.
- Each port is a **named handle**, placed on the side and in the order the visual registry gives (see [[Datamodel]]). Boxes grow with their number of ports.
- **Two node tiers** in the registry:
  - Major units (PC, InstrMem, RegFile, ALU, DataMem, Control, AluControl) are full cards with an icon.
  - Everything else (Slice taps, Constant, ShiftLeft2, SignExtend, gates, adders, muxes) is a compact pill or tap with handles and a short label.
- **Card text:** the title comes from the registry (`Mux`) and the subtitle is the component id (`alusrc_mux`). No label field is added to `Circuit`.
- **Selection:** clicking a node selects it and fills the Inspector. Clicking empty canvas deselects it.
- **Rearranging** *(added 2026-11-28)*: nodes can be dragged, snapping to the 16px grid. This only changes layout, which the sim ignores, so nothing rebuilds and the API contract is unaffected. Dragged positions aren't saved: a reload restores the preset's layout. A **Copy layout** button puts the current arrangement on the clipboard as a preset's `layout` block, for pasting into `src/presets/`, and **Reset layout** moves every node back. Connecting, deleting and other editing are still Horizon 2.
- **Removed from the mockup:**
  - The **Clock** component. There's one global clock, which is the Step button (see [[Simulation Semantics]]).
  - The moving "active wire" highlight. Everything settles at once, and active-path dimming is deferred.

### Wire routing *(added 2026-11-28, `wire-routing` branch)*

- Wires are routed around nodes by **libavoid** (`libavoid-js`, a WebAssembly build of the Adaptagrams router), replacing React Flow's step edges, which ignore nodes. Chosen over `react-flow-smart-edge` because it also **keeps parallel wires apart**, which a datapath full of 32-bit buses needs.
- Each node's box, grown by the 8px the port chips stick out, is an obstacle. Each port is a fixed pin at its chip's tip, facing out of its side, and each wire is one connector. Wire ends never slide along a node's edge.
- **Fan-out:** wires driven by the same output may overlap, so they share a trunk and branch off, with a **junction dot** at each split, as on a schematic. Wires from different outputs are always nudged apart.
- **Wire jumps:** where wires from different outputs cross, the horizontal one jumps the vertical one with a small arc (radius 5px), as on a schematic. Crossings closer together than one jump merge into a single wider arc over the whole bundle. There are no jumps between wires from the same output (they meet at a junction dot instead), or within 2px of a bend or a port.
- Routing reruns whenever a node moves or resizes, including live during a drag. About 50ms for a MIPS-sized circuit (25 nodes, 60 wires), with libavoid's optional "unifying nudging" pre-pass turned off; with it on, about 900ms. A test guards this.
- Until the WebAssembly module loads, or if a wire can't be routed, it's drawn as a plain step edge.
- **Layout needs room:** libavoid keeps 8px between wires and nodes, so in gaps narrower than about 40px parallel wires get squeezed to a couple of pixels apart. Leave room between columns when laying out a preset.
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
- **Control wires** are thin and drawn in **amber**. Each has an always-on value label (`ALUSrc = 1`) in the same color, and labels with value 0 are **dimmed**, not hidden. That's because 0 is a real choice for mux selects (`MemtoReg = 0` in `add`) and for multi-bit codes (`0000` = AND).
- A wire counts as control if its **source component's type is `Control` or `AluControl`**. The UI works this out itself, so the `Circuit` JSON doesn't change. See "Arbitrary control sources" below for what has to change later.

### Color

- **Lime:** "changed since the previous cycle," used for registers, memory and the PC, and *(added 2026-11-28)* for every output value that changed: port chip values, the hatch of a collapsed chip, wire value labels and the Inspector. Control labels stay amber. The UI keeps one snapshot of all outputs per cycle (`src/ui/changes.ts`). It always compares cycle N−1 with N, including after Back, so a given cycle always looks the same. Reset clears it. Lime is also the primary-action accent.
- **Amber:** control wires and their labels.
- **Neutral gray:** data wires.
- The theme is dark, with a light-theme fallback ready in case it washes out on the projector.

### Sizing

- All interface text and spacing outside the canvas is in `rem`, and an on-screen **A− / A+** control picks **Compact / Default / Projector**. Default text is at least 13px for anything the audience reads.
- The canvas scales separately through its own zoom.
- The smallest supported window is a 1280px laptop. Phones are out of scope.
- Test on the room's projector during the Tue 12/1 rehearsal.

## Arbitrary control sources (Horizon 2)

Control signals will later come from sources other than `Control`/`AluControl`, starting with the manual switch bank in [[Control Signals]]. These UI pieces would then need to change:

1. **Classification.** "The source type is `Control`/`AluControl`" stops working. There are two options:
   - A per-port `kind: "control"` flag in the visual registry. The contract stays the same.
   - Port or wire metadata in the `Circuit` JSON. This changes the contract (see [[API Contract]]), so Brad and Piper both have to agree.
2. **Dimming rule.** "Dim at 0" assumes 0 is the resting value. Arbitrary signals may need their own inactive value, or a split between enables (where 0 means off) and selects (where 0 is a real choice).
3. **Don't-cares.** `X` simulates as 0 (see [[Control Signals]]), so the canvas can't show `X` or dim it differently from a real 0. That needs the sim to expose don't-care-ness, which changes the API.
4. **Label text.** Labels now use the Control output's port name. Other sources may need a name taken from the destination port, or a custom name.
5. **Label density and fan-out.** With more labeled wires, decide whether a label appears once per source port or on every wire.
6. **Recomputing styling.** Control styling is currently computed once in `toFlow`. With the editor, it has to be recomputed after every structural edit.

## Horizon 2 parts of the mockup kept for later

The component library with search and **+**, the wire tool, undo/redo, the "Saved" indicator, the menu, Start/Run, and choosing a circuit from the header dropdown.
