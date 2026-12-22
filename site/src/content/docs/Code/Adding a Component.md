---
title: "Adding a Component"
---

How to add a component type to the sim, and what happens behind the scenes when you do. The short version: **add one file**, fill in its doc comment, give it a UI registry entry, and the rest is generated. The reasons are in [Component Registration](../Decisions/Component%20Registration.md); what a component *is* (a factory returning a `ComponentDef`) is in [Component Library](Component%20Library.md) and [Components](../Concepts/Components.mdx). Every existing component is listed in the generated [Component Reference](Component%20Reference.md).

## The steps

### 1. Create the file

```sh title="Create Shifter in the Wiring category"
npm run new:component Shifter Wiring
```

This creates `src/sim/components/Wiring/Shifter.ts` from a template and registers it in the index. The arguments:

- **The name** is the type name circuits will use: PascalCase letters and digits, unique across all categories.
- **The category** is optional. It's written the way the reference shows it, with a hyphen for a nested category: `Logic-Gates` is `components/Logic/Gates/`.
  - Left out, the file goes into `Uncategorized`.
  - If the category doesn't exist, the command asks before creating its folders.
  - With no terminal to ask in (a script, CI), the file goes into `Uncategorized` and the command prints a warning. Move the file once the category exists.

You can also create the file by hand. The rules are the same, and the tests check them:

- One component per file, at `src/sim/components/<Category>/<Type>.ts`. **The file name is the type name.**
- The component's factory is the file's **default export**: `export default ({ width = 32 } = {}): ComponentDef => ({ … })`.
- **Every param is destructured in the factory's signature, with its default.** The sim reads a type's param names by watching which ones the signature reads, to reject params that don't exist. Every param needs a default unless its `@param` tag marks it required, since the reference and two tests build each component with no params.
- Nothing else goes in `components/`: helpers that aren't components (like `ALU_OP` or the decode tables) live in `src/sim/shared/`.

### 2. Write the factory

It returns a `ComponentDef`: `inputs` and `outputs` (name and width), `combInputs` (the inputs that affect outputs in the same cycle), `evaluate`, and for a component with state `initState`, `clock` and `clockUses`. [Component Library](Component%20Library.md) explains each field. Validate params in the factory and throw a message that names the component, so a bad circuit fails when it's built:

```ts
if (hi < lo) throw new Error(`Slice: need lo <= hi, got [${hi}:${lo}]`)
```

**Never change the state you're given.** `clock` and `set` return new state, and `evaluate` only reads it. Cycles already run share that state, so changing it would rewrite them. Copy an array or a `Map` before you write to it.

**Say which inputs it uses**, so the canvas highlights the right wires and instruction traces stop in the right place:

- **If it has a `clock`:** `clockUses(inputs)` gives the inputs the clock edge uses. A register file that isn't writing uses only `regWrite`. A test fails while it's missing.
- **If an output ignores some inputs depending on their values:** `outputUses(output, inputs)` gives the ones it depends on this cycle. A mux uses `sel` and the input it picks. Left out, an output uses everything in `combInputs`, which is right for most components.

**If some outputs are control signals**, list them in `controlOutputs`. Their wires are drawn amber and broken. There's no list for inputs: an input is a control input when a control output drives it.

### 3. Write the doc comment

The comment directly above `export default` is the component's documentation. The reference sheet and the hover text in circuit files are generated from it, and nowhere else describes the component.

```ts annotations="side"
/**
 * Bit-field tap: passes bits `hi` down to `lo` of its input through, shifted down. // [!annotate] The summary: the type's hover text, and its line in the reference.
 * P&H's "Instruction [25–21]".
 *
 * @param [width=32] Width of the input bus. // [!annotate] One per param. The brackets mark it optional; the default inside them is the one the reference shows.
 * @param [hi=width - 1] Highest bit taken, inclusive.
 * @param [lo=0] Lowest bit taken, inclusive.
 * @port in The bus the field is taken from. // [!annotate] One per port. The name and width come from the code; only the meaning comes from here.
 * @port out The field: `hi - lo + 1` bits wide.
 * @example { id: 'rs', type: 'Slice', params: { hi: 25, lo: 21 } } // [!annotate] An entry exactly as a circuit file would have it. The tests build it.
 * @note Its input is named `in`, a JavaScript keyword, so `evaluate` renames it while destructuring.
 */
export default ({ width = 32, hi = width - 1, lo = 0 } = {}): ComponentDef => { … }
```

