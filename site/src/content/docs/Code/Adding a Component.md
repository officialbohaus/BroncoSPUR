---
title: "Adding a Component"
---

How to add a component type to the sim, and what happens behind the scenes when you do. The short version: **add one file**, say what it is and what its params and ports mean, give it a UI registry entry, and the rest is generated. The reasons are in [Component Registration](../Decisions/Component%20Registration.md); what a component *is* (a function from params to a `ComponentDef`) is in [Component Library](Component%20Library.md) and [Components](../Concepts/Components.mdx). Every existing component is listed in the generated [Component Reference](Component%20Reference.md).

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
- The component is the file's **default export**, made with `component` from `src/sim/component.ts`: `export default component({ summary, params, build })`.
- **Every param has a default**, since the reference and two tests build each component with no params.
- Nothing else goes in `components/`: helpers that aren't components (like `ALU_OP` or the decode tables) live in `src/sim/shared/`.

### 2. Write build

`params` lists what the component can be given, and `build` gets the values. By then each one is checked against its limits, and defaults are filled in:

```ts title="src/sim/components/Wiring/Slice.ts"
export default component({
    summary: 'A bit-field tap: passes bits `hi` down to `lo` of its input through, …',
    params: {
        width: width('Width of the input bus, in bits.'),
        hi: number('Highest bit taken, inclusive.', { default: p => p.width - 1, defaultText: 'width - 1', min: 0, max: 31 }),
        lo: number('Lowest bit taken, inclusive.', { default: 0, min: 0, max: 31 }),
    },
    build: ({ width, hi, lo }): ComponentDef => {
        if (hi < lo || hi >= width) throw new Error(`Slice: need lo <= hi < width, got …`)
        return { inputs: [{ name: 'in', width, about: 'The bus the field is taken from.' }], … }
    },
})
```

| Param kind | For | Limits |
|---|---|---|
| `width(about)` | A width in bits | 1 to 32. The default is 32; give another with `{ default: 16 }`. |
| `number(about, { default })` | Any other whole number | `min`, `max` and `step`, if you give them |
| `map(about, { default })` | Whole numbers by name or number, like a register file's `init` | `keys` and `values`, each with a `min`, `max` and `step`. With `keys`, a key must be written in plain decimal: `"8"`, not `"0x8"`. |
| `table(about, { default })` | A table of rows, like Control's | Only that it's an object |

- **A default can follow an earlier param**, as `hi` does. It's then a function, and `defaultText` is what the reference shows for it.
- **A rule between two params** goes in `build`, as `lo <= hi` does. Throw a message that names the component. `checkCircuit` lists it as a problem, as it does a value outside its limits.

