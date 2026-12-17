// The drafts the preview shows. A draft goes to the same path under the editor's own
// src/content/docs as its page has under the site's, so its relative links and the Glossary's
// cards render as they do on the site.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { slugOf } from '../../../src/slug.mjs'
import { DocsError, pagePath } from './docs-fs.mjs'

export const DRAFTS_DIR = fileURLToPath(new URL('../src/content/docs/', import.meta.url))

// Starlight needs a title; a draft without frontmatter is titled after its file.
const withTitle = (path, text) => /^---\r?\n/.test(text) ? text
    : `---\ntitle: ${posix.basename(path).replace(/\.mdx?$/, '')}\n---\n\n${text}`

export function drafts(dir = DRAFTS_DIR) {
    // The draft written last, so switching pages removes the old one from the preview site.
    let current = null
    return {
        /** Empties the drafts folder but for a first draft, so Starlight doesn't warn of an empty collection. */
        reset() {
            rmSync(dir, { recursive: true, force: true })
            mkdirSync(dir, { recursive: true })
            writeFileSync(join(dir, 'Scratch.mdx'), withTitle('Scratch.mdx', ''))
        },
        /** Writes the draft the preview shows, and gives the preview's address. */
        write(raw, text) {
            const path = pagePath(raw)
            if (!path || typeof text !== 'string') throw new DocsError(400, 'needs a .md or .mdx path and text')
            if (current && current !== path) rmSync(join(dir, current), { force: true })
            const file = join(dir, path)
            const draft = withTitle(path, text)
            mkdirSync(dirname(file), { recursive: true })
            // An unchanged draft isn't rewritten: each write reloads the preview.
            let same = false
            try { same = readFileSync(file, 'utf8') === draft } catch { /* no draft there yet */ }
            if (!same) writeFileSync(file, draft)
            current = path
            return { url: `/${slugOf(path)}/` }
        },
    }
}
