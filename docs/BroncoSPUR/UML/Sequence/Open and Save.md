# Open and Save

How a circuit is opened (from the picker, an imported file, or the last visit), and how dragging and bend-point edits are autosaved and exported.

**Covers:** [App.tsx `App`](../../../../src/App.tsx#L26-L71), [App.tsx `importFile`](../../../../src/App.tsx#L99), [src/ui/autosave.ts](../../../../src/ui/autosave.ts), [FileMenu.tsx `download`](../../../../src/ui/FileMenu.tsx#L26), [sim/tools/circuitFile.ts](../../../../src/sim/tools/circuitFile.ts)
**Checked against:** `3fecbd7`

```mermaid
sequenceDiagram
  actor User
  participant App as App (App.tsx)
  participant AS as autosave.ts
  participant CF as sim/tools/circuitFile.ts
  participant LS as localStorage
  participant WB as Workbench

  Note over App,LS: First render
  App->>AS: loadStore(templates)
  AS->>LS: getItem("broncospur-circuit")
  LS-->>AS: text or null
  AS-->>App: Store (broken parts dropped)
  App->>AS: openFrom(store, templates, DEFAULT_TEMPLATE)
  AS->>CF: parseCircuit(imported.file), if the imported circuit is open
  AS-->>App: OpenCircuit (falls back to the default template)
  App->>WB: render, keyed by workbenchKey

  Note over User,WB: Pick a circuit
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

  Note over User,WB: Import a file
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

  Note over User,WB: Drag a component or edit a bend point
  User->>WB: drag stop / bend edit
  WB->>App: onMove(positions) / onBends(bends)
  App->>AS: remember(store, open)
  Note right of AS: template: positions and bends by name<br/>imported: the whole file as JSON

  App->>AS: saveStore(store), on every Store change
  AS->>LS: setItem (errors ignored)

  Note over User,WB: Export
  User->>WB: File ▸ Export
  WB->>CF: circuitJson(open.circuit)
  WB-->>User: download .json
```

## Reading it

- `App` holds two pieces of state: the `Store` (what's saved) and the `OpenCircuit` (what's showing) ([App.tsx:28-29](../../../../src/App.tsx#L28-L29)). Every Store change is written to localStorage by one effect ([App.tsx:36](../../../../src/App.tsx#L36)).
- Picking a circuit ([`pick`, App.tsx:48](../../../../src/App.tsx#L48)) and importing one both end in `openCircuit` ([App.tsx:43](../../../../src/App.tsx#L43)), which bumps `workbenchKey` so the Workbench starts over with a new simulator.
- Opening and editing save differently. Opening a template only records which one is open ([`markOpen`, autosave.ts:117](../../../../src/ui/autosave.ts#L117)), so it keeps following its code layout until it's dragged. Dragging or editing a bend point saves the whole layout ([`remember`, autosave.ts:100](../../../../src/ui/autosave.ts#L100)).
- A template is saved by name, as positions and bend points only. Its components and wires always come from code. An imported circuit is saved whole, in the same JSON as an exported file.
- Reading never throws. `decodeStore` drops broken parts and layouts for templates that no longer exist ([autosave.ts:139](../../../../src/ui/autosave.ts#L139)), and `openFrom` falls back to the default template ([autosave.ts:79](../../../../src/ui/autosave.ts#L79)).
- An import is checked twice: once for shape, and once by building a `Simulator` from it ([circuitFile.ts:43-47](../../../../src/sim/tools/circuitFile.ts#L43-L47)). See [[UML/Sequence/Build Simulator|Build Simulator]].
- Reset layout ([App.tsx:58](../../../../src/App.tsx#L58)) is drawn nowhere here. A template forgets its saved layout ([`forget`, autosave.ts:123](../../../../src/ui/autosave.ts#L123)); an imported circuit saves the layout it was opened with.
