import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'
import { componentsIndex } from './scripts/components/vitePlugin.ts'

// Where GitHub Pages publishes the app; the build's base path and the dev docs link both come from it.
const PAGES_URL = 'https://officialbohaus.github.io/BroncoSPUR/'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
    // componentsIndex keeps src/sim/components/index.ts in step with the component files
    // (site/src/content/docs/Code/Adding a Component.md).
    plugins: [react(), componentsIndex()],
    // GitHub Pages serves the build at PAGES_URL, so built asset URLs need its path as a prefix.
    // `npm run dev` stays at / .
    base: command === 'build' ? new URL(PAGES_URL).pathname : '/',
    // The published docs, for the header's docs link under `npm run dev`, which has no docs of its own
    // (typed in src/vite-env.d.ts).
    define: { 'import.meta.env.PUBLISHED_DOCS_URL': JSON.stringify(`${PAGES_URL}docs/`) },
    // libavoid-js finds its .wasm with new URL('libavoid.wasm', import.meta.url), which
    // pre-bundling breaks: serve the package as-is so the URL resolves.
    optimizeDeps: { exclude: ['libavoid-js'] },
    test: {
        // .claude holds agent worktrees, whole project copies whose tests would otherwise run too.
        exclude: [...configDefaults.exclude, '.claude/**'],
        coverage: {
            // `npm run coverage`. LCOV (coverage/lcov.info) is what CI uploads to Repowise.
            provider: 'v8',
            reporter: ['text-summary', 'lcov'],
            include: ['src/**/*.{ts,tsx}'],
        },
    },
}))
