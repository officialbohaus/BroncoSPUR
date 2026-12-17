# Docs generator prototype (#114) — throwaway

The real docs (`docs/BroncoSPUR`) built with two generators, to decide #114. Nothing here ships.

```sh
cd prototypes/docs-site
(cd starlight && npm install && npm run build)
(cd docusaurus && npm install && npm run build)
cp extra/switch.html dist/index.html
python3 -m http.server 4321 --directory dist
```

Open `http://localhost:4321/?gen=starlight` or `?gen=docusaurus`, with `&page=<slug>` to land on a page (the switch keeps the page). The **Live ALU (prototype)** page runs the app's own ALU.

- `prep.mjs`: copies the docs into each generator: wikilinks → links, `src/` links → GitHub, H1 → frontmatter, the current sidebar order.
- `shared/AluDemo.tsx`: the live component both variants embed.
