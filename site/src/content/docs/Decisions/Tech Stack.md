---
title: "Tech Stack"
---

Settled 2026-11-27.

## Decision

- **Frontend only**, with no backend this semester. The app is frontend only; a dev-only tool may serve routes from its own dev server (the docs editor reads and writes the docs folder that way). Such tools never ship or deploy.
- **React + TypeScript + Vite + Vitest** (already set up).
- **React Flow (`@xyflow/react`)** for the canvas. It provides nodes with typed handles (ports), draggable edges, orthogonal "step" edge routing, zoom/pan and snap-to-grid, which covers proposal timeline steps 2–4.
- **Docs**: a Starlight (Astro) site in `site/`, with the pages in `site/src/content/docs` as plain Markdown, relative file links and `title` frontmatter. It replaced the Obsidian vault and the home-made single-page builder (#114). Starlight was chosen over Docusaurus after a prototype: it is lighter and uses the same Vite toolchain as the app. Live components in pages are to come (#115).
- **Docs editor** (#119): a dev-only Astro project in `site/tools/docs-editor` that renders pages through the same `site/src/docs-pipeline.mjs` as the site ([Docs Editor](../Code/Docs%20Editor.md)). Written in plain JavaScript with JSDoc, not TypeScript, so it runs in Node and the browser with no build step. CodeMirror 6 for the Markdown, pinned to exact versions. The sidebar's top-level groups live in `site/src/sidebar.json`, so the editor can add, rename and drop them as folders change.
- How the editor feels (grid size, 90° rotation, auto-generated IDs like `mux2_3`, shortcuts) started from React Flow defaults and is Brad's call from 2026-12-09. It doesn't need decision notes unless it changes the [Datamodel](Datamodel.md).

## Workflow

- Feature branches → PRs into `main`.
- A GitHub Actions CI job runs `lint`, `test` and `build` on each PR. A second job, `docs`, builds the docs site and fails on a broken link or anchor between pages, or a leftover wikilink.
- Node is pinned to one LTS major in `.nvmrc` (26 since 2026-12-16); CI and contributors use the same one. Patches float. Tracking `lts/*` instead would move CI to the next major without anyone noticing.
- `main` auto-deploys to GitHub Pages.

## Ownership

*Changed 2026-12-09:* Brad owns the whole project and makes all decisions. Up to Dec 2, Brad built the sim core, components, preset and disassembler, and Piper built the UI (canvas, visual registry, panels and visualization). See [Scope](../History/Scope.md), "Ownership".

## Dec 2 cut

- No CI or Pages: the demo runs locally from `npm run dev`.
- React Flow renders the preset as a fixed, view-only canvas.
