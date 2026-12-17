// How a docs page renders: the Markdown processor, the code-block features and the glossary's
// styles and hover script. The site's astro.config.mjs and the docs editor
// (tools/docs-editor) both build from this, so the editor's preview matches the site.
import mermaid from 'astro-mermaid'
import codeblocks from 'starlight-codeblocks'
import { satteri } from '@astrojs/markdown-satteri'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import docsLinks from './docs-links.mjs'
import { glossaryCards } from './glossary.mjs'

/** The site's address and path on GitHub Pages. */
export const SITE = 'https://officialbohaus.github.io'
export const BASE = '/BroncoSPUR/docs'
/** The docs pages, as an absolute path, so a config in another folder can use it. */
export const DOCS_DIR = fileURLToPath(new URL('./content/docs', import.meta.url))
const REPO_DIR = fileURLToPath(new URL('../..', import.meta.url))
// The repository on GitHub, from package.json's repository field (the component reference reads it too).
export const REPO_URL = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).repository.url

/**
 * Astro's markdown option. base is where links to other pages point; pagesDir is where the
 * pages are, when not in DOCS_DIR (see docs-links.mjs).
 */
export const docsMarkdown = ({ base = BASE, pagesDir = DOCS_DIR } = {}) => ({
    // Sätteri is Astro 7's default processor; the old remark pipeline would need an extra package.
    processor: satteri({
        mdastPlugins: [
            docsLinks({ docsDir: DOCS_DIR, pagesDir, base, repoDir: REPO_DIR, repoUrl: REPO_URL }),
            glossaryCards({ docsDir: pagesDir }),
        ],
    }),
})

/** Integrations to list before Starlight. */
export const docsIntegrations = () => [mermaid({ autoTheme: true })]

/**
 * Starlight options for how a page looks. plugins starts with codeblocks(): it sets Starlight's
 * expressiveCode option, so a plugin added after it (the links validator) sees the links it adds.
 */
export const docsStarlight = () => ({
    customCss: [fileURLToPath(new URL('./styles/glossary.css', import.meta.url))],
    // A module script runs once the page is parsed, so it finds every link to a term.
    head: [{ tag: 'script', attrs: { type: 'module' }, content: readFileSync(new URL('./glossary-hover.js', import.meta.url), 'utf8') }],
    plugins: [codeblocks()],
})
