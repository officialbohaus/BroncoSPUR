// PROTOTYPE (#114): the BroncoSPUR docs on Docusaurus.
// @ts-check
const config = {
    title: 'BroncoSPUR docs',
    url: 'http://localhost',
    baseUrl: '/docusaurus/',
    favicon: 'favicon.svg',
    onBrokenLinks: 'throw',
    markdown: { format: 'detect', mermaid: true, hooks: { onBrokenMarkdownLinks: 'warn' } },
    themes: ['@docusaurus/theme-mermaid', ['@easyops-cn/docusaurus-search-local', { hashed: true, docsRouteBasePath: '/', indexBlog: false }]],
    presets: [['classic', {
        docs: { routeBasePath: '/', sidebarPath: './sidebars.js', editUrl: 'https://github.com/officialbohaus/BroncoSPUR/edit/main/docs/BroncoSPUR/' },
        blog: false,
        theme: { customCss: './src/css/custom.css' },
    }]],
    themeConfig: {
        navbar: { title: 'BroncoSPUR docs', logo: { alt: '', src: 'favicon.svg' }, items: [{ href: 'https://github.com/officialbohaus/BroncoSPUR', label: 'GitHub', position: 'right' }] },
        colorMode: { respectPrefersColorScheme: true },
    },
}
module.exports = config
