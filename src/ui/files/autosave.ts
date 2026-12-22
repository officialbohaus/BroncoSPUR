// The open circuit, and the autosave that brings it back after a reload
// (Decisions/Sharing.md). What's open is either a template from the header's picker or a
// circuit imported from a file. Once it's open, the Session holds it as its document, and each
// edit to its circuit or layout is written here (`onEdit`, `remember`). The program isn't saved,
// so picking one writes nothing.
//
// The autosave is one localStorage entry, an AutosaveEntry. It keeps a whole layout for
// every template whose layout you've edited, so each keeps its own when you switch away
// and back. A template is kept by name with only its layout: its components and wires
// always come from code. Its saved layout wins over the one in code until Reset layout,
// even when the layout in code improves, since you edited it that way. The imported
// circuit exists nowhere else, so it's kept whole: the file as imported (where Reset
// layout goes back to) and its layout as edited.
import type { CircuitFile, ComponentPos, Layout, WirePoint } from '#src/sim/types.ts'
import { documentOf, type CircuitDocument } from '#src/session/document.ts'
import { layoutFrom, withLayout } from '#src/session/layout.ts'
import type { Session } from '#src/session/session.ts'
import { programs as bundledPrograms, type Program } from '#src/templates/programs.ts'
import type { Template } from '#src/templates/index.ts'
import { circuitJson, isObject, parseCircuit } from '#src/sim/tools/circuitFile.ts'

/** A circuit as it's opened. From then on the Session's document says what the circuit is. */
export type OpenCircuit = {
    /** A template's name, or the imported circuit's. */
    name: string
    /** Whether it was imported from a file, rather than a template. */
    imported: boolean
    /** The document to start from, laid out as last edited, with the first of `programs` loaded. */
    document: CircuitDocument
    /** Where Reset layout goes back to: a template as it is in code, or an imported circuit as imported. */
    home: CircuitFile
    /** The programs available to load into `Instruction Memory` components. */
    programs: Program[]
    /** Why the imported circuit couldn't be opened, when this template opened in its place. */
    importProblem?: string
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

/** Opens a template: as it is in code, laid out by `saved` if it has a saved layout. */
export function openTemplate({ name, circuit, programs }: Template, saved?: Layout): OpenCircuit {
    return opened(name, false, circuit, programs, saved)
}

/**
 * Opens an imported circuit, laid out by `layout` if it has one. It's offered
 * the bundled programs when it has exactly one InstrMem (what `Simulator.start` needs to load
 * one), and none otherwise.
 */
export function openImported(name: string, circuit: CircuitFile, layout?: Layout): OpenCircuit {
    const memories = circuit.components.filter(c => c.type === 'InstrMem').length
    return opened(name, true, circuit, memories === 1 ? bundledPrograms : [], layout)
}

function opened(name: string, imported: boolean, home: CircuitFile, programs: Program[], layout?: Layout): OpenCircuit {
    // Without a saved layout the document has home's own layout object, which `remember` looks for.
    const circuit = layout ? withLayout(home, layout) : home
    return { name, imported, document: documentOf(circuit, programs[0]), home, programs }
}

/**
 * The circuit `autosave` says is open. Falls back to the template `fallback`
 * when the autosave names a template that no longer exists, or the imported circuit is
 * missing or its text can't be read as a circuit; `importProblem` then says why it can't. The
 * autosave still has that text, since nothing here changes it. An imported circuit with errors
 * in it (say, a component type was renamed) opens as it is. Never throws.
 */
export function openFrom(autosave: AutosaveEntry, templates: Template[], fallback: Template): OpenCircuit {
    const { open, imported, layouts } = autosave
    let importProblem: string | undefined
    if (open === null && imported) {
        try {
            return openImported(imported.name, parseCircuit(imported.file), imported.layout)
        } catch (e) {
            importProblem = e instanceof Error ? e.message : String(e)
        }
    }
    const template = templates.find(t => t.name === open) ?? fallback
    return { ...openTemplate(template, layouts[template.name]), importProblem }
}

/** `autosave` with a newly imported circuit in it, as the open one. It's kept whole, since it exists nowhere else. */
export function withImported(autosave: AutosaveEntry, name: string, circuit: CircuitFile): AutosaveEntry {
    return { ...autosave, open: null, imported: { name, file: circuitJson(circuit), layout: circuit.layout } }
}

/**
 * `autosave` after an edit to the open circuit, which was opened as `open` and is now `document`.
 * A template's layout is kept unless it's the one in its code (never edited, or Reset layout),
 * so it goes on following its code, even when the layout there improves. An imported circuit is
 * kept whole: the file as imported but with its components' names now, and its layout now.
 */
export function remember(autosave: AutosaveEntry, open: OpenCircuit, document: CircuitDocument): AutosaveEntry {
    const { name, home } = open
    if (open.imported) {
        // The file keeps the layout it came with, for Reset layout.
        const file = circuitJson({ ...document.circuit, layout: home.layout })
        return { ...autosave, open: null, imported: { name, file, layout: document.layout } }
    }
    const layouts = { ...autosave.layouts, [name]: document.layout }
    // The same object, not an equal one: a layout dragged back to where it was is still yours.
    if (document.layout === home.layout) delete layouts[name]
    return { ...autosave, open: name, layouts }
}

/**
 * Calls `save` with the document after each edit to its circuit or layout; returns the function
 * that stops it. Not after a Step or another program: neither is saved, and writing the entry
 * anyway would replace what another tab has saved since.
 */
export function onEdit(session: Session, save: (document: CircuitDocument) => void): () => void {
    let last = session.document
    return session.subscribe(() => {
        const { document } = session
        if (document.circuit === last.circuit && document.layout === last.layout) return
        last = document
        save(document)
    })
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
    const wires: Record<string, WirePoint[]> = {}
    if (isObject(v.wires)) {
        for (const [to, points] of Object.entries(v.wires)) {
            if (Array.isArray(points) && points.every(isPoint)) wires[to] = points.map(p => ({ x: p.x, y: p.y }))
        }
    }
    return layoutFrom(nodes, wires)
}
