import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // libavoid-js finds its .wasm with new URL('libavoid.wasm', import.meta.url), which
  // pre-bundling breaks: serve the package as-is so the URL resolves.
  optimizeDeps: { exclude: ['libavoid-js'] },
})
