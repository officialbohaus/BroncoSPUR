// The open circuit, and the autosave that brings it back after a reload
// (Decisions/Sharing.md). What's open is either a template from the header's picker or a
// circuit imported from a file; either way its layout follows the canvas after each layout edit.
//
// The autosave is one localStorage entry, an AutosaveEntry. It keeps a whole layout for
// every template whose layout you've edited, so each keeps its own when you switch away
// and back. A template is kept by name with only its layout: its components and wires
// always come from code. Its saved layout wins over the one in code until Reset layout,
// even when the layout in code improves, since you edited it that way. The imported
// circuit exists nowhere else, so it's kept whole: the file as imported (where Reset
// layout goes back to) and its layout as edited.
import type { CircuitFile, ComponentPos, Layout, WirePoint } from '#src/sim/types.ts'
import { programs as bundledPrograms, type Program } from '#src/templates/programs.ts'
import type { Template } from '#src/templates/index.ts'
import { circuitJson, isObject, parseCircuit } from '#src/sim/tools/circuitFile.ts'
import { layoutFrom, withLayout, type Bends } from '#src/ui/files/layout.ts'

/** The circuit the workbench shows, with the programs offered for it. */
export type OpenCircuit = {
    name: string
    /** The circuit loaded into the simulator and drawn on the canvas, with its layout as edited. */
    circuit: CircuitFile
    /** Where Reset layout goes back to: a template as it is in code, or an imported circuit as imported. */
    home: CircuitFile
    /** The programs available to load into `Instruction Memory` components. */
    programs: Program[]
    /** Its index in `templates`, or null for a circuit imported from a file. */
    template: number | null
}

/** Everything the autosave keeps: one localStorage entry. */
export type AutosaveEntry = {
    /** The entry's format. Version 1, `{ open, layouts, bends, imported }` with positions and bend points apart, is still read. */
    version: 2
    /** The open circuit: a template's name, or null for the imported circuit. */
    open: string | null
    /** The whole layout of each template whose layout has been edited, keyed by template name. */
    layouts: Record<string, Layout>
    /**
     * The imported circuit, or null if there's none: `file` is its text as imported, and
     * `layout` its layout now. `layout` is written whenever the imported circuit is saved
     * (the file's own layout until it's edited), and may be missing in an entry converted
     * from version 1.
     */
    imported: { name: string; file: string; layout?: Layout } | null
}

/** An autosave with nothing saved: opens the default template, as it is in code. */
export const EMPTY_AUTOSAVE: AutosaveEntry = { version: 2, open: null, layouts: {}, imported: null }

/**
 * Opens template `i` of `templates`: as it is in code, laid out by its saved layout in
 * `layouts` if it has one.
 */
export function openTemplate(templates: Template[], i: number, layouts: AutosaveEntry['layouts'] = {}): OpenCircuit {
    const { name, circuit, programs } = templates[i]
    const saved = layouts[name]
    return { name, circuit: saved ? withLayout(circuit, saved) : circuit, home: circuit, programs, template: i }
}

/**
 * Opens an imported circuit, laid out by `layout` if it has one. It's offered
 * the bundled programs when it has exactly one InstrMem (what `Simulator.start` needs to load
 * one), and none otherwise.
 */
export function openImported(name: string, circuit: CircuitFile, layout?: Layout): OpenCircuit {
    const memories = circuit.components.filter(c => c.type === 'InstrMem').length
    return {
        name, circuit: layout ? withLayout(circuit, layout) : circuit, home: circuit,
        programs: memories === 1 ? bundledPrograms : [], template: null,
    }
}

/**
 * The circuit `autosave` says is open. Falls back to template `fallback` as it is in code
 * when the autosave names a template that no longer exists, or the imported circuit is
 * missing or no longer parses (say, a component type was renamed). Never throws.
 */
export function openFrom(autosave: AutosaveEntry, templates: Template[], fallback: number): OpenCircuit {
    if (autosave.open === null) {
        const imported = autosave.imported
        if (imported) {
            try {
                return openImported(imported.name, parseCircuit(imported.file), imported.layout)
            } catch {
                // fall through to the fallback
            }
        }
    } else {
        const i = templates.findIndex(t => t.name === autosave.open)
        if (i >= 0) return openTemplate(templates, i, autosave.layouts)
    }
    return openTemplate(templates, fallback, autosave.layouts)
}

/**
 * `autosave` with `open` as the open circuit, and its current layout written back: a
 * template's into `layouts`, or the imported circuit's, with the file as imported, into
 * `imported`. For any change to the layout; opening uses `markOpen`, which saves no
 * template layout.
 */
