// Keeps src/sim/components/index.ts up to date while you work (Decisions/Component
// Registration): while the dev server or watch-mode tests run, any component file being
// added, removed, renamed or edited regenerates the index. It writes only when the text
// changes, so it never loops on its own output, and edits that don't change a type's
// name, summary or params write nothing. It runs the component files to read them; one that
// doesn't load, such as a half-typed one, leaves the index as it was. The reference sheet isn't touched: run
// `npm run gen:components` for that. Without this plugin, that command is the only way.
import { readFileSync, writeFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { generateIndex } from './generate.ts'
import { COMPONENTS_DIR, INDEX_FILE } from './paths.ts'

/** Whether to watch: always under the dev server, and under Vitest only in watch mode. */
const watching = () => !process.env.VITEST || (!process.argv.includes('run') && !process.env.CI)

/** Rewrites the index if it changed. Logs a naming problem, or a file that doesn't load, instead of throwing. */
async function regenerate(log: (msg: string) => void): Promise<void> {
    try {
        const text = await generateIndex(COMPONENTS_DIR, true)
        let old: string | undefined
        try { old = readFileSync(INDEX_FILE, 'utf8') } catch { /* not there yet */ }
        if (old === text) return
        writeFileSync(INDEX_FILE, text)
        log('[components] regenerated src/sim/components/index.ts')
    } catch (e) {
        log(`[components] index not regenerated: ${e instanceof Error ? e.message : e}`)
    }
}

/** The Vite plugin. */
export function componentsIndex(): Plugin {
    return {
        name: 'broncospur:components-index',
        apply: 'serve',
        async buildStart() {
            // Catches files added while nothing was watching.
            if (watching()) await regenerate(console.log)
        },
        configureServer(server) {
            if (!watching()) return
            // One at a time, so that an older run can't finish last and write an older index.
            let last = Promise.resolve()
            const onFile = (file: string) => {
                if (file.startsWith(COMPONENTS_DIR) && file.endsWith('.ts') && file !== INDEX_FILE)
                    last = last.then(() => regenerate(msg => server.config.logger.info(msg, { timestamp: true })))
            }
            server.watcher.on('add', onFile)
            server.watcher.on('unlink', onFile)
            server.watcher.on('change', onFile)
        },
    }
}
