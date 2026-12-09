import { components } from "./components/index.ts";
import type { ComponentDef, Port } from "./types.ts";

/**
 * Every component type, by name: the factory that builds its definition from its
 * params. It's the generated index of src/sim/components/ (one file per type, see
 * docs/BroncoSPUR/Code/Adding a Component.md), so a new type is registered by adding
 * its file, not by editing this.
 */
export const library: Record<string, (params?: any) => ComponentDef> = components

/**
 * The ports of a component type, read from its library definition, so ports are
 * only ever defined in one place. Params matter: e.g. `describe("Constant", { width: 3 })`
 * reports a 3-bit output.
 * @throws if `type` isn't in the library
 */
export function describe(type: string, params?: Record<string, any>): { inputs: Port[]; outputs: Port[] } {
    const factory = library[type]
    if (!factory) throw new Error(`Unknown component type: ${type}`)
    const def = factory(params)
    return {
        inputs: def.inputs.map(p => ({ ...p })),
        outputs: def.outputs.map(p => ({ ...p })),
    }
}

/** Every valid component `type`. */
export const libraryTypes = (): string[] => Object.keys(library)
