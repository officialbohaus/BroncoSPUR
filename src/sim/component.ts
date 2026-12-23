// How a component file says what it is, as data the app can read: a summary, its params with
// their defaults and limits, and how to build it. See site/src/content/docs/Code/Adding a Component.md.
import type { ComponentDef } from './types.ts'

/** A param's default: a value, or worked out from the params before it, with the text to show for it. */
type Default<T> =
    | { default: T; defaultText?: string }
    | { default: (params: Record<string, any>) => T; defaultText: string }

/** The whole numbers allowed: any, unless there are limits. `step` allows only its multiples. */
export type Limits = { min?: number; max?: number; step?: number }

/** What the param does, in a sentence. */
type About = { about: string }

export type NumberParam = { kind: 'number' } & About & Limits & Default<number>
/** Whole numbers by name or number, e.g. `{ 8: 5 }`. `keys` limits number keys, which must be in plain decimal. */
export type MapParam<T = any> = { kind: 'map'; keys?: Limits; values?: Limits } & About & Default<T>
/** A table of rows, which aren't checked. */
export type TableParam<T = any> = { kind: 'table' } & About & Default<T>
export type ParamSpec = NumberParam | MapParam | TableParam
export type ParamSpecs = Record<string, ParamSpec>

/** A whole number. */
export const number = (about: string, options: Limits & Default<number>): NumberParam => ({ kind: 'number', about, ...options })

/** A width in bits, from 1 to 32. It's 32 if left out, unless `options` says otherwise. */
export const width = (about: string, options: Default<number> = { default: 32 }): NumberParam =>
    ({ kind: 'number', about, min: 1, max: 32, ...options })

/** Whole numbers by name or number. */
export const map = <T extends Record<any, number>>(about: string, options: { keys?: Limits; values?: Limits } & Default<T>): MapParam<T> =>
    ({ kind: 'map', about, ...options })

/** A table of rows. */
export const table = <T extends object>(about: string, options: Default<T>): TableParam<T> => ({ kind: 'table', about, ...options })

type ValueOf<P> = P extends { kind: 'number' } ? number : P extends { default: infer D } ? Exclude<D, (...args: any) => any> : never
/** Every param's value, defaults filled in: what `build` is given. */
type Values<P> = { [K in keyof P]: ValueOf<P[K]> }

/** A component type: called with params, it checks them, fills in the defaults and builds the definition. */
export type ComponentFactory<P extends ParamSpecs = any> = ((params?: Partial<Values<P>>) => ComponentDef) & {
    readonly summary: string
    readonly params: P
}

/**
 * Makes a component type. Its params are checked against their limits before `build` runs, so
 * `build` only checks rules between two params, such as a Slice's `lo <= hi`.
 */
export function component<const P extends ParamSpecs>(type: {
    /** What it is and does, in a sentence or two. */
    summary: string
    params: P
    build: (params: Values<P>) => ComponentDef
}): ComponentFactory<P> {
    const factory = (given: Record<string, unknown> = {}) => {
        const values: Record<string, any> = {}
        const problems: string[] = []
        for (const [name, spec] of Object.entries<ParamSpec>(type.params)) {
            // Only a given value is checked: a default worked out from a wrong value isn't a second mistake.
            if (given[name] === undefined) values[name] = typeof spec.default === 'function' ? spec.default(values) : spec.default
            else {
                values[name] = given[name]
                const problem = paramProblem(name, spec, given[name])
                if (problem) problems.push(problem)
            }
        }
        if (problems.length > 0) throw new Error(problems.join(' '))
        return type.build(values as Values<P>)
    }
    return Object.assign(factory, { summary: type.summary, params: type.params })
}

/** The whole numbers `limits` allows, in words: "a whole number from 1 to 32". */
export function limitsText({ min, max, step = 1 }: Limits = {}): string {
    const range = min !== undefined && max !== undefined ? ` from ${min} to ${max}`
        : min !== undefined ? `, ${min} or more` : max !== undefined ? `, ${max} or less` : ''
    return `a whole number${range}${step === 1 ? '' : `, in steps of ${step}`}`
}

/** What a param allows, as a sentence, for the reference and hover text. */
export function allowedText(spec: ParamSpec): string {
    if (spec.kind === 'table') return 'A table; its rows aren\'t checked.'
    if (spec.kind === 'number') return `${capitalized(limitsText(spec))}.`
    const keys = spec.keys ? ` Each entry is for ${limitsText(spec.keys)}.` : ''
    return `An object. Each value is ${limitsText(spec.values)}.${keys}`
}

const capitalized = (text: string) => text[0].toUpperCase() + text.slice(1)

const allows = ({ min = -Infinity, max = Infinity, step = 1 }: Limits = {}, value: unknown) =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max && value % step === 0

/** Why `value` isn't allowed for a param, as a sentence, or null if it is. */
export function paramProblem(name: string, spec: ParamSpec, value: unknown): string | null {
    if (spec.kind === 'number') return allows(spec, value) ? null : `"${name}" must be ${limitsText(spec)}, not ${show(value)}.`
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return `"${name}" must be an object, not ${show(value)}.`
    if (spec.kind === 'table') return null
    for (const [key, v] of Object.entries(value)) {
        if (spec.keys) {
            // An empty or blank key would count as 0.
            if (key.trim() === '' || !allows(spec.keys, Number(key))) return `"${name}" has an entry for ${show(key)}, but each must be for ${limitsText(spec.keys)}.`
            // A component looks an entry up by its number, as init[8] does, and that finds only the key "8".
            if (String(Number(key)) !== key) return `"${name}" has an entry for ${show(key)}; write it as "${Number(key)}".`
        }
        if (!allows(spec.values, v)) return `"${name}" gives ${show(key)} the value ${show(v)}, which must be ${limitsText(spec.values)}.`
    }
    return null
}

/** A value in a message. JSON.stringify gives null for NaN and Infinity, so numbers print as themselves. */
const show = (value: unknown) => typeof value === 'number' ? String(value) : JSON.stringify(value)

/** A param's default as text: `32`, `width - 1`, `{}`. */
export const defaultText = (spec: ParamSpec): string => spec.defaultText ?? JSON.stringify(spec.default)
