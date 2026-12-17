---
title: "Preflight review: app-docs-link (#79)"
---

- **Range:** `a48bc9d..e33c8c9` (`main...app-docs-link`), one commit: Link the docs from the app's header
- **Diff:** 3 files (`src/App.tsx`, `src/index.css`, `src/ui/Icon.tsx`), +13 −2. Code only; docs are reference.
- **Spec:** no issue. Brad's request ("Add a link to the docs from the app") and his two choices: the subtitle under the name is the link, and it opens the docs deployed with the same build (the published docs under `npm run dev`).
- **Cost:** Build 321,167 · Standards 134,404 · Spec 101,871 · Bugs 105,181 · orchestration 878,221 including the fix sub-agent's 189,934 (cost tokens). Bugs = 32.7% of Build; all three reviewers = 106.3%; with orchestration = 379.8% (a 13-line change, so the ratios run high).
- **Line numbers** are as of `e33c8c9`, the reviewed commit, and link to it.
- **Findings were presented** as a drawing, each finding's "now" beside its fix, with the choice under each.

## Diagrams

**Where the link goes.**

```mermaid
flowchart LR
  link["Subtitle link<br/>Datapath simulator · docs"] --> dev{"import.meta.env.DEV?"}
  dev -- "npm run dev" --> pub["Published docs<br/>officialbohaus.github.io/BroncoSPUR/docs/"]
  dev -- "any build" --> rel["BASE_URL + docs/<br/>/BroncoSPUR/docs/"]
  rel --> pages["Pages build: dist/docs exists"]
  rel -.-> local["Local npm run build: no dist/docs (B1)"]
```

## Decisions

