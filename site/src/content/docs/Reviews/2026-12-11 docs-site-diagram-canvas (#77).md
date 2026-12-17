---
title: "Preflight review: docs-site-diagram-canvas (#77)"
---

- **Range:** `1755468..d111116` (`main...docs-site-diagram-canvas`), one commit: Pan and zoom the docs site's diagrams
- **Diff:** 1 file (`scripts/docs-site/template.html`), +201 −1. Code only; docs are reference.
- **Spec:** no issue. Brad's request for a pan-and-zoom canvas like the Workbench, and the three choices he signed off: inline and full window, the wheel split by view, and a small script of our own.
- **Cost:** Build 599,172 · Standards 117,620 · Spec 109,558 · Bugs 186,789 · orchestration 692,575 (cost tokens). Bugs = 31.2% of Build; all three reviewers = 69.1%; with orchestration = 184.7% (orchestration also covers applying the fixes and the browser recheck).
- **Line numbers** in the reports and the table are as of `d111116`, the reviewed commit, and link to it.

## Diagrams

**How a diagram becomes a canvas.**

```mermaid
sequenceDiagram
  participant R as render()
  participant D as drawDiagrams
  participant M as mermaid.run
  participant C as diagramCanvas
  R->>D: after the page's HTML is in
  D->>M: pre.mermaid blocks
  M-->>D: SVGs drawn (or an error picture)
  loop each drawn SVG, still on the page
    D->>C: diagramCanvas(pre, svg)
    C->>C: size the SVG to its viewBox, wrap it in stage + controls
    C->>C: fit(), watch for resizes
  end
```

**Canvas views and what moves between them.**

```mermaid
stateDiagram-v2
  [*] --> Inline
  state Inline {
    [*] --> Fitted
    Fitted --> Moved : drag, buttons, + − keys, Cmd/Ctrl+wheel, pinch
    Moved --> Fitted : Fit or 0
    Fitted --> Fitted : resize refits
  }
  Inline --> Full : Expand
  Full --> Inline : Esc, Close, or leaving the page
  note right of Full
    wheel zooms
    touch pans and pinches
  end note
```

## Decisions

| # | Axis | Finding | Decision | Link |
|---|---|---|---|---|
| S1 | Standards | Small choices without a what/why comment: padding, the inline fit cap, zoom steps, wheel rates, `.catch().then()` order, the frame height, `z-index`, the doubled `max-width` | Fixed: a comment above each; the doubled max-width dropped | this branch |
| S2 | Standards | The docs-site wheel and touch rules aren't in a Decisions note | Disregard: the docs site is tooling; the rules are commented where they apply | — |
| S3 | Standards | Duplicated code: the button markup three times, the zoom clamp twice | Disregard | — |
| S4 | Standards | The click and key handlers map to the same actions, with the 1.25/0.8 steps repeated | Disregard | — |
| S5 | Standards | Names: `g.d`, `last`, `resized` | Fixed: `spread`, `lastGesture`, `resizeObserver` | this branch |
| S6 | Standards | `diagramCanvas` is about 150 lines: build, view, input and overlay in one | Disregard: the pieces share one view state | — |
| Sp1 | Spec | About 200 lines, against "about 100" | Disregard: 100 was an estimate | — |
| Sp2 | Spec | Controls are a row; the Workbench's are a column ([template.html:188](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L188)) | Disregard: keep the row | — |
| Sp3 | Spec | Error-picture diagrams are left uncanvased (not in the spec) | Keep | — |
| Sp4 | Spec | Accessibility extras (roles, focus) not in the spec | Keep | — |
| Sp5 | Spec | Inline fit never enlarges past 1×, so a small diagram doesn't fill its frame ([template.html:388](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L388)) | Fixed: inline Fit fills the frame too, up to 4× | this branch |
| Sp6 | Spec | `touch-action: pan-x pan-y` also stops the page's own pinch-zoom over a diagram ([template.html:182](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L182)) | Fixed: `touch-action: pan-x pan-y pinch-zoom` | this branch |
| Sp7 | Spec | `role="img"` can hide the canvas's buttons from screen readers ([template.html:368](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L368)) | Fixed: `role="group"` | this branch |
| B1 | Bugs | Fit can't fit a wide diagram on a narrow canvas: zoom stops at 0.2 (P2, Plausible) ([template.html:388](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L388)) | Fixed: the floor drops to the fitted zoom when that is below 0.2 | this branch |
| B2 | Bugs | Cmd/Ctrl + − = 0 zoom the diagram instead of the page (P3, Confirmed) ([template.html:415](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L415)) | Fixed: keys left to the browser with ⌘, Ctrl or Alt | this branch |
| B3 | Bugs | Esc mid-drag in full window can leave a stuck drag (P3, Plausible) ([template.html:476](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L476)) | Fixed: `lostpointercapture` and a buttonless mouse move end the drag; pointers dropped on open and close | this branch |
| B4 | Bugs | Ctrl+mouse wheel zooms about 2.7× a notch (P3, Plausible) ([template.html:425](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L425)) | Fixed: each wheel step capped at about 1.2×; line-mode deltas scaled | this branch |

## Standards

Standards review: scripts/docs-site/template.html (d111116)

**Documented standards**

- **Docs updated in the same change** (Overview.md, Conventions): not breached. No Code page describes how the docs site behaves. The only mentions are the `npm run docs:site` lines at [Overview.md:96](../Code/Overview.md) and :136, plus [UML/Coverage.md:61](../UML/Coverage.md), which lists the site with no diagram. Nothing goes stale.
- **Decisions get written down** ([Overview.md:123](../Code/Overview.md)), judgement call: the change settles some non-obvious UI rules. Inline, a plain wheel or touch scrolls the page; in full-window view, the wheel zooms and touch pans and pinches; fit never upscales past 1 inline ([template.html:422](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L422), :438, :388, CSS :180). No Decisions note covers the docs site, and UI.md says nothing about wheel or pinch. Whether this counts as "a UI rule" worth a note is Brad's call.
- **Brad's comment-above-choice rule**, which can be a hard breach: these small choices have no comment saying why.
  - [template.html:387](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L387) `const pad = 24;`
  - :388 the cap `full ? MAX_ZOOM : 1`: why fit only upscales in full-window view.
  - :407/:415 zoom steps 1.25/0.8.
  - :425 wheel sensitivities `e.ctrlKey ? 0.01 : 0.002`: the trackpad-pinch vs ⌘+wheel split isn't explained.
  - :331-333 `.catch(...).then(...)`: nothing says the order is deliberate so canvases still get built after a failure.
  - CSS :178 `clamp(320px, 60vh, 640px)` and :199 `z-index: 50`.
  - :363 `svg.style.maxWidth = 'none'` repeats CSS :186 `max-width: none !important` with no reason given for needing both.
- **Existing style**: it matches. The `// ---------- diagram canvas ----------` header, short lead comments and `var(--surface/--line/--fg/--bg/--muted)` usage all follow the file. The theme is handled through CSS variables only.

**Baseline smells** (all judgement calls)

- **Duplicated Code**:
  - The expand↔close button swap is written twice as near-identical `outerHTML` templates (:487-488, :498-499), and both repeat the button markup from :375-376. Extract a `button(act, label)` helper.
  - The zoom clamp `Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, …))` appears at :388 and :395. Extract `clampZoom`.
- **Repeated Switches**: the click handler (:405-412) and keydown handler (:413-420) both map inputs to the same in/out/fit actions with the 1.25/0.8 literals repeated. One `actions` map would serve both and give the steps a name.
- **Mysterious Name**:
  - `k`, `w`, `h`, `r`, `g`, `d`, `ps`, `last` (:358-435). `view.k` is the d3 convention, but `g.d` ("spread") and `last` lean on comments to make sense.
  - `resized` (:468) holds a ResizeObserver, not a state. `resizeObserver` would say what it is.
- **Long function** (not on the list, but worth noting): `diagramCanvas` (:356-507, about 150 lines) builds the DOM, keeps view state, wires four input types and owns the overlay. It could split into build / view / input / overlay pieces.

No Feature Envy, Data Clumps, Middle Man or Speculative Generality found.

## Spec

Spec review of docs-site-diagram-canvas (d111116). The only file changed is scripts/docs-site/template.html. Nearly every signed-off requirement is in place: the inline framed canvas fitted on load, + / − / fit / expand at bottom-right, a full-window overlay that Esc or × closes, the wheel split by view, drag to pan, two-finger pinch, zoom around the cursor clamped to 0.2–4×, the + − 0 keys, refit on resize until the reader moves the diagram, and leaving the page closing the overlay (:580). It adds no new dependency. I found nothing in docs/BroncoSPUR that describes the docs-site viewer, so no docs are left stale.

**(a) Missing or partial**
1. "About 100 lines in template.html". The change is about 200 lines: 23 of CSS and about 175 of JS ([template.html:176](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L176)–198 and :331–508). That is double the agreed size. The extra comes mostly from the a11y and dialog handling, icon markup and the button swapping in `openFull`/`closeOverlay`.
2. "Controls sit bottom-right like the Workbench". The position is right, but the layout differs. The Workbench's React Flow `<Controls>` ([src/ui/Canvas.tsx:132](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/src/ui/Canvas.tsx#L132)) is a vertical stack. Here the buttons sit in a horizontal row (`display: flex`, [template.html:187](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L187)–189). This is minor, but it doesn't match "like the Workbench".

**(b) Not asked for (scope creep)**
1. Diagrams Mermaid failed to draw are skipped and keep their error picture ([template.html:336](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L336)). Reasonable, and commented, but not in the spec.
2. Accessibility extras are not in the spec: the canvas gets `role="img"` and an aria-label (:368–369), the overlay gets `role="dialog"`/`aria-modal`, focus moves to the close and expand buttons, and the keys also accept `=`.

**(c) Implemented but looks wrong**
1. "Each diagram becomes a framed canvas in the page, starting fitted to its frame." Inline, `fit` caps the zoom at 1 ([template.html:388](https://github.com/officialbohaus/BroncoSPUR/blob/d111116/scripts/docs-site/template.html#L388), `full ? MAX_ZOOM : 1`). A small diagram therefore sits at its own size in the middle of a tall frame (clamp 320px–60vh) instead of filling it. That may be a deliberate "never enlarge" choice, but it isn't commented as one of Claude's small choices, and in the full-window view the same fit does enlarge.
2. "Inline, one-finger touch scrolls the page (touch pan and pinch happen in the full-window view)." Setting `touch-action: pan-x pan-y` (:182) also turns off the browser's own pinch-zoom over the inline diagram. A touch pinch there then does nothing at all: it doesn't zoom the diagram or the page. The spec only promised that one finger scrolls the page.
3. This one is a side effect of (b)2 rather than a spec item. `role="img"` on the canvas (:368) makes its children presentational to assistive tech. That can hide the zoom, fit and expand buttons from screen readers. If the a11y extras stay, the role should probably be `group` or `region`.

## Bugs

Bug review of d111116, which changes only scripts/docs-site/template.html. I found four issues, all P2 or P3. I couldn't reproduce any of them in a browser: the local preview has no network, so Mermaid never loaded and no diagrams were drawn.

**P2 · On narrow or very tall canvases, "Fit" can't fit the diagram · template.html `fit()` (`Math.max(MIN_ZOOM, …)`)**
Scenario: Given a wide class or package diagram on a phone, when the reader presses Fit (or the page first loads), the whole diagram should show. But zoom never goes below 0.2, so part of it stays off-canvas, and the reader can't zoom out any further by hand either.
Evidence: `const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min((r.width - 2 * pad) / w, …)))` with `MIN_ZOOM = 0.2`. A canvas about 340px wide gives (340−48)/w < 0.2 for any diagram wider than about 1460px. Inline, the height is capped at 640px, so the same thing happens to diagrams taller than about 2960px.
Confidence: Plausible. The clamp is confirmed in the code; whether any real diagram is that wide or tall is unchecked, because I couldn't render them.

**P3 · Browser-zoom shortcuts zoom the diagram instead of the page · template.html canvas `keydown` handler**
Scenario: Given the reader has dragged a diagram (the mousedown focuses the canvas, since `tabIndex = 0` and nothing prevents it), when they press ⌘/Ctrl+−, ⌘/Ctrl+= or ⌘/Ctrl+0, the browser should zoom the page. But the diagram zooms or refits, and `preventDefault()` blocks the browser's zoom.
Evidence: `if (e.key === '+' || e.key === '=') zoomCenter(1.25); else if (e.key === '-') … else if (e.key === '0') fit(); … e.preventDefault();` never checks `ctrlKey`, `metaKey` or `altKey`.
Confidence: Confirmed that the diagram zooms. That the page zoom is blocked inside the artifact iframe is Plausible.

**P3 · A drag can get stuck after Esc closes the full-window view mid-drag · template.html `openFull` / `closeOverlay`**
Scenario: Given the reader is mouse-dragging in the full-window view, when they press Esc before releasing the button, the drag should end. But `placeholder.replaceWith(canvas)` moves the canvas, and moving a node out of the document releases its pointer capture. The `pointerup` then goes to whatever element is under the mouse, so mouse pointer 1 stays in `pointers`, and the `dragging` class stays too. From then on, moving the mouse over the inline canvas with no button held pans the diagram (`pointermove` only checks `pointers.has`). It clears after the next click on the canvas.
Evidence: there is no `lostpointercapture` listener, and `release` only runs on `pointerup` or `pointercancel`. The same leak happens whenever capture fails (the empty `catch {}` around `setPointerCapture`) and the release lands outside the canvas.
Confidence: Plausible. It depends on the browser releasing capture when the node is moved, which is what the spec says.

**P3 · Ctrl+mouse-wheel zooms about 2.7× per notch · template.html `wheel` handler**
Scenario: Given a Windows or Linux reader with a mouse wheel, when they Ctrl+wheel an inline diagram, it should zoom in steady steps. But a notch reports `deltaY` of about 100, so the factor is `exp(-100*0.01)` ≈ 0.37 or 2.7. The whole 0.2–4 range is crossed in about 3 notches, while a plain wheel in the full-window view gives about 1.22 per notch.
Evidence: `Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))`. The 0.01 rate assumes a trackpad pinch, which sends small deltas with `ctrlKey` set, but a real Ctrl+wheel arrives with the same flag.
Confidence: Plausible. It depends on the platform's wheel delta size.

I checked these paths and found nothing wrong:
- `.catch().then()` still wraps the diagrams that drew when another one fails to parse.
- The `isConnected` guard covers a fast page change while Mermaid is still drawing.
- `closeOverlay` runs before `innerHTML` is replaced.
- The ResizeObserver disconnects once the canvas is gone.
- Pinch and pan don't jump when a finger lifts.
