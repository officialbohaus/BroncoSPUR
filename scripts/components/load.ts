// What the generator needs from running the component files: what each says about itself, and
// its ports with default params. Each file is imported directly (not through the index, which
// may be out of date), in plain Node, which strips the TypeScript itself.
import { statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import type { ParamSpecs } from '../../src/sim/component.ts'
import type { ComponentDef, Port } from '../../src/sim/types.ts'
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

/**
 * Imports a component file and builds it with default params. Throws if its default export isn't made with `component`.
 * @param fresh read the file again if it was edited since it was last imported, which only the dev server needs
 */
export async function loadComponent(file: ComponentFile, fresh = false): Promise<ComponentRuntime> {
    // Node keeps every module it has imported, by address, so an edited file needs a new one.
    // Not always, because Vitest can't import an address with a query.
    const edited = fresh ? `?edited=${statSync(file.abs).mtimeMs}` : ''
    const mod = await import(/* @vite-ignore */ pathToFileURL(file.abs).href + edited)
    const factory = mod.default
    if (typeof factory !== 'function' || typeof factory.summary !== 'string' || typeof factory.params !== 'object')
        throw new Error(`components/${file.path}: the default export must be made with component({ … })`)
    const def: ComponentDef = factory()
    return {
        summary: factory.summary,
        params: factory.params,
        inputs: def.inputs,
        outputs: def.outputs,
        stateful: def.initState !== undefined,
    }
}
