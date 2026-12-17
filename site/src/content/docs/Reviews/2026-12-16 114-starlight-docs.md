---
title: "Preflight review: 114-starlight-docs"
---

Range `main..4dd40c9` (32281a7..4dd40c9), issue #114 plus the decisions made with the maintainer (Starlight; docs moved to `site/src/content/docs`; wikilinks converted once; Obsidian dropped; link checker; old-link redirects; live components in #115). Code diff, docs root and lockfile excluded: 91 files, +317 −7404 (mostly the deleted single-page builder and the move's old side).

**Cost** (cost tokens): Standards 241k, Spec 302k, Bugs 473k, fixes 294k, orchestration 745k; build 3.78M. Bugs 13% of build; all three reviewers 27%; whole review 54%.

## Diagrams

How the docs are built, before and after.

```mermaid
flowchart LR
  subgraph Before
    md1["docs/BroncoSPUR/*.md<br/>(Obsidian vault, [[wikilinks]])"] --> b1["scripts/build-docs-site.mjs<br/>+ template.html"]
    b1 --> o1["docs-site/index.html<br/>(one page, #hash routes)"]
    o1 -->|"build:pages copies"| d1["dist/docs/"]
  end
  subgraph After
    md2["site/src/content/docs/*.md<br/>(relative .md links, title frontmatter)"] --> l2["docsLoader"]
    l2 --> s2["Sätteri + docs-links.mjs<br/>file links → addresses,<br/>[[ ]] fails the build"]
    s2 --> v2["starlight-links-validator<br/>broken link or anchor fails"]
    v2 --> o2["dist/docs/&lt;page&gt;/"]
    i2["src/pages/index.astro"] -->|"#old-hash → page,<br/>else Vision"| o2
  end
```

```mermaid
flowchart TD
  ci["PR"] --> lint & build & test & docs["docs job (new):<br/>npm ci, npm ci --prefix site,<br/>npm run docs:build"]
  main["push to main"] --> pages["pages.yml: build:pages<br/>= build + docs:build → dist/"]
```

## Decisions

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| B1 | Bugs | P0: docs build crashes on a fresh checkout (`site/public/` untracked) | Fix in this PR: create the folder first | 262c8af |
| B2 | Bugs | Generated Contents anchors vs github-slugger | Folded into S4 | — |
| B3 | Bugs | Links to non-Markdown files drop their `#fragment` | Fix in this PR | 262c8af |
| B4 | Bugs | A stray `%` in a link path crashes with no page named | Fix in this PR: name the page in the error | 262c8af |
| B5 | Bugs | Wikilink guard would reject escaped brackets | Disregard: write it in code | — |
| B6 | Bugs | Converter takes a `#` line in a code block as the title; indented fences unprotected | Fix in this PR: skip all code blocks | 262c8af |
| B7 | Bugs | Redirect hash naming an Object property goes to a garbage URL | Fix in this PR: own keys only | 262c8af |
| Sp1 | Spec | Fresh checkout can't build the docs | Folded into B1 | — |
| Sp2 | Spec | Converter mis-resolves absolute file arguments | Fix in this PR | 262c8af |
| Sp3 | Spec | `site/package.json` still names docs/BroncoSPUR | Folded into S1 | — |
| Sp4 | Spec | docs:build rows don't mention the site install | Fix in this PR | 262c8af |
| Sp5 | Spec | Header GitHub link and preview script not asked for | Disregard: keep both | — |
| Sp6 | Spec | Heading-id de-duplication changed to -1, -2 | Disregard: needed | — |
| S1 | Standards | Stale description in `site/package.json` | Fix in this PR | 262c8af |
| S2 | Standards | Tech Stack's CI line stale; no record of the docs tooling decision | Fix in this PR: update Tech Stack | 262c8af |
| S3 | Standards | Four non-obvious choices lack a why-comment | Fix in this PR: add the four comments | 262c8af |
| S4 | Standards | Three hand-written slug functions beside github-slugger | Fix in this PR: use github-slugger | 262c8af |
| S5 | Standards | Repo root found by counting folders; repo URL typed twice | Fix in this PR: pass the repo root in | 262c8af |
| S6 | Standards | Shadowed `text` in the converter | Fix in this PR | 262c8af |
| S7 | Standards | Converter calls itself one-off but stays | Fix in this PR: reword the header | 262c8af |
| S8 | Standards | Converter is `.mjs` beside `.ts` scripts | Disregard | — |

