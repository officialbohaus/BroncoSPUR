# Sharing

Settled 2026-11-27.

## Decision

- **JSON export/import:** download and upload a circuit file.
- **localStorage autosave** of the current circuit.

This costs almost nothing because the datamodel is already plain, versioned JSON (see [[Datamodel]]).

**Deferred:** share-by-link (compressed JSON in the URL). It's easy to add later, but URL length limits need testing.

## Dec 2 cut

All of it is cut. The demo is a single fixed preset.

## Built (#14)

Decided with Brad 2026-12-10.

- **Circuit files** are written and checked by `circuitJson` and `parseCircuit` in `src/sim/tools/circuitFile.ts`. They live on the sim side because the format is the sim/editor contract ([[API Contract]]). Import is **strict about the circuit** (it rejects anything the `Simulator` can't build, saying why) and **forgiving about the layout** (missing positions are placed automatically; entries for unknown ids are dropped). The editor-side helpers (`withPositions`, `withBends`, file names) are in `src/ui/circuitFile.ts`.
- **File menu** in the header (a browser popover: Escape or an outside click closes it). **Export** downloads the open circuit as arranged, as `{ version, components, wires, layout }`, named in the menu (`single-cycle-mips.json`); **Import…** opens one. An imported circuit shows in the Circuit picker as "(imported)", and it's offered the bundled programs when it has exactly one `InstrMem`.
- **Autosave** (`src/ui/autosave.ts`) keeps one localStorage entry, `{ open, layouts, bends, imported }`: which circuit is open, the dragged layout and wire bend points **of each template** by name, and the imported circuit whole. A template is kept as positions and bend points only, so its components and wires always come from code and a template changed in code is never masked by an old copy. Its saved positions and bend points do win over the ones in code until Reset layout (saved bend points replace the template's own; an entry saved before bend points were kept leaves the template's own). A template's layout is saved only once it's dragged, not when it's opened, and Reset layout forgets it, so the template follows its code layout again (changed 2026-12-11 after the preflight review of #52). Each template keeps its own dragged layout when you switch away and back.
