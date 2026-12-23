# Contributing to BroncoSPUR

Thanks for helping. This page takes you from "I'd like to help" to a pull request that's ready to merge. It assumes you know the single-cycle MIPS datapath from a computer architecture course, but not this codebase. If this is your first time here, set up the repo with [Before you start](#before-you-start), then work through [Start here](site/src/content/docs/Start%20Here.md) before you pick an issue.

If something here is unclear or doesn't work, ask in [Discussions › Q&A](https://github.com/officialbohaus/BroncoSPUR/discussions/categories/q-a). Your question will probably help the next person too.

## Contents

1. [Before you start](#before-you-start)
2. [How work is tracked](#how-work-is-tracked)
3. [Finding something to work on](#finding-something-to-work-on)
4. [The contributor loop](#the-contributor-loop)
5. [Writing the change](#writing-the-change)
6. [Opening a pull request](#opening-a-pull-request)
7. [Review and merge](#review-and-merge)
8. [Proposing something new](#proposing-something-new)

## Before you start

You need [Node.js](https://nodejs.org/), the version in [`.nvmrc`](.nvmrc) (the current LTS release). With a version manager such as `nvm` or `fnm`, run `nvm use` in the repo and it picks the right one.

```sh
git clone https://github.com/officialbohaus/BroncoSPUR.git
cd BroncoSPUR
npm install
npm run dev        # the app at http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app with hot reload |
| `npx vitest run` | Runs every test once (`npm test` runs them in watch mode) |
| `npm run lint` | Runs ESLint |
| `npm run build` | Type-checks the code and its tests, and builds; CI runs this too |
| `npm run new:component <Name> [Category]` | Creates a new component from a template ([Adding a Component](site/src/content/docs/Code/Adding%20a%20Component.md)) |
| `npm run docs:dev` | Previews the docs site with live reload; run `npm install --prefix site` once first |
| `npm run docs:build` | Builds the docs site, failing on a broken link between pages; run `npm install --prefix site` once first |
| `npm run docs:editor` | The recommended way to write docs pages: opens the docs editor at http://localhost:4330/editor/, with Markdown on the left, the page as the docs site renders it on the right, and a toolbar for the starlight-codeblocks features ([Docs Editor](site/src/content/docs/Code/Docs%20Editor.md)); run `npm install --prefix site` once first |

Then follow [Start here](site/src/content/docs/Start%20Here.md): what to read first, and a practice component to build before your first real change.

## How work is tracked

All work lives in GitHub issues, laid out on one public board: the **[BroncoSPUR Roadmap](https://github.com/users/officialbohaus/projects/3)**. At any moment it should answer two questions: *what's next?* and *why?*

### Three sizes of work

Every issue has a **Level**, which says how big it is and what it contains:

```mermaid
flowchart TD
    I["<b>Initiative</b><br/>a large goal, with its why"] --> F1["<b>Feature</b><br/>a capability you can see,<br/>as Given/When/Then scenarios"]
    I --> F2["<b>Feature</b>"]
    I --> T0["<b>Tweak</b><br/>a small change,<br/>with a done-when line"]
    F1 --> T1["<b>Tweak</b><br/>a step of the feature"]
    F1 --> T2["<b>Tweak</b>"]
```

| Level | What it is | What its issue contains | Example |
|---|---|---|---|
| **Initiative** | A large goal that takes many changes | **Why** it matters and its **scope**. Its features and tweaks are its sub-issues. | #108 Build and change a datapath in the editor |
| **Feature** | A capability a user can see | 2 to 5 **scenarios** in Given/When/Then form. Each scenario becomes a test with the same name. Larger features list their steps as sub-issues. | #32 Wire components together |
| **Tweak** | A small change, or one step of a feature | What to change and a **Done when:** line saying how to tell it's finished | #63 registry.ts keeps its own list of card icon names |

Sub-issues link the levels together. An issue's page shows its parent at the top and its sub-issues, with a progress count, at the bottom. Read up the chain to see why a tweak matters.

### Where it fits and when it happens

Every issue also has a **Track**, a **Priority** and a **Status** on the Roadmap:

| Field | Values | Meaning |
|---|---|---|
| **Track** | Sim, UI, Docs, Infra, ISA | The part of the project it touches. **Sim** is the simulator and components (`src/sim/`), and the Session (`src/session/`). **UI** is the React app (`src/ui/`). **Docs** is `site/src/content/docs/` and pages like this one. **Infra** covers CI, tooling and the repo. **ISA** is the instruction-set work: formats, decode tables, assembler and disassembler. |
| **Priority** | Now, Next, Later | When, relative to everything else. **Now** is being worked on or ready to pick up. **Next** comes after the Now work. **Later** is the backlog. There are no dates: the order is what matters. |
| **Status** | Todo, In progress, In review, Done | Where it is. **Todo** means nobody has started. **In progress** means someone has claimed it. **In review** means a pull request is open. **Done** means it's merged or closed. |

### Bugs

A bug is an issue labelled `bug`, with a **severity** label:

| Severity | Meaning |
|---|---|
| **P0** | Data loss, corruption or a crash on a common path |
| **P1** | A wrong result on a common path |
| **P2** | A wrong result or data loss in an uncommon but realistic situation |
| **P3** | An unlikely edge case or minor misbehaviour |

A bug report also says whether it's **Confirmed** (traced through the code or reproduced) or **Plausible** (depends on something not yet checked). It describes what goes wrong as a Given/When/Then scenario. P0 and P1 bugs go straight to Now. A bug's Level is set by the size of its fix.

### Labels

Most of an issue's facts are Roadmap fields. Labels mark only these:

| Label | Meaning |
|---|---|
| `good first issue` | Small and well scoped: a good first contribution |
| `help wanted` | Open to contributors, but bigger than a first issue |
| `decision` | Needs a decision from the maintainer before anyone starts. **Don't pick these up yet**, but comments with ideas are welcome. |
| `bug`, `P0`–`P3` | A bug and its severity (above) |
| `review-backlog` | A finding from a code review, kept to deal with later |

### The Roadmap's views

The tabs across the top of the [Roadmap](https://github.com/users/officialbohaus/projects/3) show the same issues in different ways:

- **Roadmap**: initiatives only, in Now / Next / Later columns. This is the big picture.
- **Next up**: every open issue marked Now, grouped by Track. These are ready to pick up.
- **Sim**, **UI**, **Docs**, **Infra** and **ISA**: one board per track, for when you want to stay in one area.

## Finding something to work on

1. **For your first contribution**, pick an issue labelled [`good first issue`](https://github.com/officialbohaus/BroncoSPUR/labels/good%20first%20issue).
2. **After that**, look at **Next up** on the Roadmap, or at [`help wanted`](https://github.com/officialbohaus/BroncoSPUR/labels/help%20wanted).
3. **Skip** issues labelled `decision` and issues already assigned to someone.

Read the issue and its parent before you start. The parent tells you why the work matters, and that often settles questions the issue leaves open.

## The contributor loop

```mermaid
flowchart LR
    A[Pick an issue] --> B[Comment to claim it]
    B --> C["Branch<br/>&lt;issue&gt;-short-slug"]
    C --> D[Write the change<br/>and its tests]
    D --> E["Open a PR<br/>Closes #n"]
    E --> F[CI and review]
    F -->|changes asked| D
    F --> G[Merged]
```

1. **Claim it.** Comment on the issue ("I'd like to take this"). The maintainer assigns you and moves it to In progress. Assigned issues are taken; unassigned ones are open to anyone. If you stop, say so in a comment so someone else can pick it up.
2. **Branch** from an up-to-date `main`, named after the issue: `<issue number>-<short-slug>`, for example `63-registry-icon-names`. If you don't have write access, fork the repo and branch in your fork.
3. **Write the change and its tests** (next section).
4. **Commit** with a short imperative subject that ends with the issue number:

   ```text
   Share one icon-name list between the registry and Icon (#63)
   ```

5. **Open a pull request** against `main` (see [Opening a pull request](#opening-a-pull-request)).

## Writing the change

- **Use the Glossary's names.** If the code needs a word the [Glossary](site/src/content/docs/Glossary.md) doesn't have, or a better one than it has, say so in the PR. Don't quietly invent a synonym.
- **Follow the code around you.** Match the file's style, and use the `#src/*` and `#sim/*` import aliases the way neighbouring files do. ESLint enforces the rest (`npm run lint`).
- **Explain small choices.** When you make a non-obvious implementation choice, put a one-line comment directly above it saying why.
- **Respect the seam.** The simulator (`src/sim/`) knows nothing about React or the screen, and the UI (`src/ui/`) knows nothing about how components compute. They meet at the circuit JSON and the [API Contract](site/src/content/docs/API%20Contract.md). A change to that contract is recorded in its change log.
- **Keep to the layers.** The simulator (`src/sim/`) says how a circuit behaves, the Session (`src/session/`) what has happened so far and what's happening now, and the UI (`src/ui/`) how it's shown. Each imports only from the ones before it, and `npm run lint` checks that. To place something, ask whether a version with no screen would need it; if so, it doesn't go in the UI. Why: [Layers](site/src/content/docs/Decisions/Layers.md).
- **Write the tests.** Tests live in `test/`, mirroring `src/`, and use Vitest ([Testing](site/src/content/docs/Code/Testing.md)):
  - **A feature's scenarios become tests with the same names.** Use the feature's title in the `describe` and each scenario's name in a `test`:

    ```ts
    describe('Wire components together', () => {
        test('A width mismatch is explained', () => { /* … */ })
    })
    ```

    Simulator scenarios are Vitest tests today. UI scenarios will be browser tests once Playwright is set up (#43); until then, cover what you can in Vitest and say in the PR how you checked the rest.
  - **A tweak or bug fix** gets a test that would have failed before the change, where that's practical.
- **Update the docs the change makes untrue.** If you change how something works, fix the page in `site/src/content/docs/Code/` or `Concepts/` that describes it. If no page describes it, suggest a new page by adding it in the commit and calling it out in the PR. If the change is small enough to be documented in-line, simply state "no docs needed".
  - **Link a Glossary term** where a reader may not know it, with an ordinary link to its entry: `[clock edge](../Glossary.md#clock-edge)`. The anchor is the term as GitHub would make a heading anchor of it: lowercase, spaces become hyphens, punctuation is dropped (`Step / Back` is `#step--back`). On the docs site the link shows the term's definition on hover, and the build fails if no such term exists. Link a term once per section, not every time it appears.
- **Run the checks before you push:**

  ```sh
  npm run lint && npm run build && npx vitest run
  ```

You can use any tools you like to write the change, AI assistants included. You're responsible for understanding and testing what you submit.

## Opening a pull request

Open the PR against `main`. Give it the same kind of title as your commit. The description starts from a template that asks for these:

- **`Closes #n`**, so the issue closes when the PR merges.
- **What changed and why**, in two or three lines.
- **How you tested it**: the tests you added (named after the scenarios), and anything you checked by hand.
- **A screenshot** for any change you can see in the app.
- **Docs**: which pages you updated or proposed, or "no docs needed".

Keep a PR to one issue. Several small PRs are easier to review than one large one.

## Review and merge

- **CI must pass.** Lint, build, tests and the docs build (which fails on a broken link between pages) run on every PR, on the Node version in `.nvmrc`.
- **Your branch must be up to date with `main`.** If it falls behind, GitHub shows an "Update branch" button.
- **The maintainer reviews every PR** and approves it before it can merge. They may also run deeper checks of their own: a review for bugs, the docs and the UML diagrams. Expect questions or requested changes. Push more commits to the same branch to answer them.
- **The maintainer merges.** The PR is squashed into one commit, its branch is deleted, and the issue closes.

## Proposing something new

[New issue](https://github.com/officialbohaus/BroncoSPUR/issues/new/choose) offers a form for each kind of issue, and each form asks for what that kind contains.

- **A bug:** use the **Bug** form. Describe what goes wrong as a Given/When/Then scenario and how to reproduce it. The maintainer sets its severity.
- **An idea:** use **Feature** for a capability someone can see (why, plus scenarios) or **Tweak** for a small change (what, plus a done-when line). The maintainer places it on the Roadmap (Level, Track, Priority) or replies with why not.
- **Initiatives** are opened by the maintainer.
- **A question:** ask in [Discussions › Q&A](https://github.com/officialbohaus/BroncoSPUR/discussions/categories/q-a).

Bigger design questions get a `decision` label and are settled before anyone builds them. Settled decisions are recorded in [`site/src/content/docs/Decisions/`](site/src/content/docs/Decisions/Overview.md). Read the relevant one before proposing to change something it covers.

## License

By contributing, you agree that your contributions are licensed under the project's [MIT License](LICENSE).
