// Which params a component type takes, read from its factory at runtime. Types are
// erased, so the factory is called once with a proxy that records every property its
// signature destructures: `({ width = 32, hi = width - 1, lo = 0 })` reads width, hi
// and lo. That's why a factory must destructure all its params in its signature
// (Decisions/Component Registration); a guard test checks the names against the
// file's @param tags.
import type { ComponentDef } from './types.ts'

const cache = new WeakMap<object, readonly string[]>()

/** The params a factory declares, in the order its signature reads them. */
export function declaredParams(factory: (params?: any) => ComponentDef): readonly string[] {
    let names = cache.get(factory)
    if (!names) {
        const seen: string[] = []
        const probe = new Proxy({}, {
            get(_target, key) {
                if (typeof key === 'string' && !seen.includes(key)) seen.push(key)
                return undefined
            },
        })
        factory(probe)
        names = seen
        cache.set(factory, names)
    }
    return names
}

/**
 * The keys of `params` that the type doesn't declare, so a misspelled param is reported
 * instead of being ignored in favour of its default.
 */
export function unknownParams(factory: (params?: any) => ComponentDef, params: Record<string, unknown> | undefined): string[] {
    const declared = declaredParams(factory)
    return Object.keys(params ?? {}).filter(key => !declared.includes(key))
}
