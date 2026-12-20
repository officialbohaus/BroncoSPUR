// The BroncoSPUR docs site (#114). The pages are Markdown files in src/content/docs.
// How a page renders lives in src/docs-pipeline.mjs, which the code-block editor shares.
import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import starlightLinksValidator from 'starlight-links-validator'
import { linksValidatorExclude } from 'starlight-codeblocks'
import { readFileSync } from 'node:fs'
import { BASE, REPO_URL, SITE, docsIntegrations, docsMarkdown, docsStarlight } from './src/docs-pipeline.mjs'

// Starlight matches directory against the page's file path, case and all, so it's the folder's name.
const group = (label, directory, collapsed = false) => ({ label, collapsed, items: [{ autogenerate: { directory } }] })
const docsStarlightOptions = docsStarlight()
// The top-level folders' sidebar groups, in order; the docs editor adds and renames them.
const groups = JSON.parse(readFileSync(new URL('./src/sidebar.json', import.meta.url), 'utf8'))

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
            customCss: docsStarlightOptions.customCss,
            head: docsStarlightOptions.head,
            sidebar: [
                { label: 'Project', items: ['start-here', 'vision', 'api-contract', 'glossary'] },
                ...groups.map((g) => group(g.label, g.directory, g.collapsed)),
            ],
            // The validator comes after codeblocks() and must skip the links it adds.
            plugins: [...docsStarlightOptions.plugins, starlightLinksValidator({ errorOnInvalidHashes: true, exclude: linksValidatorExclude })],
        }),
    ],
})
