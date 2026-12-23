---
title: "Start here"
---

Your first hour with BroncoSPUR: run the app, read three pages, then build a small component end to end on a practice branch. After that you're ready to pick a real issue. It takes about an hour.

You should know the MIPS single-cycle datapath, git basics and enough TypeScript to read a function. You don't need to know React, React Flow (the library that draws the canvas) or Vitest yet.

If you haven't set up the repo, follow [Before you start](https://github.com/officialbohaus/BroncoSPUR/blob/main/CONTRIBUTING.md#before-you-start) in CONTRIBUTING first.

## Try the app

1. Run `npm run dev` and open `http://localhost:5173` in your browser.
2. Choose **PC incrementer** in the **Circuit** picker in the header. It's the smallest circuit: a PC, an adder that adds 4, an ALU that adds 8, and a mux between them.
3. Press **Step** a few times. Each step is one clock edge, and the PC counts up by 4.
4. Click the `sel` switch on the **control** card, then step again. The mux now takes the ALU's path, and the PC counts by 8.

Every wire shows its value, and **Back** undoes a step. That's the whole idea: build a datapath, step it, and watch it.

## Read three pages

Read them in this order. Words with a dotted underline are in the Glossary: hover over one for its meaning.

1. [Vision](Vision.md): what BroncoSPUR is for, who uses it and where it's heading.
2. [Code overview](Code/Overview.mdx): the simulator and the UI, the circuit file between them, and where the code lives.
3. [Components](Concepts/Components.mdx): what a component is (a function that returns ports and an `evaluate` function). The practice below builds one.

## Practice: build a component

You'll add a component, test it and see it on the canvas, following the same steps as a real change. It's practice only: you won't push it or open a pull request.

Start a practice branch:

```sh
git switch main && git pull
git switch -c practice-increment
```

### Stage 1: a component that adds one

`Increment` takes one input and outputs it plus one, kept to its width in bits, as hardware does. It isn't the PC incrementer's adder: that one is an `Adder` with the constant 4 wired in. You'll put yours beside the PC so you can compare the two.

Each step links to its part of [Adding a Component](Code/Adding%20a%20Component.md), which explains the why. Try each step yourself before you open its answer.

#### 1. Create the file

```sh
npm run new:component Increment Arithmetic
```

This writes `src/sim/components/Arithmetic/Increment.ts` from a template and registers it. Now run `npx vitest run`: four tests fail. They're the checks that every component is documented, drawable and listed in the reference, and each step below turns some of them green. ([Create the file](Code/Adding%20a%20Component.md#1-create-the-file))

#### 2. Write `evaluate` and the descriptions

The template passes its input straight through. Make it add one and keep the low `width` bits: `trunc` in `src/sim/bits.ts` does that. Then replace every `TODO`: what the component is, what its param sets, and what each port carries. The Component Reference is generated from them. Delete the `@behavior` and `@note` lines, which this one doesn't need. ([Write build](Code/Adding%20a%20Component.md#2-write-build), [Describe it](Code/Adding%20a%20Component.md#3-describe-it))

<details>
<summary>Show the answer</summary>

```ts title="src/sim/components/Arithmetic/Increment.ts"
import { trunc } from "#src/sim/bits.ts"
import { component, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

/**
 * @example { id: 'inc', type: 'Increment' }
 */
export default component({
    summary: 'Adds one to its input, wrapping around at the width.',
    params: {
        width: width('Width of the input and the output, in bits.'),
    },
    build: ({ width }): ComponentDef => ({
        inputs: [{ name: 'in', width, about: 'The value to increment.' }],
        outputs: [{ name: 'out', width, about: '`in + 1`, keeping only the low `width` bits.' }],
        combInputs: ['in'],
        evaluate: ({ in: v }) => ({ out: trunc(v + 1, width) }),
    }),
})
```

</details>

#### 3. Tell the UI how to draw it

