// Defines the "OpenCircuit" type, which holds various data used
// across the UI and Simulator sides. Can serve as a point of reference
// between what circuit is chosen in the UI, and what is loaded into the simulator.
// The open circuit, and the autosave Store that brings it back after a reload
// (Decisions/Sharing.md). What's open is either a template from the header's picker or a
// circuit imported from a file; either way its layout follows the nodes as they're dragged.
//
// The Store keeps a layout for every template you've arranged, so each keeps its own
// when you switch away and back. A template is kept by name with only its positions and
// wire bend points: the
// template's current components and wires always come from code, so a template changed in
// code is never masked by an old copy. The imported circuit is kept whole, in the same
// JSON as an exported file.
import type { CircuitFile, WirePoint } from '#src/sim/types.ts'
import { programs as bundledPrograms, type Program } from '#src/templates/programs.ts'
import type { Template } from '#src/templates/index.ts'
import { circuitJson, isObject, parseCircuit } from '#src/sim/tools/circuitFile.ts'
import { withBends, withPositions, type Bends } from './circuitFile.ts'

/** The circuit the workbench shows, with the programs offered for it. */
export type OpenCircuit = {
    name: string
    /** The current circuit loaded into the simulator, and represented in the UI*/
    circuit: CircuitFile // The current circuit loaded
    /** The programs available to load into `Instruction Memory` components*/
    programs: Program[] // Program loaded into any instruction memory
    /** Its index in `templates`, or null for a circuit imported from a file. */
    template: number | null
}

/** A Store's saved template layouts: node positions and wire bend points. */
export type Saved = Pick<Store, 'layouts' | 'bends'>

/**
 * Opens template `i` of `templates`: as it is in code, moved to its saved layout in
 * `saved` if it has one. Saved bend points replace the template's own; a layout saved
 * before bend points were kept leaves the template's own in place.
 */
export function openTemplate(templates: Template[], i: number, saved: Saved = EMPTY_STORE): OpenCircuit {
    const { name, circuit, programs } = templates[i]
    const positions = saved.layouts[name], bends = saved.bends[name]
    let opened = positions ? withPositions(circuit, positions) : circuit
    if (bends) opened = withBends(opened, bends)
    return { name, circuit: opened, programs, template: i }
}

/**
 * Opens an imported circuit. It's offered the bundled programs when it has exactly one
 * InstrMem (what `Simulator.load` needs), and none otherwise.
 */
export function openImported(name: string, circuit: CircuitFile): OpenCircuit {
    const memories = circuit.components.filter(c => c.type === 'InstrMem').length
    return { name, circuit, programs: memories === 1 ? bundledPrograms : [], template: null }
}

/** Node positions keyed by component id. */
export type Positions = Record<string, { x: number; y: number }>

/** Everything the autosave keeps, in one localStorage entry. */
export type Store = {
    /** The open circuit: a template's name, or null for the imported circuit. */
    open: string | null
    /** Dragged positions per template, keyed by template name. */
    layouts: Record<string, Positions>
    /** Wire bend points per template, keyed by template name; saved along with `layouts`. */
    bends: Record<string, Bends>
    /** The imported circuit, as an exported file's text, or null if there's none. */
    imported: { name: string; file: string } | null
}

/** A Store with nothing saved: opens the default template, as it is in code. */
export const EMPTY_STORE: Store = { open: null, layouts: {}, bends: {}, imported: null }

/**
 * The circuit `store` says is open. Falls back to template `fallback` as it is in code when
 * the Store names a template that no longer exists, or the imported circuit is missing or
 * no longer parses (say, a component type was renamed). Never throws.
 */
export function openFrom(store: Store, templates: Template[], fallback: number): OpenCircuit {
    if (store.open === null) {
        if (store.imported) {
            try {
                return openImported(store.imported.name, parseCircuit(store.imported.file))
            } catch {
                // fall through to the fallback
            }
        }
    } else {
        const i = templates.findIndex(t => t.name === store.open)
        if (i >= 0) return openTemplate(templates, i, store)
    }
    return openTemplate(templates, fallback, store)
}

/**
 * `store` with `open` as the open circuit, and its current layout written back: a
 * template's positions into `layouts` and its bend points into `bends`, or the imported circuit, whole, into `imported`.
 * For a drag or a bend point edit; opening uses `markOpen`, which saves no template layout.
 */
