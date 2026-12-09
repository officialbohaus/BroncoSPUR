// What the generator needs from running the component files: their ports with
// default params, whether they hold state, and the params they declare. Each file is
// imported directly (not through the index, which may be out of date), in plain Node,
// which strips the TypeScript itself.
import { pathToFileURL } from 'node:url'
import { declaredParams } from '../../src/sim/params.ts'
import type { ComponentDef, Port } from '../../src/sim/types.ts'
import type { ComponentFile } from './scan.ts'

/** A component's definition with default params, as far as the reference needs it. */
export type ComponentRuntime = {
    factory: (params?: any) => ComponentDef
    inputs: Port[]
    outputs: Port[]
    /** It keeps state between cycles (has `initState`). */
    stateful: boolean
    /** The params its signature destructures. */
    params: readonly string[]
}

/** Imports a component file and builds it with default params. Throws if its default export isn't a factory. */
export async function loadComponent(file: ComponentFile): Promise<ComponentRuntime> {
    const mod = await import(pathToFileURL(file.abs).href)
    const factory = mod.default
    if (typeof factory !== 'function')
        throw new Error(`components/${file.path}: the default export must be the component's factory function`)
    const def: ComponentDef = factory()
    return {
        factory,
        inputs: def.inputs,
        outputs: def.outputs,
        stateful: def.initState !== undefined,
        params: declaredParams(factory),
    }
}
