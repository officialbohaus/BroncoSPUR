// The BroncoSPUR docs site (#114). The pages are Markdown files in src/content/docs.
// How a page renders lives in src/docs-pipeline.mjs, which the code-block editor shares.
import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import starlightLinksValidator from 'starlight-links-validator'
import { linksValidatorExclude } from 'starlight-codeblocks'
import { BASE, REPO_URL, SITE, docsIntegrations, docsMarkdown, docsStarlight } from './src/docs-pipeline.mjs'

// Starlight matches directory against the page's file path, case and all, so it's the folder's name.
const group = (label, directory, collapsed = false) => ({ label, collapsed, items: [{ autogenerate: { directory } }] })
const look = docsStarlight()

export default defineConfig({
    site: SITE,
    base: BASE,
    outDir: '../dist/docs',
    markdown: docsMarkdown(),
    integrations: [
        ...docsIntegrations(),
        starlight({
            title: 'BroncoSPUR docs',
            // Both use the copy that copy-assets puts in site/public/: the dev server won't serve the app's public/, outside site/.
            favicon: '/favicon.svg',
            logo: { src: './public/favicon.svg' },
            social: [{ icon: 'github', label: 'GitHub', href: REPO_URL }],
            customCss: look.customCss,
            head: look.head,
            sidebar: [
                { label: 'Project', items: ['vision', 'api-contract', 'glossary'] },
                group('Decisions', 'Decisions'), group('Concepts', 'Concepts'), group('Code', 'Code'),
                group('UML', 'UML'), group('History', 'History'), group('Reviews', 'Reviews', true),
            ],
            // The validator comes after codeblocks() and must skip the links it adds.
            plugins: [...look.plugins, starlightLinksValidator({ errorOnInvalidHashes: true, exclude: linksValidatorExclude })],
        }),
    ],
})
