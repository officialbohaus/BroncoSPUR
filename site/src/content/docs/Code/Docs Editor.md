---
title: "Docs Editor"
---

**Covers:** [`docsMarkdown`](../../../docs-pipeline.mjs#L25-L33), [`docsIntegrations`](../../../docs-pipeline.mjs#L36), [`docsStarlight`](../../../docs-pipeline.mjs#L42-L47), [`SITE`](../../../docs-pipeline.mjs#L13), [`BASE`](../../../docs-pipeline.mjs#L14), [`DOCS_DIR`](../../../docs-pipeline.mjs#L16), [`editorServer`](../../../../tools/docs-editor/server/index.mjs#L25-L49), [`OTHERS`](../../../../tools/docs-editor/server/index.mjs#L23), [`editorRoutes`](../../../../tools/docs-editor/server/routes.mjs#L40-L68), [`docsFs`](../../../../tools/docs-editor/server/docs-fs.mjs#L38-L168), [`pagePath`](../../../../tools/docs-editor/server/docs-fs.mjs#L8-L11), [`hasTitle`](../../../../tools/docs-editor/server/docs-fs.mjs#L20), [`DocsError`](../../../../tools/docs-editor/server/docs-fs.mjs#L23-L29), [`drafts`](../../../../tools/docs-editor/server/drafts.mjs#L16-L42), [`DRAFTS_DIR`](../../../../tools/docs-editor/server/drafts.mjs#L10), [`docsEvents`](../../../../tools/docs-editor/server/events.mjs#L11-L30), [`sidebarFile`](../../../../tools/docs-editor/server/sidebar.mjs#L11-L39), [`openPages`](../../../../tools/docs-editor/app/pages.mjs#L38-L292), [`SCRATCH`](../../../../tools/docs-editor/app/pages.mjs#L14), [`newPageText`](../../../../tools/docs-editor/app/pages.mjs#L20-L26), [`findLinks`](../../../../tools/docs-editor/shared/links.mjs#L23-L46), [`resolveLink`](../../../../tools/docs-editor/shared/links.mjs#L52-L59), [`moved`](../../../../tools/docs-editor/shared/links.mjs#L71-L72), [`relinkText`](../../../../tools/docs-editor/shared/links.mjs#L82-L97), [`brokenLinks`](../../../../tools/docs-editor/shared/links.mjs#L104-L110), [`textBox`](../../../../tools/docs-editor/app/text-box.mjs#L29-L87), [`smartInsert`](../../../../tools/docs-editor/app/insert.mjs#L84-L134), [`explorer`](../../../../tools/docs-editor/app/explorer.mjs#L15-L107), [editor.mjs](../../../../tools/docs-editor/app/editor.mjs), [tools/docs-editor/astro.config.mjs](../../../../tools/docs-editor/astro.config.mjs), [sidebar.json](../../../sidebar.json), [site/astro.config.mjs](../../../../astro.config.mjs)
**Checked against:** `607004d`
**Tags:** `module:docs-editor` `concept:docs-pipeline` `concept:sidebar-groups` `state:editor-page` `scenario:save-change-on-disk` `scenario:rename-relink`

`site/tools/docs-editor/`. The docs editor is a dev-only tool for writing these docs pages: Markdown on the left, the page as the docs site renders it on the right, and a toolbar of starlight-codeblocks features above. It is not part of the BroncoSPUR app: it lives outside `src/`, isn't linted as app code, isn't part of `npm run build`, and is never built or published. It is written in plain JavaScript with JSDoc.

## Running it

```sh
npm install --prefix site   # once
npm run docs:editor
```

It serves at `http://localhost:4330/editor/` ([astro.config.mjs](../../../../tools/docs-editor/astro.config.mjs)); the address the dev server prints (`/`) redirects there. Saving writes straight into `site/src/content/docs/`, so the changes show up in `git status` like any other edit.

## How it is put together

The editor is its own Astro project, run with `astro dev --root tools/docs-editor`. It builds its Markdown processor, integrations and Starlight options from the same module as the docs site, [docs-pipeline.mjs](../../../docs-pipeline.mjs), so the preview renders a page exactly as the site does. The site itself is a Starlight site ([Tech Stack](../Decisions/Tech%20Stack.md)).

| Folder | Holds |
|---|---|
| `astro.config.mjs` | The Astro project: port 4330, the docs pipeline, the editor's server integration, CodeMirror pre-bundled |
| `server/` | The dev-server side: the routes, the docs folder (`docs-fs.mjs`), the preview's drafts, live notices, the sidebar groups |
| `app/` | The editor page and its scripts, run in the browser |
| `shared/` | Link and path code that runs both in Node and in the browser |
| `src/content/docs/` | The drafts folder: what the preview renders |

```mermaid
flowchart LR
    app["<b>Browser app</b><br/>app/*.mjs<br/>editor.mjs, pages.mjs, api.mjs"]
    routes["<b>/__editor routes</b><br/>server/routes.mjs"]
    fs["docs-fs.mjs"]
    dr["drafts.mjs"]
    sb["sidebar.mjs"]
    ev["events.mjs"]
    docs[("site/src/content/docs")]
    json[("site/src/sidebar.json")]
    drafts[("tools/docs-editor/src/content/docs<br/>(drafts)")]
    astro["Astro + docs-pipeline.mjs"]
    frame["Preview iframe"]

    app -->|"fetch"| routes
    routes --> fs --> docs
    fs --> sb --> json
    routes --> dr --> drafts
    docs -.->|"watcher"| ev -.->|"server-sent events"| app
    drafts --> astro --> frame
```

### Why the editor page isn't an Astro page

Astro reloads every page it serves when a draft changes, and the editor must keep its text, cursor and undo while the preview reloads. So [`editorServer`](../../../../tools/docs-editor/server/index.mjs#L25-L49), an Astro integration, serves `app/index.html` as a plain file at `/editor/` through middleware, and mounts the routes at `/__editor`. The page's scripts still load through Vite's `/@fs/` prefix, so their imports resolve from `site/node_modules`.

## The preview: drafts

The preview never shows the docs folder itself. It shows a **draft**: a copy of the page's current text that the editor writes to its own `tools/docs-editor/src/content/docs/` ([`DRAFTS_DIR`](../../../../tools/docs-editor/server/drafts.mjs#L10)).

- **When**: 400 ms after typing stops ([editor.mjs](../../../../tools/docs-editor/app/editor.mjs)), so each keystroke doesn't rebuild the page. An unchanged draft isn't rewritten, since each write reloads the preview.
- **Where**: at the same path the page has under the site's docs folder, so relative links and the Glossary's cards render as on the site ([`drafts`](../../../../tools/docs-editor/server/drafts.mjs#L16-L42)).
- **Links** in a draft point at the published site: the editor's config passes `base: SITE + BASE` to [`docsMarkdown`](../../../docs-pipeline.mjs#L25-L33), since the other pages aren't served here.
- **One at a time**: writing a draft for another page removes the previous one.
- **Clean start**: each start empties the drafts folder, leaving only a `Scratch.mdx`, so Starlight doesn't warn of an empty collection.
- **Title**: Starlight needs one, so a draft with no frontmatter is titled after its file.

`POST draft` answers the preview's address; the editor points the iframe there when it changes, and otherwise lets Astro's reload refresh it, keeping the scroll position.

## The routes

The API between the browser app and the server, under `/__editor/` ([`editorRoutes`](../../../../tools/docs-editor/server/routes.mjs#L40-L68)). It's a thin layer over [`docsFs`](../../../../tools/docs-editor/server/docs-fs.mjs#L38-L168) and [`drafts`](../../../../tools/docs-editor/server/drafts.mjs#L16-L42).

| Route | Does |
|---|---|
| `GET pages` | Every docs page's path |
| `GET tree` | `{ folders, pages, broken }`: the explorer's tree and broken links |
| `POST page {path, text}` | Creates a page: 409 if it exists, 422 no title |
| `POST folder {path}` | Creates a folder (and a sidebar group at the top level) |
| `DELETE entry?path` | Deletes a page, or a folder holding no files |
| `POST rename {from, to}` | Renames a page or folder: `{ linkers }`, files linking to it |
| `POST relink {from, to, skip}` | Fixes those links on disk, but in `skip`: `{ updated }` |
| `GET page?path` | A page's text |
| `PUT page {path, text, base, force}` | Saves it: 200 `{ base }`, 409 `{ disk }` changed on disk, 422 no title |
| `POST draft {path, text}` | Writes the preview's draft: `{ url }` |
| `GET events` | Live notices of changes in the docs folder |

A [`DocsError`](../../../../tools/docs-editor/server/docs-fs.mjs#L23-L29) becomes its HTTP status with `{ error, ...data }`; a missing file is a 404, a body that isn't JSON a 400, anything else a 500. Every path goes through [`pagePath`](../../../../tools/docs-editor/server/docs-fs.mjs#L8-L11), which refuses one that leaves the docs folder or isn't `.md` or `.mdx`.

## Open pages and their states

The browser keeps the pages it has open in [`openPages`](../../../../tools/docs-editor/app/pages.mjs#L38-L292), a store with no DOM, so the tests drive it directly. Each is a `Page`:

```js
{ path, text, base, disk? }
```

- `text` is what's in the editor.
- `base` is the file's text as loaded or last saved. A page is **unsaved** while `text` differs from `base`.
- `disk` holds the file's new text when it **changed on disk** while the page was unsaved.

| State | Mark | What it means |
|---|---|---|
| Saved | none | `text` equals `base` |
| Unsaved | ● | `text` differs from `base` |
| Changed on disk | ▲ | `disk` is set; a banner offers **Load theirs** and **Keep mine** |
| Gone | ● | The file was deleted on disk while the page was unsaved; Save offers to create it again |

```mermaid
stateDiagram-v2
    [*] --> Saved: open
    Saved --> Unsaved: edit
    Unsaved --> Saved: save / discard
    Saved --> Saved: onDisk (reloads the new text)
    Unsaved --> ChangedOnDisk: onDisk / save refused (409)
    ChangedOnDisk --> Saved: loadTheirs (= discard) / save with force
    ChangedOnDisk --> Unsaved: keepMine (base = disk)
    Unsaved --> Gone: save finds no file (404)
    Gone --> Saved: recreate
    ChangedOnDisk: Changed on disk ▲
```

- **`keepMine`** takes the file's text as the new `base`, so the next save overwrites the file.
- **`loadTheirs`** is `discard`: the page takes the file's text (from `disk` when set).
- **`recreate`** writes a deleted file again with the page's text (`POST page`).
- A saved page deleted on disk is forgotten and its tab closed; an unsaved one is kept.

## Saving and the change-on-disk check

1. `pages.save` sends `PUT /__editor/page {path, text, base, force}`.
2. [`docsFs.save`](../../../../tools/docs-editor/server/docs-fs.mjs#L38-L168 "docsFs") reads the file and compares its text with `base`. If they differ and `force` isn't set, it answers 409 with `{ disk }`, the file's text. Otherwise it writes `text` and answers it as the next `base`.
3. On a 409 the editor asks whether to overwrite the file. Yes saves again with `force`; no marks the page ▲ and shows the banner.
4. On a 404 the file is gone: the editor asks whether to create it again (`recreate`).

The check compares the text itself, not a modification time or a hash. A save needs a `title:` line in the frontmatter ([`hasTitle`](../../../../tools/docs-editor/server/docs-fs.mjs#L20)), which Starlight needs to build the page; without one it's a 422.

**Save all** saves every unsaved page that didn't change on disk, skips the ones that did, and lists the ones it couldn't save, with why. A page with nothing unsaved needs no saving: when its file changes on disk it simply reloads.

## Live notices of changes on disk

[`docsEvents`](../../../../tools/docs-editor/server/events.mjs#L11-L30) adds the docs folder to the Vite dev server's file watcher and sends each change to every open editor as a server-sent event on `GET /__editor/events`:

```js
{ kind: 'change' | 'add' | 'remove' | 'addDir' | 'removeDir', path }  // path under the docs folder
```

The editor ([editor.mjs](../../../../tools/docs-editor/app/editor.mjs)):

- reads the tree again 150 ms after the last of a burst, so one save or rename gives one read;
- for an open page that changed, reads the file and calls `pages.onDisk`: a saved page reloads, an unsaved one is marked ▲;
- for an open page that was removed, forgets it unless it's unsaved;
- ignores remove notices for the old name of a rename in flight, so they can't close a tab that's about to move.

## Storage

Open pages survive a reload in `localStorage`. Each kept page has its own slot, `docs-editor:page:<path>`, and `docs-editor:tabs` holds `{ active, tabs }`, so two editor windows don't overwrite each other's pages: a window empties only the slots it wrote or loaded.

Only what can't be read back from disk is kept: unsaved pages, pages with `disk` set, and the scratch page. On load, each kept page is checked against its file (`onDisk`), and one whose file is gone is forgotten unless unsaved. Closing a tab keeps a page's unsaved text; the explorer still marks it.

| Key | Holds |
|---|---|
| `docs-editor:page:<path>` | One kept `Page` |
| `docs-editor:tabs` | `{ active, tabs }` |
| `docs-editor:scratch-format` | The scratch page's format, `.md` or `.mdx` |
| `docs-editor:explorer-hidden` | Whether the explorer is hidden |
| `docs-editor:open-folders` | Which folders are open in the explorer |

## The explorer

[`explorer`](../../../../tools/docs-editor/app/explorer.mjs#L15-L107) shows the docs folders and pages as a tree, with Scratch pinned at the top. Folders open and close, and are remembered. Each page shows its marks:

- ● unsaved
- ▲ changed on disk
- ⚠ links to docs pages that don't exist. Hovering lists them; clicking ⚠ opens the page at the first broken link's line.

The ⚠ check is the editor's own, [`brokenLinks`](../../../../tools/docs-editor/shared/links.mjs#L104-L110): it looks only at links to `.md` and `.mdx` pages inside the docs folder, and not at `#anchors`. The site's build checks everything else.

Right-clicking opens a menu, by the kind of entry:

| Entry | Menu |
|---|---|
| The docs folder (root) | New page, New folder |
| A folder | New page, New folder, Rename, Delete |
| A page | Discard changes (when unsaved), Rename, Delete |
| Scratch | none |

## The scratch page

The **scratch page**, `Scratch.mdx` ([`SCRATCH`](../../../../tools/docs-editor/app/pages.mjs#L14)), is a draft that's never saved, only turned into a new page. In the New page dialog, **Start from the scratch page's text** moves its text into the new page and empties it. A switch in the toolbar sets its format to `.md` or `.mdx`: components such as Scrollycoding need `.mdx`.

## New pages, folders, delete and the sidebar groups

- **New page** asks for a title and a format. The file is named after the title, and the title is written into the frontmatter ([`newPageText`](../../../../tools/docs-editor/app/pages.mjs#L20-L26)). A title can't contain `/` or `\`.
- **New folder** at the top level also gets a sidebar group.
- **Delete** deletes a page (git can bring it back), or a folder that holds no files: a folder that still does is refused.

The docs site's top-level groups live in [sidebar.json](../../../sidebar.json) as `{ label, directory, collapsed? }`. [site/astro.config.mjs](../../../../astro.config.mjs) builds the sidebar from it, after a fixed Project group (vision, api-contract, glossary). [`sidebarFile`](../../../../tools/docs-editor/server/sidebar.mjs#L11-L39) keeps it in step with the top-level folders:

- a new top-level folder gets a group, inserted before History and Reviews so those stay last;
- renaming a top-level folder renames its group: a label equal to the folder's name follows it, a hand-written label is kept;
- deleting a top-level folder drops its group.

## Rename and relink

Rename keeps a page in its folder and keeps its `.md` or `.mdx`. It warns that the page's address on the site changes, with no redirect, so links from outside the site to the old address stop working. Then:

1. The server renames the file or folder and answers `linkers`: the docs pages, plus `README.md` and `CONTRIBUTING.md` ([`OTHERS`](../../../../tools/docs-editor/server/index.mjs#L23)), whose links point at the old name.
2. The editor adds the unsaved pages whose unsaved text links to the old name (`unsavedLinkers`), since the server sees only the text on disk, and moves its open pages and tabs to the new name (`renamed`).
3. It offers to update the links. Unsaved pages are fixed in the browser (`relinkUnsaved`) and stay unsaved; the rest are fixed on disk by `POST relink`, with `skip` set to the unsaved ones.

How a link is rewritten, in [`relinkText`](../../../../tools/docs-editor/shared/links.mjs#L82-L97):

- `#anchors` are kept;
- links in fenced code blocks and in inline code are left alone ([`findLinks`](../../../../tools/docs-editor/shared/links.mjs#L23-L46));
- a link that still reaches its page keeps its form;
- a new link is written relative to the page, with spaces as `%20`.

The same code, `shared/links.mjs` and `shared/paths.mjs`, is pure and browser-safe, so Node fixes files on disk and the browser fixes unsaved text with it.

## The toolbar and smart insert

The toolbar offers the starlight-codeblocks features in the plugin's own groups, each with a **?** link to its docs ([features.mjs](../../../../tools/docs-editor/app/features.mjs)). What a button inserts depends on where the cursor is ([`smartInsert`](../../../../tools/docs-editor/app/insert.mjs#L84-L134)):

- **Inside a code block**: an attribute on the block's opening fence, or a comment directive written in the block's language.
- **Outside one**: a small working example.
- A feature whose example needs `.mdx` is refused on a `.md` page.

## The text editor

[`textBox`](../../../../tools/docs-editor/app/text-box.mjs#L29-L87) puts CodeMirror 6 behind a small interface, so the page's script doesn't depend on which editor it is: `text`, `selection`, `set` (a new document, undo cleared), `replace` (an undoable edit), `goTo`, `focus`, `onChange`. It gives Markdown with each code block highlighted in its own language, line numbers, find and replace (⌘F), wrapped lines, and the system's light or dark look.

The CodeMirror packages are pinned to exact versions in `site/package.json` and pre-bundled (`optimizeDeps` in [astro.config.mjs](../../../../tools/docs-editor/astro.config.mjs)): found on first load, Vite would reload the page to add them.

## Extras

- **Copy** puts the Markdown on the clipboard.
- **⌘S** saves, **⌘⇧S** saves all.
- **⌘B** shows or hides the explorer.
- The dividers drag: the explorer from 120 to 480 px, the editor up to 80% of the window.
- Middle-clicking a tab closes it.
- The scratch page's `.md`/`.mdx` switch, and **Start from the scratch page's text** on New page.
- Clicking ⚠ jumps to the first broken link's line.
- Deleting a top-level folder drops its sidebar group.
- Rename also relinks `README.md` and `CONTRIBUTING.md`.

## Terms

These terms belong to the editor, so they are defined here rather than in the [Glossary](../Glossary.md).

- **Draft**: The copy of a page's current text that the preview renders, in the editor's own drafts folder.

- **Scratch page**: `Scratch.mdx`: a draft that's never saved, only turned into a new page.

- **Explorer**: The tree of docs folders and pages on the left, with the marks and the right-click menu.

- **Base**: A page's file text as loaded or last saved; the text a save expects to find on disk.

- **Unsaved page**: A page whose text differs from its base (●).

- **Changed on disk**: A page whose file changed while it was unsaved (▲); its `disk` holds the file's new text.

## Tests

The tests are in `test/tools/docs-editor/` ([Testing](Testing.md)). [harness.ts](../../../../../test/tools/docs-editor/harness.ts) runs the real routes over HTTP on a temporary docs folder, with the browser's API client and an in-memory storage. Each feature's Given/When/Then scenarios are tests of the same name:

- [save.test.ts](../../../../../test/tools/docs-editor/save.test.ts): saving and the change-on-disk check
- [tabs.test.ts](../../../../../test/tools/docs-editor/tabs.test.ts): tabs and unsaved pages
- [explorer.test.ts](../../../../../test/tools/docs-editor/explorer.test.ts): the explorer, new pages and folders, delete
- [rename.test.ts](../../../../../test/tools/docs-editor/rename.test.ts): rename, relink and the sidebar

Unit tests cover the pure parts: [links.test.ts](../../../../../test/tools/docs-editor/links.test.ts), [paths.test.ts](../../../../../test/tools/docs-editor/paths.test.ts), [insert.test.ts](../../../../../test/tools/docs-editor/insert.test.ts).

## Changing it

- **A route**: add it to the table in [routes.mjs](../../../../tools/docs-editor/server/routes.mjs) (the header comment and `routes`), its work as a method on [`docsFs`](../../../../tools/docs-editor/server/docs-fs.mjs#L38-L168), and its call in `app/api.mjs`.
- **A toolbar feature**: add it to [features.mjs](../../../../tools/docs-editor/app/features.mjs).
- **How pages render**: change [docs-pipeline.mjs](../../../docs-pipeline.mjs), never one side alone, so the preview keeps matching the site.
