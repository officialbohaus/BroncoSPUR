// Values vite.config.ts adds to import.meta.env with `define`.
interface ImportMetaEnv {
    // The published docs site's URL, which the header's docs link opens under `npm run dev`.
    readonly PUBLISHED_DOCS_URL: string
}
