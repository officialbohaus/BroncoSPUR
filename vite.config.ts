import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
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
})
