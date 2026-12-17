import { slug } from 'github-slugger'

// A page's address from its path under src/content/docs, the way Starlight (and its links
// validator) make it: each segment slugged as GitHub slugs headings.
// "Decisions/Live Edit.md" → decisions/live-edit.
export const slugOf = (path) => path.replace(/\.mdx?$/, '').split('/').map((s) => slug(s)).join('/')

// The old single-page site's address for a page (#decisions-live-edit), for redirects.
export const oldSlugOf = (path) => path.toLowerCase().replace(/\.mdx?$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
