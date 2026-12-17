---
title: "Workbench modes and stepping"
---

What states the workbench can be in and what moves it between them: Simulate and Edit, and, while simulating, whether it can step.

**Covers:** [src/ui/mode.ts](../../../../../../src/ui/mode.ts), [App.tsx mode state](../../../../../../src/App.tsx#L34), [SimContext.ts `canStep` and `error`](../../../../../../src/ui/SimContext.ts#L161), [program.ts `atProgramEnd`](../../../../../../src/ui/program.ts#L20)
**Checked against:** `3fecbd7`

```mermaid
stateDiagram-v2
  [*] --> Simulate
  state Simulate {
    [*] --> Ready
    Ready --> Ready : step() / back()
    Ready --> Error : a component throws
    Error --> Ready : back() or reset()
    Ready --> Ended : end of program (canStep false)
    Ended --> Ready : back() or reset()
  }
  Simulate --> Edit : toggle
  Edit --> Simulate : toggle
  note right of Edit
    adds library, wire tool, Undo/Redo
    Step and Back still work
    ⌘Z = undo here, swallowed in Simulate
  end note
```

## Reading it

- The mode is App state ([App.tsx:34](../../../../../../src/App.tsx#L34)), handed down through `ModeContext` ([mode.ts:10](../../../../../../src/ui/mode.ts#L10)). Simulate is the default.
- `canStep` is `!error && !atProgramEnd(...)` ([SimContext.ts:161](../../../../../../src/ui/SimContext.ts#L161)). Ended means the PC has passed the last loaded instruction ([program.ts:20](../../../../../../src/ui/program.ts#L20)).
- Key meanings per mode are in [`keyAction` (mode.ts:32)](../../../../../../src/ui/mode.ts#L32): ← and → in both modes, ⌘Z / ⇧⌘Z undo and redo in Edit, swallowed in Simulate. Undo and Redo do nothing yet; they wait for the change log (#25).
- The Error and Ended states are drawn inside Simulate for clarity, but stepping works the same in Edit.