## Standards

# Standards review: 114-starlight-docs

Scope: code diff against main, with the docs content excluded. Tooling (ESLint, .editorconfig) shows no problems: all new files end with a newline and use 4-space indents (2 in JSON).

## Hard (documented standard breached)

1. **Stale description.** `[site/package.json:5](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/package.json#L5)`: `"Starlight over docs/BroncoSPUR."` The pages now live in `site/src/content/docs`. Rule: CONTRIBUTING "Update the docs the change makes untrue". This is package metadata, but it is still untrue.
2. **Decision page left describing old behaviour.** `site/src/content/docs/Decisions/Tech Stack.md:17`: "CI job runs `lint`, `test` and `build`". CI now has a second job, `docs` (`[.github/workflows/ci.yml:55](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/.github/workflows/ci.yml#L55)`), that builds the docs site and fails on broken links. No Decisions page records the docs tooling (Starlight replacing Obsidian and the single-page site) either. Rule: CONTRIBUTING "Update the docs…" and "Settled decisions are recorded in Decisions/".
3. **Non-obvious choices with no why-comment.** Rule: CONTRIBUTING "Explain small choices".
   - `[site/astro.config.mjs:16](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/astro.config.mjs#L16)`: the Sätteri processor is used instead of Astro's default remark pipeline.
   - `[site/astro.config.mjs:22](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/astro.config.mjs#L22)` vs `:21`: the logo points at `../public/favicon.svg` while the favicon is `/favicon.svg`.
   - `[site/src/pages/index.astro:10](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/src/pages/index.astro#L10)`: the `moved.mockups` special case.
   - `[site/src/docs-links.mjs:24](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/src/docs-links.mjs#L24)`: `if (from.startsWith('..')) return null`, which skips files outside the docs with no reason given.

## Judgement calls (baseline smells)

4. **Duplicated Code (slugging).** Three hand-written slug functions now exist alongside the `github-slugger` dependency:
   - `[scripts/components/reference.ts:15](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/scripts/components/reference.ts#L15)`. Its comment claims it matches "GitHub and the docs site". It only matches for alphanumeric text: "A & B" gives `a-b`, but github-slugger gives `a--b`.
   - `[scripts/convert-wikilinks.mjs:31](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/scripts/convert-wikilinks.mjs#L31)`, a re-implementation of github-slugger.
   - `[site/src/slug.mjs:9](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/src/slug.mjs#L9)` (`oldSlugOf`), which is the same regex as `[reference.ts:15](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/scripts/components/reference.ts#L15)`.

   Today's category names are single words, so nothing breaks yet. Suggestion: give `reference.ts` the real slugger, or narrow its comment.
5. **Shotgun Surgery / Primitive Obsession (docs path and repo URL).** The docs folder path is spelled out in `[site/astro.config.mjs:16](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/astro.config.mjs#L16)`, `[site/src/pages/index.astro:9](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/src/pages/index.astro#L9)` (regex), `[scripts/convert-wikilinks.mjs:16](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/scripts/convert-wikilinks.mjs#L16)` and `[scripts/components/paths.ts:12](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/scripts/components/paths.ts#L12)`. The repo URL is hard-coded twice: `[site/astro.config.mjs:23](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/astro.config.mjs#L23)` and `[site/src/docs-links.mjs:13](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/src/docs-links.mjs#L13)`. `[site/src/docs-links.mjs:17](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/src/docs-links.mjs#L17)` finds the repo root with `resolve(root, '../../../..')`, which silently depends on how deep the docs folder sits.
6. **Mysterious Name / shadowing.** `[scripts/convert-wikilinks.mjs:43](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/scripts/convert-wikilinks.mjs#L43)`: `const text = label ?? …` shadows the `text` parameter of `convertLinks` (`:36`).
7. **Speculative Generality.** `scripts/convert-wikilinks.mjs` calls itself "One-off" yet stays in the repo, and the build error at `site/src/docs-links.mjs` points to it. The agreed guard was "build check only". This needs a deliberate keep-or-delete decision; the spec reviewer may weigh it too.
8. **Follow the code around you (minor).** The new root script is `.mjs`, but its neighbours in `scripts/` are `.ts` run by Node (`gen-components.ts`, `new-component.ts`). Rule: CONTRIBUTING "Follow the code around you". Judgement call, because the deleted `build-docs-site.mjs` set a precedent for `.mjs`.

