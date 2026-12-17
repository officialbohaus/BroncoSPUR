// PROTOTYPE (#114): the BroncoSPUR docs on Starlight.
import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'
import react from '@astrojs/react'
import mermaid from 'astro-mermaid'

const group = (label, directory) => ({ label, collapsed: label === 'Reviews', items: [{ autogenerate: { directory } }] })

export default defineConfig({
    base: '/starlight',
    // The docs start at Vision, as the current site does.
    redirects: { '/': '/starlight/vision/' },
    outDir: '../dist/starlight',
    integrations: [
        mermaid({ autoTheme: true }),
        starlight({
            title: 'BroncoSPUR docs',
            logo: { src: '../../../public/favicon.svg' },
            social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/officialbohaus/BroncoSPUR' }],
            editLink: { baseUrl: 'https://github.com/officialbohaus/BroncoSPUR/edit/main/docs/BroncoSPUR/' },
            sidebar: [
                { label: 'Project', items: ['vision', 'api-contract', 'glossary', 'live-alu'] },
                group('Decisions', 'decisions'), group('Concepts', 'concepts'), group('Code', 'code'),
                group('UML', 'uml'), group('History', 'history'), group('Reviews', 'reviews'),
            ],
        }),
        react(),
    ],
})
