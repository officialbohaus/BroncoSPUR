// What the generator needs from running the component files: what each says about itself, and
// its ports with default params. Each file is imported directly (not through the index, which
// may be out of date), in plain Node, which strips the TypeScript itself.
import { relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ParamSpecs } from '../../src/sim/component.ts'
import type { ComponentDef, Port } from '../../src/sim/types.ts'
import { ROOT } from './paths.ts'
import type { ComponentFile } from './scan.ts'

/** What a component file says about itself, and its definition with default params, as far as the generated files need it. */
export type ComponentRuntime = {
    summary: string
    params: ParamSpecs
    inputs: Port[]
    outputs: Port[]
    /** It keeps state between cycles (has `initState`). */
    stateful: boolean
}

/** Imports a component file and builds it with default params. Throws, naming the file, if it doesn't load, isn't made with `component` or doesn't build. */
export async function loadComponent(file: ComponentFile): Promise<ComponentRuntime> {
    try {
        const factory = (await import(/* @vite-ignore */ pathToFileURL(file.abs).href)).default
        if (typeof factory !== 'function' || typeof factory.summary !== 'string' || typeof factory.params !== 'object')
            throw new Error('the default export must be made with component({ … })')
        const def: ComponentDef = factory()
        return {
            summary: factory.summary,
            params: factory.params,
            inputs: def.inputs,
            outputs: def.outputs,
            stateful: def.initState !== undefined,
        }
    } catch (e) {
        throw new Error(`components/${file.path} doesn't load: ${e instanceof Error ? e.message + syntaxErrorAt(e) : e}`, { cause: e })
    }
}

/** Where a syntax error is, as ` (src/sim/shared/gates.ts:40)`, or nothing if Node doesn't say. */
function syntaxErrorAt(e: Error): string {
    // Node gives the place only on the stack's first line. It can be in a file the component imports, so it's worth showing.
    const at = e instanceof SyntaxError && /^(?:file:\/\/)?(\/.*:\d+)$/.exec(e.stack?.split('\n')[0] ?? '')
    return at ? ` (${relative(ROOT, at[1])})` : ''
}
