import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { componentsIndex } from './scripts/components/vitePlugin.ts'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // componentsIndex keeps src/sim/components/index.ts in step with the component files
  // (docs/BroncoSPUR/Code/Adding a Component.md).
  plugins: [react(), componentsIndex()],
  // GitHub Pages serves the build at https://officialbohaus.github.io/BroncoSPUR/, so built
  // asset URLs need that prefix. `npm run dev` stays at / .
  base: command === 'build' ? '/BroncoSPUR/' : '/',
  // libavoid-js finds its .wasm with new URL('libavoid.wasm', import.meta.url), which
  // pre-bundling breaks: serve the package as-is so the URL resolves.
  optimizeDeps: { exclude: ['libavoid-js'] },
  test: {
    coverage: {
      // `npm run coverage`. LCOV (coverage/lcov.info) is what CI uploads to Repowise.
      provider: 'v8',
      reporter: ['text-summary', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
    },
  },
}))