`build` returns a `ComponentDef`: `inputs` and `outputs` (each port's name, width and `about`), `combInputs` (the inputs that affect outputs in the same cycle), `evaluate`, and for a component with state `initState`, `clock` and `clockUses`. [Component Library](Component%20Library.md) explains each field.

**Never change the state you're given.** `clock` and `set` return new state, and `evaluate` only reads it. Cycles already run share that state, so changing it would rewrite them. Copy an array or a `Map` before you write to it.

**Say which inputs it uses**, so the canvas highlights the right wires and instruction traces stop in the right place:

- **If it has a `clock`:** `clockUses(inputs)` gives the inputs the clock edge uses. A register file that isn't writing uses only `regWrite`. A test fails while it's missing.
- **If an output ignores some inputs depending on their values:** `outputUses(output, inputs)` gives the ones it depends on this cycle. A mux uses `sel` and the input it picks. Left out, an output uses everything in `combInputs`, which is right for most components.

**If some outputs are control signals**, list them in `controlOutputs`. Their wires are drawn amber and broken. There's no list for inputs: an input is a control input when a control output drives it.

### 3. Describe it

The file is the component's documentation. The reference sheet and the hover text in circuit files are generated from it, and nowhere else describes the component. What the app can use is data, and the rest is in the comment above `export default`.

| Where | Required | Write |
|---|---|---|
| `summary` | Always | What it is and does, in a sentence or two. It's the hover text for the type. |
| The first argument of each param | Always | What the param sets. Its default and limits are shown beside it, so don't repeat them. |
| `about` on each port | Always | What the port carries. Its name and width are shown beside it. |
| `@example` | At least one | A component entry exactly as it would appear in a circuit file. It must build and start: the tests run it. |
| `@behavior` | If it keeps state | What happens each cycle and on the clock edge, and what makes it throw. |
| `@note` | Optional, any number | Anything else: gotchas, design reasons, textbook references. |

- Any other tag, or text before the first one, is an error, so nothing you write is silently left out of the reference.
- The scaffold fills everything with `TODO`; the tests fail while any `TODO` is left.
- `describeType('Slice')` gives the app the summary and params, and `describe('Slice')` the ports.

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
| The index | `src/sim/components/index.ts` | **Generated.** Imports every component file and exports `components` (type name → factory), `categories`, and `ComponentEntry`, the typed form of a circuit's component entry, with each type's summary and params attached for hover. |
| The library | `src/sim/library.ts` | Re-exports the index as `library`, and provides `describe()` and `describeType()`. Nothing else in the code changes when a type is added. |
| The reference sheet | `site/src/content/docs/Code/Component Reference.md` | **Generated.** Every component by category, from what its file says and its ports with default params. |
| The generator | `scripts/gen-components.ts`, `scripts/components/` | Writes both generated files. Runs as `npm run gen:components`, and before `npm run docs:build`. It runs in plain Node, which strips the types itself. |
| The dev-server plugin | `scripts/components/vitePlugin.ts`, in `vite.config.ts` | While `npm run dev` (or watch-mode tests) runs, any change to a component file, to `src/sim/shared/` or to `src/sim/component.ts` regenerates the index within a couple of seconds, so a new type works straight away. Each time, it runs the generator as a new process, so it always reads the files as they are now. A half-typed file leaves the index as it was. It writes only when the index's text changes. It doesn't touch the reference sheet. |
| The scaffold | `scripts/new-component.ts` | `npm run new:component`. |
| Params and limits | `src/sim/component.ts` | `component`, the param kinds, and the check of each value against its limits, which `checkCircuit` reports as errors. |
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

- **What it catches:** VS Code autocompletes type names and each type's params, and hovering shows what each one is. A misspelled type, a param the type doesn't have, or a value of the wrong type is a type error.
- **Where it fits:** a `CircuitDesign` is a `CircuitFile`, so it goes anywhere one is expected. Code that *reads* circuits keeps using the looser `CircuitFile`, as a circuit loaded at runtime would be.
- **Helpers that build entries:** type their return as `ComponentEntry` (see `field()` in `src/templates/mips.ts`).

### Guard tests

| Test | Fails when |
|---|---|
| `test/scripts/components/registry.test.ts` | The folder breaks a naming rule, a file's default export isn't a working component, or the index or the reference sheet is out of date |
| `test/scripts/components/docTags.test.ts` | A component has no summary, a param or port has no description, a default is outside its own limits, an `@example` doesn't build or start, `@behavior` is missing while it keeps state, a tag is unknown, or a `TODO` is left. Each failure lists every problem in that file. |
| `test/scripts/components/docs.test.ts`, `scan.test.ts` | The doc-comment parser or the folder rules themselves change |
| `test/ui/canvas/registry.test.ts` | A type has no UI registry entry, or the entry doesn't place exactly its ports |
| `test/sim/component.test.ts` | A value outside its limits stops being listed as a problem, or an allowed one starts to be |
| `test/sim/simulator.test.ts` ("params") | Unknown params stop being rejected |
| `test/sim/usedInputs.test.ts` | A component with a `clock` has no `clockUses`, or an input it says it didn't use changes an output or its next state. It can't tell when a component lists an input it doesn't need. |
| `test/sim/readOnly.test.ts` | A component changes the state it's given instead of returning new state |

## Troubleshooting

| Message | Means | Fix |
|---|---|---|
| `src/sim/components/index.ts is out of date: run \`npm run gen:components\`` | A component file was added, removed, renamed or had its summary or params changed while the dev server wasn't running | Run `npm run gen:components` and commit the result |
| `The component reference is out of date: run \`npm run gen:components\`` | A description, a param or a port changed since the sheet was generated (the dev server doesn't regenerate the sheet) | The same |
| `components/X.ts: every component goes in a category folder (or Uncategorized/)` | A file sits directly in `components/` | Move it into a category folder; a helper goes in `src/sim/shared/` |
| `… folder names must be PascalCase letters and digits, with no hyphens` | A folder name has a hyphen or isn't PascalCase | Rename it. Nest folders instead of using a hyphen: `Logic/Gates/`, not `Logic-Gates/`. |
| `… the file name is the type name, so it must be PascalCase` | The file name starts in lowercase or has other characters | Rename the file |
| `Type "X" is defined more than once` | Two categories have a file with the same name | Rename one: type names are global |
| `… the default export must be made with component({ … })` | The file has no default export, or it's a plain function | `export default component({ summary, params, build })` |
| `"id" has an unknown type, "X"` (or `Unknown component type: X`) | A circuit uses a type that isn't registered | Check the spelling, or regenerate the index |
| `"id" (X) has no param called "p". It takes a, b.` | A circuit (or an `@example`) passes a param the type doesn't declare | Use one of the listed params. To add one, list it in the component's `params`. |
| `The params of "id" don't work. "width" must be a whole number from 1 to 32, not 0.` | A param's value is outside its limits | Use a value the message allows |
| `X: controlOutputs lists "p", which isn't an output` | `controlOutputs` names a port the component doesn't have, or an input | Use the output's exact name |
| `src/sim/components/<file>:` followed by a list, from `docTags.test.ts` | The component doesn't fully describe itself | Fix each listed item; the table in step 3 says what each needs |
| `Nothing created. components/X.ts doesn't load: …` (scaffold) | Another component file, or one it imports, has a mistake. The index can't be generated until it loads. | Fix it, then run the command again |
| `[components] index not regenerated: …` in the dev server's log | The plugin found a naming problem or a file that doesn't load, and kept the last good index | Fix what the rest of the message says |
| `"x" isn't a valid type name` / `isn't a valid category` (scaffold) | The name or category isn't PascalCase | Use PascalCase, with hyphens only between nested categories |
| A type error saying a value isn't assignable to `never`, in a circuit file | The param isn't one that type takes | Check the reference for the type's params |