| Tag | Required | Write |
|---|---|---|
| Summary (the first paragraph, before any tag) | Always | What it is and does, in a sentence or two. It's the hover text for the type. |
| `@param [name=default] description` | One per param | Brackets mark an optional param, and the default inside them is the one the reference shows (write it as the code has it, e.g. `width - 1`). `@param name description`, with no brackets, marks a required param. |
| `@port name meaning` | One per port | What the port carries, and its width if it depends on params. Names and widths come from the code; the meaning only from here. A port that exists only for some params (a `SwitchBank`'s signals) gets a tag naming it as it appears with the default params, or a description of the pattern. |
| `@example` | At least one | A component entry exactly as it would appear in a circuit file. It must build and start: the tests run it. |
| `@behavior` | If it keeps state | What happens each cycle and on the clock edge, and what makes it throw. |
| `@note` | Optional, any number | Anything else: gotchas, design reasons, textbook references. |

- If a param has no `@param` tag, or its tag has no default, the reference shows the default from the signature and marks it *(inferred)*. The tests still fail until the tag is there: the fallback only keeps the sheet complete in the meantime.
- Any other tag is an error, so a typo like `@prot` doesn't silently drop a port's docs.
- The scaffold fills every tag with `TODO`; the tests fail while any `TODO` is left.

### 4. Tell the UI how to draw it

The sim knows nothing visual ([Datamodel](../Decisions/Datamodel.md)), so the UI keeps its own entry per type:

1. **Required:** an entry in `src/ui/canvas/registry.ts`, with its title, `card` or `pill`, and every port by side. `test/ui/canvas/registry.test.ts` fails until it exists and places exactly the ports the component reports.
2. **Optionally, its own drawing:** a `BodyDef` in `src/ui/canvas/bodies/`, added to `TABLE` in its `index.ts`.

[UI Overview](UI%20Overview.md) ("Common changes") has the details.

### 5. Test it and regenerate

1. **Unit tests** in `test/sim/`: its behavior, port widths through `describe()`, and at least one test inside a real `Simulator`.
2. **`npm run gen:components`** rewrites the index and the reference sheet.
3. **`npx vitest run`** runs everything, including the guard tests below.

The [API Contract](../API%20Contract.md) lists each type's ports for the UI; add a row there too while the contract is being kept by hand.

## What happens behind the scenes

| Part | File | Does |
|---|---|---|
| Component files | `src/sim/components/<Category>/<Type>.ts` | The only thing you write. |
| The index | `src/sim/components/index.ts` | **Generated.** Imports every component file and exports `components` (type name → factory), `categories`, and `ComponentEntry`, the typed form of a circuit's component entry, with each type's docs attached for hover. |
| The library | `src/sim/library.ts` | Re-exports the index as `library`, and provides `describe()` as before. Nothing else in the code changes when a type is added. |
| The reference sheet | `site/src/content/docs/Code/Component Reference.md` | **Generated.** Every component by category, from its doc comment and its ports with default params. |
| The generator | `scripts/gen-components.ts`, `scripts/components/` | Writes both generated files. Runs as `npm run gen:components`, and before `npm run docs:build`. It runs in plain Node, which strips the types itself. |
| The dev-server plugin | `scripts/components/vitePlugin.ts`, in `vite.config.ts` | While `npm run dev` (or watch-mode tests) runs, any change to a component file regenerates the index within a couple of seconds, so a new type works straight away. It writes only when the index's text changes. It doesn't touch the reference sheet. |
| The scaffold | `scripts/new-component.ts` | `npm run new:component`. |
| Param checking | `src/sim/params.ts` | Reads each type's params from its factory, and finds the params a type doesn't declare, which `checkCircuit` reports as errors. |
| Guard tests | `test/scripts/components/` | See below. |

**Generated files are never edited by hand.** Both say so at the top; change the component files and regenerate.

### Typed circuit files

A circuit you write, such as a template, is typed `CircuitDesign` instead of `CircuitFile`:

```ts
import type { CircuitDesign } from '#src/sim/types.ts'

export const myCircuit: CircuitDesign = {
    version: 1,
    components: [
        { id: 'rs', type: 'Slice', params: { hi: 25, lo: 21 } },   // type and params checked as you type
    ],
    wires: [],
    layout: { nodes: {} },
}
```

- **What it catches:** VS Code autocompletes type names and each type's params, and hovering shows the doc comment. A misspelled type, a param the type doesn't have, or a value of the wrong type is a type error.
- **Where it fits:** a `CircuitDesign` is a `CircuitFile`, so it goes anywhere one is expected. Code that *reads* circuits keeps using the looser `CircuitFile`, as a circuit loaded at runtime would be.
- **Helpers that build entries:** type their return as `ComponentEntry` (see `field()` in `src/templates/mips.ts`).

### Guard tests

| Test | Fails when |
|---|---|
| `test/scripts/components/registry.test.ts` | The folder breaks a naming rule, a file doesn't default-export a working factory, or the index or the reference sheet is out of date |
| `test/scripts/components/docTags.test.ts` | A component's doc comment has no summary, misses an `@param` or `@port`, names a param or port that doesn't exist, has an `@example` that doesn't build or start, lacks `@behavior` while keeping state, uses an unknown tag, or still has a `TODO`. Each failure lists every problem in that file. |
| `test/scripts/components/docs.test.ts`, `scan.test.ts` | The doc-comment parser or the folder rules themselves change |
| `test/ui/canvas/registry.test.ts` | A type has no UI registry entry, or the entry doesn't place exactly its ports |
| `test/sim/simulator.test.ts` ("params") | Unknown params stop being rejected |
| `test/sim/usedInputs.test.ts` | A component with a `clock` has no `clockUses`, or an input it says it didn't use changes an output or its next state. It can't tell when a component lists an input it doesn't need. |
| `test/sim/readOnly.test.ts` | A component changes the state it's given instead of returning new state |

## Troubleshooting

| Message | Means | Fix |
|---|---|---|
| `src/sim/components/index.ts is out of date: run \`npm run gen:components\`` | A component file was added, removed, renamed or had its doc comment or params changed while the dev server wasn't running | Run `npm run gen:components` and commit the result |
| `The component reference is out of date: run \`npm run gen:components\`` | A doc comment or a port changed since the sheet was generated (the dev server doesn't regenerate the sheet) | The same |
| `components/X.ts: every component goes in a category folder (or Uncategorized/)` | A file sits directly in `components/` | Move it into a category folder; a helper goes in `src/sim/shared/` |
| `… folder names must be PascalCase letters and digits, with no hyphens` | A folder name has a hyphen or isn't PascalCase | Rename it. Nest folders instead of using a hyphen: `Logic/Gates/`, not `Logic-Gates/`. |
| `… the file name is the type name, so it must be PascalCase` | The file name starts in lowercase or has other characters | Rename the file |
| `Type "X" is defined more than once` | Two categories have a file with the same name | Rename one: type names are global |
| `… the default export must be the component's factory function` | The file has no default export, or it isn't a function | `export default (…) => ({ … })` |
| `"id" has an unknown type, "X"` (or `Unknown component type: X`) | A circuit uses a type that isn't registered | Check the spelling, or regenerate the index |
| `"id" (X) has no param called "p". It takes a, b.` | A circuit (or an `@example`) passes a param the type doesn't declare | Use one of the listed params. If the factory reads the param but doesn't destructure it in its signature, destructure it there. |
| `X: controlOutputs lists "p", which isn't an output` | `controlOutputs` names a port the component doesn't have, or an input | Use the output's exact name |
| `src/sim/components/<file>:` followed by a list, from `docTags.test.ts` | The doc comment is incomplete | Fix each listed item; the tag table above says what each needs |
| `[components] index not regenerated: …` in the dev server's log | The plugin found a naming problem, and kept the last good index | Fix what the rest of the message says |
| `"x" isn't a valid type name` / `isn't a valid category` (scaffold) | The name or category isn't PascalCase | Use PascalCase, with hyphens only between nested categories |
| A type error saying a value isn't assignable to `never`, in a circuit file | The param isn't one that type takes | Check the reference for the type's params |
