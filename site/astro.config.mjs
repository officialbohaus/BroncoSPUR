// The BroncoSPUR docs site (#114). The pages are Markdown files in src/content/docs.
import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import mermaid from 'astro-mermaid'
import starlightLinksValidator from 'starlight-links-validator'
import { satteri } from '@astrojs/markdown-satteri'
import docsLinks from './src/docs-links.mjs'

const BASE = '/BroncoSPUR/docs'
const group = (label, directory, collapsed = false) => ({ label, collapsed, items: [{ autogenerate: { directory } }] })

export default defineConfig({
    site: 'https://officialbohaus.github.io',
    base: BASE,
    outDir: '../dist/docs',
    markdown: { processor: satteri({ mdastPlugins: [docsLinks({ docsDir: './src/content/docs', base: BASE })] }) },
    integrations: [
        mermaid({ autoTheme: true }),
        starlight({
            title: 'BroncoSPUR docs',
            favicon: '/favicon.svg',
            logo: { src: '../public/favicon.svg' },
            social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/officialbohaus/BroncoSPUR' }],
            sidebar: [
                { label: 'Project', items: ['vision', 'api-contract', 'glossary'] },
                group('Decisions', 'decisions'), group('Concepts', 'concepts'), group('Code', 'code'),
                group('UML', 'uml'), group('History', 'history'), group('Reviews', 'reviews', true),
            ],
            plugins: [starlightLinksValidator({ errorOnInvalidHashes: true })],
        }),
    ],
})