export function remember(autosave: AutosaveEntry, open: OpenCircuit, templates: Template[]): AutosaveEntry {
    if (open.template === null) {
        return { ...autosave, open: null, imported: { name: open.name, file: circuitJson(open.home), layout: open.circuit.layout } }
    }
    const name = templates[open.template].name
    return { ...autosave, open: name, layouts: { ...autosave.layouts, [name]: open.circuit.layout } }
}

/**
 * `autosave` with `open` recorded as the open circuit, for opening one: a template's
 * layout isn't saved until a layout edit, so its code layout keeps showing until then. An
 * imported circuit is saved whole, since it exists nowhere else.
 */
export function markOpen(autosave: AutosaveEntry, open: OpenCircuit, templates: Template[]): AutosaveEntry {
    if (open.template === null) return remember(autosave, open, templates)
    return { ...autosave, open: templates[open.template].name }
}

/** `autosave` without template `name`'s saved layout, for Reset layout: it follows its code layout again. */
export function forget(autosave: AutosaveEntry, name: string): AutosaveEntry {
    const layouts = { ...autosave.layouts }
    delete layouts[name]
    return { ...autosave, layouts }
}

/** The autosave as localStorage text. */
export function encodeAutosave(autosave: AutosaveEntry): string {
    return JSON.stringify(autosave)
}

/**
 * The autosave in a localStorage text, in either version. Never throws: broken text gives
 * an empty autosave, and broken parts are dropped, along with layouts for templates that
 * no longer exist.
 */
export function decodeAutosave(text: string | null, templates: Template[]): AutosaveEntry {
    if (!text) return EMPTY_AUTOSAVE
    let data: unknown
    try {
        data = JSON.parse(text)
    } catch {
        return EMPTY_AUTOSAVE
    }
    if (!isObject(data)) return EMPTY_AUTOSAVE
    // Version 1 had no `version` field. Any version other than 2 is a newer or unknown
    // format that can't be read safely, so it gives an empty autosave.
    if (data.version !== undefined && data.version !== 2) return EMPTY_AUTOSAVE
    const names = new Set(templates.map(t => t.name))
    const layouts: Record<string, Layout> = {}
    if (isObject(data.layouts)) {
        for (const [name, saved] of Object.entries(data.layouts)) {
            if (!names.has(name) || !isObject(saved)) continue
            // Version 1 kept positions alone, keyed by id, and bend points in `bends`.
            layouts[name] = data.version === 2
                ? validLayout(saved)
                : validLayout({ nodes: saved, wires: isObject(data.bends) ? data.bends[name] : undefined })
        }
    }
    const i = data.imported
    const imported = isObject(i) && typeof i.name === 'string' && typeof i.file === 'string'
        ? { name: i.name, file: i.file, ...(isObject(i.layout) && { layout: validLayout(i.layout) }) }
        : null
    return { version: 2, open: typeof data.open === 'string' ? data.open : null, layouts, imported }
}

const KEY = 'broncospur-circuit'

/** The saved autosave, or an empty one if there's none (or storage is blocked). */
export function loadAutosave(templates: Template[]): AutosaveEntry {
    try {
        return decodeAutosave(localStorage.getItem(KEY), templates)
    } catch {
        return EMPTY_AUTOSAVE
    }
}

/** Saves `autosave` for the next visit. Quietly does nothing when storage is blocked or full. */
export function saveAutosave(autosave: AutosaveEntry) {
    try {
        localStorage.setItem(KEY, encodeAutosave(autosave))
    } catch {
        // not saved; the circuit still works
    }
}

const ROTATIONS: unknown[] = [0, 90, 180, 270]
const isPoint = (p: unknown): p is WirePoint => isObject(p) && Number.isFinite(p.x) && Number.isFinite(p.y)

/** The well-formed parts of a saved layout: nodes with a numeric x and y, and wires whose bend points all are points. */
function validLayout(v: Record<string, unknown>): Layout {
    const nodes: Record<string, ComponentPos> = {}
    if (isObject(v.nodes)) {
        for (const [id, p] of Object.entries(v.nodes)) {
            if (!isObject(p) || !isPoint(p)) continue
            nodes[id] = { id, x: p.x, y: p.y }
            const { rotation } = p as Record<string, unknown>
            if (ROTATIONS.includes(rotation)) nodes[id].rotation = rotation as ComponentPos['rotation']
        }
    }
    const wires: Bends = {}
    if (isObject(v.wires)) {
        for (const [to, points] of Object.entries(v.wires)) {
            if (Array.isArray(points) && points.every(isPoint)) wires[to] = points.map(p => ({ x: p.x, y: p.y }))
        }
    }
    return layoutFrom(nodes, wires)
}
