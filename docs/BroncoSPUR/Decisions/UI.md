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
- **Removed from the mockup:**
  - The **Clock** component. There's one global clock, which is the Step button (see [[Simulation Semantics]]).
  - The moving "active wire" highlight. Everything settles at once, and active-path dimming is deferred.

### Wire values

- **Data wires** show their value only on hover. Clicking a wire **pins** its tooltip:
  - Only one pin exists at a time. Pinning another wire moves it.
  - The pin stays through Step and Back and shows the new value.
  - Reset or a click on empty canvas clears it.
- **Format toggle:**
  - Next to the value, it cycles **hex → binary → decimal**.
  - It appears on every wire wider than 1 bit. On 1-bit wires all three formats look the same.
  - The choice is stored per **driving port** (e.g. `alu.out`), so every wire fanning out from that port, and the Inspector, show the same format.
  - Defaults are binary for **≤5 bits** (`rs`/`rt`/`rd`, `shamt`) and hex otherwise.
  - Binary is grouped in 4s (`0000 1000 …`). Decimal is signed for 16- and 32-bit values and unsigned otherwise.
  - Choices survive Step, Back, Reset and switching programs. They clear on page reload (persisting them is part of Horizon 2's localStorage work).
- **Control wires** are thin and drawn in **amber**. Each has an always-on value label (`ALUSrc = 1`) in the same color, and labels with value 0 are **dimmed**, not hidden. That's because 0 is a real choice for mux selects (`MemtoReg = 0` in `add`) and for multi-bit codes (`0000` = AND).
- A wire counts as control if its **source component's type is `Control` or `AluControl`**. The UI works this out itself, so the `Circuit` JSON doesn't change. See "Arbitrary control sources" below for what has to change later.

### Color

- **Lime:** "changed since the previous cycle," used for registers, memory and the PC. It always compares cycle N−1 with N, including after Back, so a given cycle always looks the same. Reset clears it. Lime is also the primary-action accent.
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
