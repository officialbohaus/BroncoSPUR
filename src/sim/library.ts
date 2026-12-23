import { components } from "./components/index.ts";
import type { ComponentFactory, ParamSpecs } from "./component.ts";
import type { Port } from "./types.ts";

/**
 * Every component type, by name: the factory that builds its definition from its
 * params. It's the generated index of src/sim/components/ (one file per type, see
 * site/src/content/docs/Code/Adding a Component.md), so a new type is registered by adding
 * its file, not by editing this.
 */
export const library: Record<string, ComponentFactory> = components

/**
 * The ports of a component type, read from its library definition, so ports are
 * only ever defined in one place. Params matter: e.g. `describe("Constant", { width: 3 })`
 * reports a 3-bit output.
 * @throws if `type` isn't in the library
 */
export function describe(type: string, params?: Record<string, any>): { inputs: Port[]; outputs: Port[] } {
    const def = factoryOf(type)(params)
    return {
        inputs: def.inputs.map(p => ({ ...p })),
        outputs: def.outputs.map(p => ({ ...p })),
    }
}

/**
 * What a component type is: its summary, and each param's meaning, kind, default and limits.
 * @throws if `type` isn't in the library
 */
export function describeType(type: string): { summary: string; params: ParamSpecs } {
    const { summary, params } = factoryOf(type)
    return { summary, params }
}

function factoryOf(type: string): ComponentFactory {
    if (!Object.hasOwn(library, type)) throw new Error(`Unknown component type: ${type}`)
    return library[type]
}