Docs pages checked and current: `Code/Overview.md` (site/ and scripts listing), `Decisions/Component Registration.md:39,68`, `[UML/Coverage.md:65](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/src/content/docs/UML/Coverage.md#L65)`, `Code/Testing.md`, `Glossary.md`.

## Spec

# Spec review: 114-starlight-docs (main...4dd40c9)

Checked: the diff, the docs root, and a build from a clean checkout of HEAD in a scratch worktree. With the workaround noted under finding 1, the build passes: 49 pages, Mermaid blocks render as `class="mermaid"`, the Pagefind index covers the Glossary (which contains "cycle record"), `/docs/` opens on Vision, and the old-hash redirect map covers every page. A planted `[[Glossary]]` fails the build. No `[[` is left outside code, every page has a `title:` and no leftover H1, and `.obsidian/` is gone.

## (c) Looks implemented but is wrong

1. **A fresh checkout can't build the docs, so the CI job and the Pages deploy fail.**
   Spec: "A CI job builds the docs on every PR" and "`build:pages` and the Pages workflow publish as before" (decision 9).
   `[site/scripts/copy-assets.mjs:7](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/scripts/copy-assets.mjs#L7)` copies the favicon into `site/public/`. That folder isn't tracked: its only file is gitignored (`site/.gitignore:3`). On a clean checkout `copyFileSync` throws ENOENT. It works locally only because `site/public/` already exists there. Fix: `mkdirSync(..., { recursive: true })` before the copy, or track a `site/public/.gitkeep`.

2. **The converter mis-resolves absolute file arguments.**
   Spec: "The converter stays as `scripts/convert-wikilinks.mjs` for branches that still carry wikilinks" (decision 3).
   `[scripts/convert-wikilinks.mjs:397](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/scripts/convert-wikilinks.mjs#L397)` does `join(process.cwd(), f)`, which breaks for an absolute `f`. Use `resolve`. Minor.

## (a) Missing or partial

3. **One reference to the old docs folder is left.**
   Spec: "all references to `docs/BroncoSPUR` follow" (decision 5).
   `[site/package.json:5](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/package.json#L5)`: "Starlight over docs/BroncoSPUR." The historical Reviews records still name the old path too, which is fine as history.

4. **The docs say to install the site's dependencies before `docs:dev` but not before `docs:build`.**
   Spec: "CONTRIBUTING and Code/Overview 'Running it' updated" (decision 9).
   `[CONTRIBUTING.md:89](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/CONTRIBUTING.md#L89)` mentions `npm install --prefix site` only on the `docs:dev` row, but `docs:build` needs it too. `[README.md:163](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/README.md#L163)` has the same gap. Code/Overview's "Running it" section is correct.

## (b) Not asked for (scope creep, all small)

5. A GitHub social link in the header (`[site/astro.config.mjs:482](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/astro.config.mjs#L482)`), and a `preview` script (`[site/package.json:9](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/package.json#L9)`).
6. The heading-id de-duplication in Component Reference changed from repeated `-` to `-1`, `-2` (`[scripts/components/reference.ts:316-324](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/scripts/components/reference.ts#L316-L324)`). It is needed for Starlight's slugs, so it's justified, but the spec doesn't mention it.

