---
title: "Sharing"
---

Settled 2026-11-27.

## Decision

- **JSON export/import:** download and upload a circuit file.
- **localStorage autosave** of the current circuit.

This costs almost nothing because the datamodel is already plain, versioned JSON (see [Datamodel](Datamodel.md)).

**Deferred:** share-by-link (compressed JSON in the URL). It's easy to add later, but URL length limits need testing.

## Dec 2 cut

All of it is cut. The demo is a single fixed preset.

## Built (#14)

Decided with Brad 2026-12-10.

- **Circuit files** are written and checked by `circuitJson` and `parseCircuit` in `src/sim/tools/circuitFile.ts`. They live on the sim side because the format is the sim/editor contract ([API Contract](../API%20Contract.md)). Import **opens a circuit with errors** and lists them ([Circuit Document](Circuit%20Document.md), #140; until then it refused one). It still refuses a file that isn't a circuit, and one with repeated or unusable ids. It's **forgiving about the layout** (missing positions are placed automatically; entries for unknown ids are dropped). Matching a layout to its circuit (`withLayout`) is in `src/session/layout.ts`, and file names are in `src/ui/files/fileNames.ts`.
- **File menu** in the header (a browser popover: Escape or an outside click closes it). **Export** downloads the open circuit as arranged, as `{ version, components, wires, layout }`, named in the menu (`single-cycle-mips.json`); **Import…** opens one. An imported circuit shows in the Circuit picker as "(imported)", and it's offered the bundled programs when it has exactly one `InstrMem`.
- **Autosave** (`src/ui/files/autosave.ts`) follows the open circuit's [document](Circuit%20Document.md): it's written after each edit to the circuit or the layout (#140). Picking a program writes nothing, since the program isn't saved. It keeps one localStorage entry, an `AutosaveEntry` `{ version: 2, open, layouts, imported }`: which circuit is open, the whole `Layout` **of each template** whose layout you've edited, keyed by name, and the imported circuit. A template is kept as its layout only, so its components and wires always come from code. Its saved layout wins over the one in code until Reset layout, **even when the layout in code improves** (decided 2026-12-12 for #68: if you edited a template's layout, a better default shouldn't erase that). The imported circuit is kept as its file **as imported**, which is where Reset layout goes back to, plus its layout as edited, errors and all: one that a later version can't simulate (a component type was renamed, say) opens with the problem listed (#55, fixed 2026-12-12: the edited layout used to overwrite the file, so Reset did nothing after a reload). If its saved text can't be read at all, the default template opens in its place, with a notice that says why, and the text stays in the autosave (#54). A version 1 entry (`{ open, layouts, bends, imported }`, positions and bend points apart) is still read and converted; an imported circuit saved by version 1 keeps its edited layout as its home, since the original was overwritten. A template's layout is saved only after a layout edit (moving a component or bend point), not when it's opened, and Reset layout forgets it, so the template follows its code layout again (changed 2026-12-11 after the preflight review of #52). Each template keeps its own layout as edited when you switch away and back.
