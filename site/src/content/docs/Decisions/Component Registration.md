---
title: "Component Registration"
---

Settled 2026-12-09, by grilling. Built on branch `component-registry`; the how-to will be [Adding a Component](../Code/Adding%20a%20Component.md).

**Goal:** adding a component type means adding one file. The sim registers it, circuit files are type-checked against it, and a generated reference sheet documents it. Nothing else on the sim side is edited by hand.

**Why:** registering a type used to mean editing `library.ts` by hand, documenting it by hand in [Component Library](../Code/Component%20Library.md)'s table, and remembering the UI's registry entry. The table drifted, and nothing said what a new component's docs had to contain. Writing circuit files also needed a reference to look at: every type's params, defaults and ports.

## Component files

- **One component per file**, at `src/sim/components/<Category>/<Type>.ts`. The **file name is the type name** (PascalCase), unique across all folders. `basic.ts`, `gates.ts`, `memory.ts`, `wiring.ts` and `control.ts` are split up.
- **Categories are folders.** They start as `State`, `Arithmetic`, `Wiring`, `Control` and `Logic`. A nested folder's category is its parent's name, a hyphen, then its own (`Logic/Gates/` → `Logic-Gates`), so folder names can't contain a hyphen. `Uncategorized/` is a real folder, allowed, and listed last.
- **A category is only for browsing.** It isn't part of the type name, so moving a file to another category changes only where it's listed; circuit files keep working.
- **Only components live in `components/`**, plus the generated `index.ts`. Helpers that aren't components (`ALU_OP`, the decode tables, gate helpers) move to `src/sim/shared/`.
- Rejected: an explicit `@category` tag (folders already group files, and can't disagree with a tag); a `type` constant inside the file (a second fact that could drift from the file name).

## Documentation lives in the code

> **Changed 2026-12-22 (#139):** the summary, the params and the port meanings are now data in the component file, and only `@example`, `@behavior` and `@note` stay in the doc comment. A file's default export is one object: `component({ summary, params, build })`.
> - **Why:** the app has to read them. The library (#31) shows the summary, and the Inspector (#33) builds its form from the params. A param's limits weren't written anywhere, so a width of 0 or "abc" was accepted.
> - **What answers the old objection:** a params object was rejected below because it could disagree with the factory. Here `build` is given its values from that object, already checked, so there's nothing to disagree with.
> - **Limits are errors:** a value outside them is listed by `checkCircuit`, and the circuit can't run until it's fixed.
> - **It's called `params`**, not settings, because circuit files and the [Glossary](../Glossary.md#param) already say params.
> - **The cost:** the generator and the dev server run each component file instead of only parsing it.
> - Rejected: a params list beside an unchanged factory (defaults written twice); keeping port meanings in the comment (the app couldn't show them).
>
> The rest of this section is as decided on 2026-12-09.

The reference is **generated from doc comments written in the code**, not inferred from it. A JSDoc block above each factory, with these tags:

*(Changed 2026-12-22, #139)* This table is the old rule. For what's required now, see [Adding a Component](../Code/Adding%20a%20Component.md#3-describe-it).

| Tag | Required | Holds |
|---|---|---|
| Summary (first paragraph) | Always | What the component is, in a sentence or two |
| `@param [name=default] description` | Every param | Brackets mark an optional param and give its default, standard JSDoc, so VS Code shows it on hover too |
| `@port name meaning` | Every port | What the port carries. Names and widths come from the code; meanings don't. |
| `@example` | At least one | A circuit-file component entry, which must build |
| `@behavior` | Stateful components | What happens each cycle and on the clock edge, and what throws |
| `@note` | Optional, any number | Gotchas, textbook references |

- **Fallback:** a param with no `@param` tag, or a tag with no default, has its default read from the factory's signature (TypeScript's parser) and marked *inferred* in the sheet. The tag is still required: the fallback only keeps the sheet complete while it's missing.
- Unknown tags, and leftover `TODO`s from the scaffold, fail the tests.
- Rejected: a params schema object exported with each factory (it changes every component and can disagree with the factory); `@param` tags with no signature fallback.

## Registration: a generated index

- **`src/sim/components/index.ts` is generated and checked in.** It imports every component file and exports a map from type name to factory, `as const`, so each entry keeps its exact type. `library.ts` re-exports it. `library` and `describe()` don't change (`libraryTypes()` was removed in #84; use `Object.keys(library)`), so the UI and the [API Contract](../API%20Contract.md) are unaffected.
- **`scripts/gen-components.ts`** writes the index and the reference sheet (`Code/Component Reference.md`). It runs with `npm run gen:components`, and before `npm run docs:build`. It runs in plain Node, which strips the types itself, so the sim's imports carry their `.ts` extension.
- **A Vite plugin** regenerates only the index, while the dev server or watch-mode tests run. It writes only when the text changed, so it can't loop on its own output. It's optional: without it, this is the same design with "run the command" as the only way to regenerate.
  - *(Built 2026-12-09)* It reacts to edits as well as to files being added, removed or renamed: the index carries each type's params and doc text for typed entries, so an edit can change it. Since it writes only when the index's text changes, most edits write nothing. The sheet is still regenerated only by the command.
- **Guard tests**, with no git hook, fail when:
  - the index or the sheet is out of date (naming the command to run)
  - a file name isn't PascalCase, a folder name has a hyphen, or a file sits loose in `components/`
  - two files have the same type name
  - a required tag is missing, a tag is unknown, or a `TODO` is left
  - an `@example` doesn't build
  - a type has no UI registry entry (as before)
- **Unknown params are an error.** The `Simulator` rejects params a type doesn't declare, so a typo in a circuit file (or an example) fails instead of silently using the default.
  - *(Built 2026-12-09)* Types are erased at runtime, so a type's params are read by calling its factory once with a proxy that records what its signature destructures (`src/sim/params.ts`). That makes "every param is destructured in the factory's signature" a rule for component files. *(Changed 2026-12-22, #139)* The params are data, so they're read directly, and `params.ts` and that rule are gone.

Rejected:

| Option | Why not |
|---|---|
| `import.meta.glob` at runtime | TypeScript can't see the types of a folder scan, so typed circuit entries would be lost, and the glob only works inside Vite, not in a Node generator |
| Runtime glob plus a generated `.d.ts` | Two mechanisms that can disagree, and the generator would still need Vite |
| Keeping `library.ts` by hand | The step this decision removes |

## Typed circuit entries

`CircuitFile` component entries are typed per type, built from the map's factory types: type names autocomplete, params are checked, and the factory's doc comment shows on hover. This is a type-level change to the [Datamodel](Datamodel.md) contract only; the JSON shape is unchanged. *(Changed 2026-12-22, #139)* The hover text comes from the component's `summary` and its params' descriptions, not a doc comment.

*(Built 2026-12-09)* The typed form is a separate type, **`CircuitDesign`**, for circuits written by hand (the templates); `CircuitFile` stays as it was for code that reads circuits. Making `CircuitFile` itself strict would have broken every place the UI reads a component's params generically (`c.params?.init`), and a circuit loaded at runtime can't be typed anyway. A `CircuitDesign` is a `CircuitFile`, so it goes anywhere one is expected. `ComponentEntry` is written into the generated index, so each type and param carries its doc text for hover; a component built by a helper whose signature can't be read (the gates) is typed by its factory's real param type until its `@param` tags exist. *(Changed 2026-12-22, #139)* There are no `@param` tags: every type's params, the gates' included, are read from its `params`.

## The reference sheet

`site/src/content/docs/Code/Component Reference.md`, generated and checked in, so it reads in VS Code, on GitHub and in the docs site.
- **Grouping:** by category. Sections are alphabetical, parents before their children, Uncategorized last. Components are alphabetical within a section.
- **Per component:** the summary, params with defaults (inferred ones marked), ports with widths and meanings, behavior, examples and notes. *(Changed 2026-12-22, #139)* No default is inferred: each is written in `params`, and what a param allows is shown beside it.

## Scaffold

`npm run new:component <Name> [Category]` creates the file from a template, with every required tag present as a `TODO`, and prints the remaining steps.
- **The category** is written as the sheet shows it (`Logic-Gates` is `components/Logic/Gates/`).
- **No category given:** the file goes into Uncategorized.
- **A category that doesn't exist:** the scaffold asks before creating its folders. With no terminal to answer in, it puts the file in Uncategorized and prints a warning.

## The UI side

How a type is drawn stays in `src/ui/`, keyed by type, in `registry.ts`. That keeps the [Datamodel](Datamodel.md) rule that the sim knows nothing visual. The guard test makes a missing registry entry impossible to miss. *(Changed 2026-12-22, #139)* Which inputs a component uses, and which outputs are control signals, are how it behaves, not how it looks. They moved from the UI into the component file.

## Current components

| Folder | Components |
|---|---|
| `State/` | Register, RegFile, InstrMem, DataMem |
| `Arithmetic/` | Adder, Alu |
| `Wiring/` | Slice, SignExtend, ShiftLeft2 (rewiring, as P&H draws it), Constant (a fixed source) |
| `Control/` | Control, AluControl, SwitchBank |
| `Logic/` | Mux2 (a combinational element in P&H), And, Or, Xor, Nand, Nor, Xnor, Not |

## Documentation

- [Adding a Component](../Code/Adding%20a%20Component.md) is the single guide: steps, a reference for each tag, the moving parts, and troubleshooting keyed by the exact error messages.
- [Component Library](../Code/Component%20Library.md) loses its hand-written component table to the generated reference, and keeps what isn't per-component (what a `ComponentDef` is, the library, bit helpers, types).
- Other pages link to the guide rather than repeating it.
