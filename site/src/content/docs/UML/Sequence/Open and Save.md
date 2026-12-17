---
title: "Open and Save"
---

How a circuit is opened (from the picker, an imported file, or the last visit), and how dragging and bend-point edits are autosaved and exported. The overview shows the five actions together; each section below draws one of them.

**Covers:** [App.tsx `App`](../../../../../../src/App.tsx#L26-L71), [App.tsx `importFile`](../../../../../../src/App.tsx#L104), [src/ui/autosave.ts](../../../../../../src/ui/autosave.ts), [FileMenu.tsx `download`](../../../../../../src/ui/FileMenu.tsx#L26), [sim/tools/circuitFile.ts](../../../../../../src/sim/tools/circuitFile.ts)
**Checked against:** `c16ffa9`

## Overview

```mermaid
flowchart LR
  first["Open the app"] --> open(["OpenCircuit<br/>what's showing"])
  pick["Pick a circuit"] --> open
  imp["Import a file"] --> open
  edit["Drag or edit a bend point"] -- remember --> store[("Store<br/>what's saved")]
  open -- markOpen --> store
  store -- saveStore --> ls[("localStorage")]
  ls -- loadStore --> first
  file[/"circuit .json"/] --> imp
  open --> exp["Export"] --> file
```

- `App` holds two pieces of state: the `Store` (what's saved) and the `OpenCircuit` (what's showing) ([App.tsx:28-29](../../../../../../src/App.tsx#L28-L29)). Every Store change is written to localStorage by one effect ([App.tsx:36](../../../../../../src/App.tsx#L36)).
- Three actions open a circuit. Picking and importing both end in `openCircuit` ([App.tsx:43](../../../../../../src/App.tsx#L43)), which bumps `workbenchKey` so the Workbench starts over with a new simulator.
- Opening and editing save differently. Opening a template only records which one is open ([`markOpen`, autosave.ts:117](../../../../../../src/ui/autosave.ts#L117)), so it keeps following its code layout until it's dragged. Dragging or editing a bend point saves the whole layout ([`remember`, autosave.ts:100](../../../../../../src/ui/autosave.ts#L100)).
- Reset layout ([App.tsx:58](../../../../../../src/App.tsx#L58)) is drawn nowhere here. A template forgets its saved layout ([`forget`, autosave.ts:123](../../../../../../src/ui/autosave.ts#L123)); an imported circuit saves the layout it was opened with.

## Open the app

On the first render, the saved Store is read back and the circuit it names is opened.

```mermaid
sequenceDiagram
  participant App as App (App.tsx)
  participant AS as autosave.ts
  participant CF as sim/tools/circuitFile.ts
  participant LS as localStorage
  participant WB as Workbench

  App->>AS: loadStore(templates)
  AS->>LS: getItem("broncospur-circuit")
  LS-->>AS: text or null
  AS-->>App: Store (broken parts dropped)
  App->>AS: openFrom(store, templates, DEFAULT_TEMPLATE)
  AS->>CF: parseCircuit(imported.file), if the imported circuit is open
  AS-->>App: OpenCircuit (falls back to the default template)
  App->>WB: render, keyed by workbenchKey
```

- Reading never throws. `decodeStore` drops broken parts and layouts for templates that no longer exist ([autosave.ts:139](../../../../../../src/ui/autosave.ts#L139)), and `openFrom` falls back to the default template ([autosave.ts:79](../../../../../../src/ui/autosave.ts#L79)).

## Pick a circuit

```mermaid
sequenceDiagram
  actor User
  participant WB as Workbench
  participant App as App (App.tsx)
  participant AS as autosave.ts
  participant CF as sim/tools/circuitFile.ts

  User->>WB: Circuit picker
  WB->>App: onPick(i)
  alt a template
    App->>AS: openTemplate(templates, i, store)
    AS-->>App: OpenCircuit at its saved layout, if any
  else the imported circuit
    App->>AS: openFrom(store with open = null)
    AS->>CF: parseCircuit(imported.file)
  end
  App->>AS: markOpen(store, open)
  App->>App: workbenchKey++ (new simulator)
```

- [`pick`, App.tsx:48](../../../../../../src/App.tsx#L48) opens a template at its saved layout ([`openTemplate`, autosave.ts:39](../../../../../../src/ui/autosave.ts#L39)), or parses the saved imported circuit again.

## Import a file

```mermaid
sequenceDiagram
  actor User
  participant WB as Workbench
  participant CF as sim/tools/circuitFile.ts
  participant App as App (App.tsx)
  participant AS as autosave.ts

  User->>WB: File ▸ Import
  WB->>CF: parseCircuit(text)
  CF->>CF: new Simulator(circuit) to check it
  alt parses and simulates
    WB->>App: onOpen(openImported(name, circuit))
    App->>AS: markOpen(store, open)
    App->>App: workbenchKey++ (new simulator)
  else throws
    WB->>WB: setImportError(message)
  end
```

- An import is checked twice: once for shape, and once by building a `Simulator` from it ([circuitFile.ts:43-47](../../../../../../src/sim/tools/circuitFile.ts#L43-L47)). See [Build Simulator](Build%20Simulator.md).
- The Store keeps one imported circuit, saved whole as soon as it opens, so a new import replaces the last one ([`markOpen`, autosave.ts:117](../../../../../../src/ui/autosave.ts#L117)).

## Drag or edit a bend point

```mermaid
sequenceDiagram
  actor User
  participant WB as Workbench
  participant App as App (App.tsx)
  participant AS as autosave.ts
  participant LS as localStorage

  User->>WB: drag stop / bend edit
  WB->>App: onMove(positions) / onBends(bends)
  App->>AS: remember(store, open)
  Note right of AS: template: positions and bends by name<br/>imported: the whole file as JSON
  App->>AS: saveStore(store), on every Store change
  AS->>LS: setItem (errors ignored)
```

- A template is saved by name, as positions and bend points only. Its components and wires always come from code. An imported circuit is saved whole, in the same JSON as an exported file ([`remember`, autosave.ts:100](../../../../../../src/ui/autosave.ts#L100)).
- A drag isn't a new opening: `workbenchKey` stays, so the simulator keeps its state.

## Export

```mermaid
sequenceDiagram
  actor User
  participant WB as Workbench
  participant CF as sim/tools/circuitFile.ts

  User->>WB: File ▸ Export
  WB->>CF: circuitJson(open.circuit)
  WB-->>User: download .json
```

- [`download`, FileMenu.tsx:26](../../../../../../src/ui/FileMenu.tsx#L26) writes the open circuit, with its current layout, as JSON ([`circuitJson`, circuitFile.ts:11](../../../../../../src/sim/tools/circuitFile.ts#L11)). The file can be imported again.