Add an entry for `Increment` to `registry` in `src/ui/canvas/registry.ts`: its title, `pill` (a small rounded box), and which side each port is on. Copy the `Adder` entry and change it. ([Tell the UI how to draw it](Code/Adding%20a%20Component.md#4-tell-the-ui-how-to-draw-it))

<details>
<summary>Show the answer</summary>

```ts title="src/ui/canvas/registry.ts"
    Increment: { title: '+1', form: 'pill', ports: { left: ['in'], right: ['out'] } },
```

</details>

#### 4. Test it

Write `test/sim/increment.test.ts`. Check that it adds one, that it wraps at the width (the 32-bit maximum gives 0, and a 4-bit `Increment` turns 15 into 0), and that it works inside a real `Simulator`. ([Test it and regenerate](Code/Adding%20a%20Component.md#5-test-it-and-regenerate))

<details>
<summary>Show the answer</summary>

```ts title="test/sim/increment.test.ts"
import { describe, expect, test } from 'vitest'
import { Simulator } from '#src/sim/simulator.ts'
import increment from '#src/sim/components/Arithmetic/Increment.ts'

describe('Increment', () => {
    test('adds one', () => {
        expect(increment().evaluate({ in: 0 }, undefined)).toEqual({ out: 1 })
    })

    test('wraps around at the width', () => {
        expect(increment().evaluate({ in: 0xFFFFFFFF }, undefined)).toEqual({ out: 0 })
        expect(increment({ width: 4 }).evaluate({ in: 15 }, undefined)).toEqual({ out: 0 })
    })

    test('counts a register up by one each clock edge', () => {
        const sim = new Simulator({
            version: 1,
            components: [{ id: 'pc', type: 'Register' }, { id: 'inc', type: 'Increment' }],
            wires: [{ from: 'pc.q', to: 'inc.in' }, { from: 'inc.out', to: 'pc.d' }],
        })
        const first = sim.start()
        const third = sim.step(sim.step(first))
        expect(third.get('pc.q')).toBe(2)
    })
})
```

</details>

#### 5. Regenerate and run everything

```sh
npm run gen:components
npx vitest run
```

The first command rewrites the component index and the [Component Reference](Code/Component%20Reference.md). Run `npm install --prefix site` once (the docs site has its own packages), then `npm run docs:dev`, and you'll find `Increment` under Arithmetic, with your descriptions. Every test should now pass.

#### 6. See it on the canvas

The app can't place components from a menu yet, so add `Increment` to the PC incrementer's code in `src/templates/stub.ts`. This step gets simpler once components can be placed from the library ([#4](https://github.com/officialbohaus/BroncoSPUR/issues/4), [#31](https://github.com/officialbohaus/BroncoSPUR/issues/31)). You need three things: a component with an id, a wire from `pc.q` into its input, and a position in `layout.nodes`. Then run `npm run dev`, open the PC incrementer and step: your component shows the PC plus one.

<details>
<summary>Show the answer</summary>

```ts title="src/templates/stub.ts"
    // in components:
        { id: 'inc',   type: 'Increment' },
    // in wires:
        { from: 'pc.q',      to: 'inc.in' },
    // in layout.nodes:
            inc:   { id: 'inc',   x: -144, y: 496, rotation: 0 },
```

</details>

## What next

Throw the practice away. Commit it first: uncommitted changes would follow you to `main`.

```sh
git add -A
git commit -m "Practice: Increment"
git switch main
git branch -D practice-increment
```

Then go to [Finding something to work on](https://github.com/officialbohaus/BroncoSPUR/blob/main/CONTRIBUTING.md#finding-something-to-work-on) in CONTRIBUTING and pick a [`good first issue`](https://github.com/officialbohaus/BroncoSPUR/labels/good%20first%20issue).

## Later

For when you need them:

- [Glossary](Glossary.md): every term with a meaning of its own in BroncoSPUR.
- [API Contract](API%20Contract.md): exactly what the UI can ask the simulator.
- [Decisions](Decisions/Overview.md): why it's built the way it is.
- [System diagram](UML/Package/System.md): how the parts fit together, the first of the UML diagrams.
- The **Single-cycle MIPS** circuit in the app: load the Demo program and step through real instructions.
