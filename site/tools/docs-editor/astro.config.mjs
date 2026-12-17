// The docs editor: a dev-only tool for writing the docs pages, never built or published.
// Run it with `npm run docs:editor`; it serves at http://localhost:4330/editor/. It renders drafts with the
// site's own pipeline (../../src/docs-pipeline.mjs), so the preview is the page as published.
import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import { BASE, SITE, docsIntegrations, docsMarkdown, docsStarlight } from '../../src/docs-pipeline.mjs'
import editorServer, { DRAFTS_DIR } from './server/index.mjs'

export default defineConfig({
    server: { port: 4330 },
    // CodeMirror is bundled up front: found on first load, Vite would reload the page to add it.
    vite: { optimizeDeps: { include: ['codemirror', '@codemirror/state', '@codemirror/view', '@codemirror/language', '@codemirror/lang-markdown', '@codemirror/language-data', '@codemirror/theme-one-dark'] } },
    devToolbar: { enabled: false },
    // Links in a draft point at the published site: the other pages aren't served here.
    markdown: docsMarkdown({ base: SITE + BASE, pagesDir: DRAFTS_DIR }),
    integrations: [
        editorServer(),
        ...docsIntegrations(),
        starlight({ title: 'Docs preview', pagefind: false, ...docsStarlight() }),
    ],
})