export function remember(store: Store, open: OpenCircuit, templates: Template[]): Store {
    if (open.template === null) {
        return { ...store, open: null, imported: { name: open.name, file: circuitJson(open.circuit) } }
    }
    const name = templates[open.template].name
    return {
        ...store, open: name,
        layouts: { ...store.layouts, [name]: positions(open.circuit) },
        bends: { ...store.bends, [name]: open.circuit.layout.wires ?? {} },
    }
}

/**
 * `store` with `open` recorded as the open circuit, for opening one: a template's
 * layout isn't saved until it's dragged, so its code layout keeps showing until then. An
 * imported circuit is saved whole, since it exists nowhere else.
 */
export function markOpen(store: Store, open: OpenCircuit, templates: Template[]): Store {
    if (open.template === null) return remember(store, open, templates)
    return { ...store, open: templates[open.template].name }
}

/** `store` without template `name`'s saved layout, for Reset layout: it follows its code layout again. */
export function forget(store: Store, name: string): Store {
    const layouts = { ...store.layouts }, bends = { ...store.bends }
    delete layouts[name]
    delete bends[name]
    return { ...store, layouts, bends }
}

/** The Store as localStorage text. */
export function encodeStore(store: Store): string {
    return JSON.stringify(store)
}

/**
 * The Store in a localStorage text. Never throws: broken text gives an empty Store, and
 * broken parts are dropped, along with layouts for templates that no longer exist.
 */
export function decodeStore(text: string | null, templates: Template[]): Store {
    if (!text) return EMPTY_STORE
    let data: unknown
    try {
        data = JSON.parse(text)
    } catch {
        return EMPTY_STORE
    }
    if (!isObject(data)) return EMPTY_STORE
    const names = new Set(templates.map(t => t.name))
    const layouts = isObject(data.layouts)
        ? Object.fromEntries(Object.entries(data.layouts)
            .filter(([name, nodes]) => names.has(name) && isObject(nodes))
            .map(([name, nodes]) => [name, validPositions(nodes as object)]))
        : {}
    const bends = isObject(data.bends)
        ? Object.fromEntries(Object.entries(data.bends)
            .filter(([name, wires]) => names.has(name) && isObject(wires))
            .map(([name, wires]) => [name, validBends(wires as object)]))
        : {}
    const imported = isObject(data.imported) && typeof data.imported.name === 'string' && typeof data.imported.file === 'string'
        ? { name: data.imported.name, file: data.imported.file }
        : null
    return { open: typeof data.open === 'string' ? data.open : null, layouts, bends, imported }
}

const KEY = 'broncospur-circuit'

/** The saved Store, or an empty one if there's none (or storage is blocked). */
export function loadStore(templates: Template[]): Store {
    try {
        return decodeStore(localStorage.getItem(KEY), templates)
    } catch {
        return EMPTY_STORE
    }
}

/** Saves `store` for the next visit. Quietly does nothing when storage is blocked or full. */
export function saveStore(store: Store) {
    try {
        localStorage.setItem(KEY, encodeStore(store))
    } catch {
        // not saved; the circuit still works
    }
}

const positions = (circuit: CircuitFile): Positions =>
    Object.fromEntries(Object.entries(circuit.layout.nodes).map(([id, p]) => [id, { x: p.x, y: p.y }]))

function validPositions(nodes: object): Positions {
    const ok = (p: unknown): p is { x: number; y: number } => isObject(p)
        && Number.isFinite(p.x) && Number.isFinite(p.y)
    return Object.fromEntries(Object.entries(nodes)
        .filter(([, p]) => ok(p))
        .map(([id, p]) => [id, { x: p.x, y: p.y }]))
}

function validBends(wires: object): Bends {
    const ok = (p: unknown): p is WirePoint => isObject(p)
        && Number.isFinite(p.x) && Number.isFinite(p.y)
    return Object.fromEntries(Object.entries(wires)
        .filter(([, points]) => Array.isArray(points) && points.every(ok))
        .map(([to, points]) => [to, (points as WirePoint[]).map(p => ({ x: p.x, y: p.y }))]))
}
