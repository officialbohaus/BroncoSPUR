// Keeps src/sim/components/index.ts up to date while you work (Decisions/Component
// Registration): while the dev server or watch-mode tests run, any component file being
// added, removed, renamed or edited regenerates the index, and so does a change to what the
// component files share (src/sim/shared/ and src/sim/component.ts). Each time, the generator
// runs as a separate Node process. It writes only when the text changes, so it never loops on
// its own output, and edits that don't change a type's name, summary or params write nothing.
// It runs the component files to read them; one that doesn't load, such as a half-typed one,
// leaves the index as it was. The reference sheet isn't touched: run `npm run gen:components`
// for that. Without this plugin, that command is the only way.
import { execFile } from 'node:child_process'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { COMPONENTS_DIR, GEN_SCRIPT, INDEX_FILE, ROOT } from './paths.ts'

const SHARED_DIR = join(ROOT, 'src/sim/shared')
const COMPONENT_FILE = join(ROOT, 'src/sim/component.ts')

/** Whether to watch: always under the dev server, and under Vitest only in watch mode. */
const watching = () => !process.env.VITEST || (!process.argv.includes('run') && !process.env.CI)

/** Whether the index's text can depend on this file. */
const feedsIndex = (file: string) => file === COMPONENT_FILE
    || ((file.startsWith(COMPONENTS_DIR) || file.startsWith(SHARED_DIR)) && file.endsWith('.ts') && file !== INDEX_FILE)

/** Rewrites the index if it changed. Logs a naming problem, or a file that doesn't load, instead of throwing. */
function regenerate(log: (msg: string) => void): Promise<void> {
    return new Promise(done => {
        // A new process each time, because Node keeps every module it has imported and would reuse the old text of a shared file.
        execFile(process.execPath, [GEN_SCRIPT, '--index-only'], (error, stdout, stderr) => {
            if (error) log(`[components] index not regenerated: ${stderr.trim() || error.message}`)
            else if (!stdout.includes('unchanged')) log('[components] regenerated src/sim/components/index.ts')
            done()
        })
    })
}

/** The Vite plugin. */
export function componentsIndex(): Plugin {
    let running: Promise<void> | undefined
    let again = false
    // One at a time, so that an older run can't finish last and write an older index. Any
    // number of saves during a run need only one more, which reads them all.
    const request = (log: (msg: string) => void): Promise<void> => {
        if (running) {
            again = true
            return running
        }
        running = (async () => {
            do {
                again = false
                await regenerate(log)
            } while (again)
            running = undefined
        })()
        return running
    }
    return {
        name: 'broncospur:components-index',
        apply: 'serve',
        async buildStart() {
            // Catches files added while nothing was watching.
            if (watching()) await request(console.log)
        },
        configureServer(server) {
            if (!watching()) return
            const onFile = (file: string) => {
                if (feedsIndex(file)) void request(msg => server.config.logger.info(msg, { timestamp: true }))
            }
            server.watcher.on('add', onFile)
            server.watcher.on('unlink', onFile)
            server.watcher.on('change', onFile)
        },
    }
}