No other gaps: decisions 1, 2, 4, 6, 7, 8 and 10 are carried out as written. Live components were correctly left out (#115).

## Bugs

# Bugs review: 114-starlight-docs

## P0 · The docs build crashes on every fresh checkout, so the CI docs job and the Pages deploy fail · [site/scripts/copy-assets.mjs:7](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/scripts/copy-assets.mjs#L7)

Scenario: Given a fresh clone (CI, Pages, a new contributor), when `npm run docs:build` or `build:pages` runs, then it should build the site. But it dies in `npm run assets` before Astro starts.

Evidence: `copyFileSync(join(site, '..', 'public', 'favicon.svg'), join(site, 'public', 'favicon.svg'))`. `site/public/` holds only the ignored `favicon.svg` (`site/.gitignore`: `public/favicon.svg`), so git doesn't track the folder. `git ls-files site` lists no `site/public`. `copyFileSync` doesn't create folders. It works locally only because the folder was left over from building the prototype.

Confidence: Confirmed. Cloned the branch into a scratch folder and ran `node site/scripts/copy-assets.mjs`: `ENOENT ... -> .../clonetest/site/public/favicon.svg`. With `site/public/` created by hand, the step passed.

## P3 · Generated Contents anchors break for names that the two slug functions treat differently · [scripts/components/reference.ts:15](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/scripts/components/reference.ts#L15)

Scenario: Given a category folder or component type with `_`, `/`, `.`, `&` or a spaced hyphen, when `gen:components` writes the reference, then its Contents links should match the heading ids. But they don't, and the build fails with an invalid hash.

Evidence: the local `slug` turns every run of non-alphanumerics into one `-`. The site uses github-slugger: `a_b`→`a_b` (local `a-b`), `A/B`→`ab`, `a - b`→`a---b`. Today's five categories are safe.

Confidence: Confirmed by comparing the two slug functions' output.

## P3 · Links to non-Markdown files in the docs drop their `#fragment` · [site/src/docs-links.mjs:37](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/src/docs-links.mjs#L37)

Evidence: `: GITHUB + encodeURI(inRepo(target))` leaves out `tail`, unlike the other two branches. So `Proposal%20(annotated).pdf#page=3` loses its page.

Confidence: Confirmed by reading the code.

## P3 · A stray `%` in a link path crashes the build with an unclear error · [site/src/docs-links.mjs:33](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/src/docs-links.mjs#L33)

Evidence: `decodeURIComponent(rawPath)` throws `URIError` on `100%.md` or `a%2.md`, with no page named. An empty `[x]()` turns into a GitHub link to the page's folder and passes the validator.

Confidence: Confirmed by reading the code.

## P3 · The wikilink guard rejects escaped brackets · [site/src/docs-links.mjs:28](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/src/docs-links.mjs#L28)

Evidence: the parser removes the escapes, so the text node for `\[\[x\]\]` is `[[x]]`. A page that mentions wikilinks in prose, escaped on purpose, fails the build.

Confidence: Plausible. Assumes Sätteri unescapes text the way mdast does; not run.

## P3 · The converter takes a `# ` line inside a code block as the page title · [scripts/convert-wikilinks.mjs:62](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/scripts/convert-wikilinks.mjs#L62)

Scenario: Given a page with no H1, or with a ```sh block containing `# comment` before the H1, when the converter runs, then the code should stay. But that line is deleted and becomes `title:`.

Evidence: `titleToFrontmatter` runs `md.match(/^# (.+)\n+/m)` on the whole file, code blocks included. Also, `outsideCode` only protects fences at column 0 (`^```` with `m`), so wikilinks inside indented fences (in list items) are converted.

Confidence: Confirmed by reading the code.

## P3 · A redirect hash that names an Object property goes to a garbage URL · [site/src/pages/index.astro:20](https://github.com/officialbohaus/BroncoSPUR/blob/4dd40c90ed99ab1a2849b1f02116d2ec2bb74614/site/src/pages/index.astro#L20)

Evidence: `moved[...] ?? start` on a plain object. `#constructor` or `#toString` returns a function, and `location.replace(fn)` goes to `function Object() {...}`.

Confidence: Confirmed by reading the code.

Note: once, early on, a build with a broken link and a broken anchor in Vision.md passed the validator. Every later attempt (clean cache, warm cache, after `docs:build`) caught both, so I couldn't reproduce it, and it isn't counted as a finding.
