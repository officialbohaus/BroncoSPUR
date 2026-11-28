# Tech Stack

Settled 2026-11-27.

## Decision

- **Frontend only**, with no backend this semester.
- **React + TypeScript + Vite + Vitest** (already set up).
- **React Flow (`@xyflow/react`)** for the canvas. It provides nodes with typed handles (ports), draggable edges, orthogonal "step" edge routing, zoom/pan and snap-to-grid, which covers proposal timeline steps 2–4.
- How the editor feels (grid size, 90° rotation, auto-generated IDs like `mux2_3`, shortcuts) is the UI owner's call, starting from React Flow defaults. It doesn't need decision notes unless it changes the [[Datamodel]].

## Workflow

- Feature branches → PRs into `main`.
- A GitHub Actions CI job runs `lint`, `test` and `build` on each PR.
- `main` auto-deploys to GitHub Pages.

## Ownership

- **Brad:** sim core, components, `circuitBuilder`, preset, assembler/disassembler.
- **Piper:** editor and canvas, the visual registry, panels and visualization. Since 2026-11-28, Brad has taken this over for now.

## Dec 2 cut

- No CI or Pages: the demo runs locally from `npm run dev`.
- React Flow renders the preset as a fixed, view-only canvas.
