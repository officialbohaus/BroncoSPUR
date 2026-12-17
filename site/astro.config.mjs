// The BroncoSPUR docs site (#114). The pages are Markdown files in src/content/docs.
import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import mermaid from 'astro-mermaid'
import starlightLinksValidator from 'starlight-links-validator'
import { satteri } from '@astrojs/markdown-satteri'
import { fileURLToPath } from 'node:url'
import docsLinks from './src/docs-links.mjs'

const BASE = '/BroncoSPUR/docs'
const REPO_DIR = fileURLToPath(new URL('..', import.meta.url))
const REPO_URL = 'https://github.com/officialbohaus/BroncoSPUR'
// Starlight matches directory against the page's file path, case and all, so it's the folder's name.
const group = (label, directory, collapsed = false) => ({ label, collapsed, items: [{ autogenerate: { directory } }] })

export default defineConfig({
    site: 'https://officialbohaus.github.io',
    base: BASE,
    outDir: '../dist/docs',
    // Sätteri is Astro 7's default processor; the old remark pipeline would need an extra package.
    markdown: { processor: satteri({ mdastPlugins: [docsLinks({ docsDir: './src/content/docs', base: BASE, repoDir: REPO_DIR, repoUrl: REPO_URL })] }) },
    integrations: [
        mermaid({ autoTheme: true }),
        starlight({
            title: 'BroncoSPUR docs',
            // The favicon is served from site/public/, where copy-assets puts it; the logo is imported from the app's public/ at build.
            favicon: '/favicon.svg',
            logo: { src: '../public/favicon.svg' },
            social: [{ icon: 'github', label: 'GitHub', href: REPO_URL }],
            sidebar: [
                { label: 'Project', items: ['vision', 'api-contract', 'glossary'] },
                group('Decisions', 'Decisions'), group('Concepts', 'Concepts'), group('Code', 'Code'),
                group('UML', 'UML'), group('History', 'History'), group('Reviews', 'Reviews', true),
            ],
            plugins: [starlightLinksValidator({ errorOnInvalidHashes: true })],
        }),
    ],
})
