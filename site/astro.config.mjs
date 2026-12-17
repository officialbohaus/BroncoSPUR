// The BroncoSPUR docs site (#114). The pages are Markdown files in src/content/docs.
import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import mermaid from 'astro-mermaid'
import starlightLinksValidator from 'starlight-links-validator'
import codeblocks, { linksValidatorExclude } from 'starlight-codeblocks'
import { satteri } from '@astrojs/markdown-satteri'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import docsLinks from './src/docs-links.mjs'
import { glossaryCards } from './src/glossary.mjs'

const BASE = '/BroncoSPUR/docs'
const DOCS = './src/content/docs'
const REPO_DIR = fileURLToPath(new URL('..', import.meta.url))
// The repository on GitHub, from package.json's repository field (the component reference reads it too).
const REPO_URL = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).repository.url
// Starlight matches directory against the page's file path, case and all, so it's the folder's name.
const group = (label, directory, collapsed = false) => ({ label, collapsed, items: [{ autogenerate: { directory } }] })

export default defineConfig({
    site: 'https://officialbohaus.github.io',
    base: BASE,
    outDir: '../dist/docs',
    // Sätteri is Astro 7's default processor; the old remark pipeline would need an extra package.
    markdown: { processor: satteri({ mdastPlugins: [docsLinks({ docsDir: DOCS, base: BASE, repoDir: REPO_DIR, repoUrl: REPO_URL }), glossaryCards({ docsDir: DOCS })] }) },
    integrations: [
        mermaid({ autoTheme: true }),
        starlight({
            title: 'BroncoSPUR docs',
            // Both use the copy that copy-assets puts in site/public/: the dev server won't serve the app's public/, outside site/.
            favicon: '/favicon.svg',
            logo: { src: './public/favicon.svg' },
            social: [{ icon: 'github', label: 'GitHub', href: REPO_URL }],
            customCss: ['./src/styles/glossary.css'],
            // A module script runs once the page is parsed, so it finds every link to a term.
            head: [{ tag: 'script', attrs: { type: 'module' }, content: readFileSync(new URL('./src/glossary-hover.js', import.meta.url), 'utf8') }],
            sidebar: [
                { label: 'Project', items: ['vision', 'api-contract', 'glossary'] },
                group('Decisions', 'Decisions'), group('Concepts', 'Concepts'), group('Code', 'Code'),
                group('UML', 'UML'), group('History', 'History'), group('Reviews', 'Reviews', true),
            ],
            // codeblocks() first: it sets Starlight's expressiveCode option, and the validator must skip the links it adds.
            plugins: [codeblocks(), starlightLinksValidator({ errorOnInvalidHashes: true, exclude: linksValidatorExclude })],
        }),
    ],
})