Sp1 repeats B1 and Sp3 repeats S4; each is folded into the one it repeats.

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| S1 | Standards | UI Architecture.md:11 and UI Overview.md:37 don't list the docs link (hard: docs change with the code) | Fix | 7d5791c |
| S2 | Standards | The published docs URL is written in [src/App.tsx:76](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/App.tsx#L76) and the base in [vite.config.ts:12](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/vite.config.ts#L12) | Fix: define the Pages address once in vite.config.ts | 7d5791c |
| S3 | Standards | Lime hover ([src/index.css:216](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/index.css#L216)) is a role the Color decision doesn't give lime | Fix: hover uses --tool-hover | 7d5791c |
| S4 | Standards | outline: none on focus ([src/index.css:216](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/index.css#L216)): keyboard focus shows only colour (also Sp3) | Fix: 2px lime focus ring, like the mode toggle | 7d5791c |
| Sp1 | Spec | Folded into B1 | — | — |
| Sp2 | Spec | New tab and tooltip not asked for in words | Keep (the ↗ in the preview implied it) | — |
| Sp3 | Spec | Folded into S4 | — | — |
| B1 | Bugs | A local build links to /BroncoSPUR/docs/, which only the Pages workflow puts in dist ([src/App.tsx:76](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/App.tsx#L76)), P3, Confirmed | Fix: an npm run build:pages script, run by the Pages workflow too | 7d5791c |

## Standards

# Standards review: app-docs-link (e33c8c9)

Scope: `src/App.tsx`, `src/index.css`, `src/ui/Icon.tsx`. 4 findings: 1 hard, 3 judgement calls.

## Hard violations

1. **Stale Code pages for the header.** `docs/BroncoSPUR/Code/UI Architecture.md:11` (Header row lists brand mark and name, circuit picker, program selector, A-/A+, theme toggle) and `docs/BroncoSPUR/Code/UI Overview.md:37` (`header  Circuit picker · Program picker · File menu ...`) don't mention the new docs link in the subtitle. The diff updates only `Decisions/UI.md`.
   Standard: `docs/BroncoSPUR/Code/Overview.md`, Conventions: "Docs are updated in the same change as the code. A change to how something works updates its page under Code (and its decision, if one changes)."
   Code: `[src/App.tsx:119-122](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/App.tsx#L119-L122)`.

## Judgement calls

2. **Duplicated Code / Shotgun Surgery: the Pages origin and base path are hard-coded again.** `[src/App.tsx:76](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/App.tsx#L76)`:
   `const DOCS_URL = import.meta.env.DEV ? 'https://officialbohaus.github.io/BroncoSPUR/docs/' : ...`
   The same `/BroncoSPUR/` base is in `[vite.config.ts:12](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/vite.config.ts#L12)` (`base: command === 'build' ? '/BroncoSPUR/' : '/'`), and the origin is in comments at `[vite.config.ts:10](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/vite.config.ts#L10)` and `[.github/workflows/pages.yml:2-3](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/.github/workflows/pages.yml#L2-L3)`. If the repo or Pages host is renamed, the dev link breaks without warning. You could put the published origin in one place, for example a `define` or env var in `vite.config.ts`. That is small, so leaving it is defensible. The comment above it does meet Brad's what-and-why rule.

3. **Lime used for a new role.** `[src/index.css:216](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/index.css#L216)`:
   `.brand-docs:hover, .brand-docs:focus-visible { color: var(--lime); outline: none; }`
   `Decisions/UI.md`, "Color", lists lime's roles: "Changed since the previous cycle", the selected node's wires, and the primary-action accent. A link hover isn't one of these. Other header hovers use `--tool-hover` (`.menu-item`, `[src/index.css:937](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/index.css#L937)`). Either switch to `--tool-hover`/`--ink`, or add the role to the Color section.

4. **Focus ring removed, and only a color change replaces it.** `[src/index.css:216](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/index.css#L216)` (`outline: none`). The small (0.625rem) muted uppercase text turning lime is a weak focus signal for keyboard users. `.mode-toggle:focus-visible` (`[src/index.css:578](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/index.css#L578)`) keeps a 2px lime outline. Other rules in the file (`.tok`, `.menu-item`) also drop the outline, so this follows a local pattern rather than breaking a documented rule.

## Checked, no finding

- `[src/ui/Icon.tsx:2](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/ui/Icon.tsx#L2),14`: the new icon is one import plus one line, as the comment at `[Icon.tsx:6-7](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/ui/Icon.tsx#L6-L7)` asks. It is named for its purpose (`external`), like `library: Blocks`.
- `[src/App.tsx:74-75](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/App.tsx#L74-L75)` and `[src/index.css:214](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/index.css#L214)`: both small choices have a what/why comment directly above them.
- `[src/App.tsx:119](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/App.tsx#L119)`: `target="_blank"` with `rel="noopener"`. The link has its own text, so the `aria-hidden` icon is fine (`Icon.tsx` doc).
- `Decisions/UI.md` Header section is updated, so it matches the code.

## Spec

# Spec review: app-docs-link

Spec: Brad, 2026-12-11, "Add a link to the docs from the app" (placement "Under the brand", target "Same deploy").

Both choices are implemented as signed off. The subtitle is now the link and its text matches the preview (`[src/App.tsx:119-122](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/App.tsx#L119-L122)`). `DOCS_URL` picks `${BASE_URL}docs/` in builds and the Pages URL under `import.meta.env.DEV` (`[src/App.tsx:76](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/App.tsx#L76)`). The icon comes from Lucide through `Icon.tsx` (`[src/ui/Icon.tsx:2](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/ui/Icon.tsx#L2),14`). `docs/BroncoSPUR/Decisions/UI.md` is updated, so the docs are not stale.

## (a) Missing or partial

1. **Low: the docs link 404s in a local production build.**
   > "In the built app, `docs/` next to it (from Vite's BASE_URL)"

   `[src/App.tsx:76](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/App.tsx#L76)` sends any non-DEV build to `/BroncoSPUR/docs/`. Only CI copies `docs-site` into `dist/docs` (`[.github/workflows/pages.yml:35-36](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/.github/workflows/pages.yml#L35-L36)`). `npm run build` (`[package.json:8](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/package.json#L8)`) does not, so after `npm run build && npm run preview` the link 404s. The spec only names `npm run dev` as the case with no docs. Either accept this and note it in the code comment, or have the build or preview script include the docs.

## (b) Scope creep

2. **Trivial: new tab and tooltip.**
   > "Make "Datapath simulator" under the name a link to the docs."

   `target="_blank"`, `rel="noopener"` and the `title` tooltip (`[src/App.tsx:119-120](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/App.tsx#L119-L120)`) were not asked for in words. The ↗ in the signed-off preview implies an external link or new tab, so this looks intended. Mention it in the PR.

3. **Low: hover and focus restyle.**
   > "Quieter, but harder to find."

   `[src/index.css:216](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/index.css#L216)` turns the link lime on hover or focus, which is in keeping with "quiet until hovered". It also sets `outline: none` on `:focus-visible`, so a keyboard user sees only the colour change, with no focus ring. That was not specified. Flag it for the standards and accessibility review rather than as a spec miss.

## (c) Implemented but looks wrong

None. `.brand-docs` comes after `.brand-sub`, so its `display: inline-flex` wins over `display: block`. The link keeps the subtitle's muted, uppercase look, which matches "Quieter".

## Bugs

# Bugs review: app-docs-link (e33c8c9)

Scope: `src/App.tsx` (DOCS_URL and header link), `src/index.css`, `src/ui/Icon.tsx`. Runs in the browser; the URL is fixed at build time by Vite (`import.meta.env.DEV`, `BASE_URL`), and the docs reach the deploy only through `.github/workflows/pages.yml`.

Checked and fine: on Pages the link resolves to `/BroncoSPUR/docs/`, and `docs-site/index.html` is copied to `dist/docs/index.html`, so the trailing slash serves it. `.brand-docs` comes after `.brand-sub` with the same specificity, so `inline-flex` overrides `display: block` as intended. `rel="noopener"` with `target="_blank"` is safe. No state, storage or user input is involved.

## Findings

### P3 · A local production build links to docs that are not in it · [src/App.tsx:76](https://github.com/officialbohaus/BroncoSPUR/blob/e33c8c989101310e5f24f7dcc328e1e3eab14789/src/App.tsx#L76)

Scenario: Given a developer runs `npm run build && npm run preview` (or serves `dist/` some other way), When they click "Datapath simulator · docs", Then the docs should open, But `/BroncoSPUR/docs/` does not exist in `dist/`. With Vite preview's SPA fallback this probably opens a second copy of the app in the new tab instead of a 404.

Evidence: `const DOCS_URL = import.meta.env.DEV ? 'https://…/BroncoSPUR/docs/' : \`${import.meta.env.BASE_URL}docs/\``. `DEV` is false for any `vite build`. But only the CI workflow adds the docs: `run: npm run docs:site` then `run: cp -r docs-site dist/docs`. `npm run build` (`tsc -b && vite build`) never does. So the "same deploy" target holds only for the Pages artifact, not for every production build.

Confidence: Confirmed that `dist/docs` is missing locally (traced the scripts). Plausible for exactly what the new tab shows: that depends on Vite preview's fallback behaviour, which I did not run.

No other bugs found.
