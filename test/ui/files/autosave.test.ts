import { describe, expect, test } from 'vitest'
import {
    decodeAutosave, EMPTY_AUTOSAVE, encodeAutosave, onEdit, openFrom, openImported, openTemplate, remember, withImported,
    type AutosaveEntry, type OpenCircuit,
} from '#src/ui/files/autosave.ts'
import { circuitJson, parseCircuit } from '#src/sim/tools/circuitFile.ts'
import { DEFAULT_TEMPLATE, templates } from '#src/templates/index.ts'
import { demo, programs, sumLoop } from '#src/templates/programs.ts'
import { stub } from '#src/templates/stub.ts'
import { mips } from '#src/templates/mips.ts'
import { fileOf, nameOf } from '#src/session/document.ts'
import { bend, loadProgram, move, rename, setLayout, type Edit } from '#src/session/edits.ts'
import { Session } from '#src/session/session.ts'
import type { CircuitFile, Layout } from '#src/sim/types.ts'

const MIPS = templates.find(t => t.circuit === mips)!
const STUB = templates.find(t => t.circuit === stub)!
const MIPS_NAME = MIPS.name
const STUB_NAME = STUB.name

/** The autosave after encoding and decoding it, as on a reload. */
const reload = (autosave: AutosaveEntry) => decodeAutosave(encodeAutosave(autosave), templates)
/** A layout moving the PC to (x, y). */
const pcAt = (x: number, y: number): Layout => ({ nodes: { pc: { id: 'pc', x, y } } })

describe('decodeAutosave', () => {
    test('nothing saved, or broken text, is an empty autosave', () => {
        expect(decodeAutosave(null, templates)).toEqual(EMPTY_AUTOSAVE)
        expect(decodeAutosave('{oops', templates)).toEqual(EMPTY_AUTOSAVE)
        expect(decodeAutosave('[]', templates)).toEqual(EMPTY_AUTOSAVE)
        expect(decodeAutosave('null', templates)).toEqual(EMPTY_AUTOSAVE)
    })

    test('an unknown version is an empty autosave', () => {
        const text = JSON.stringify({ version: 3, open: MIPS_NAME, layouts: { [MIPS_NAME]: pcAt(1, 2) }, imported: null })
        expect(decodeAutosave(text, templates)).toEqual(EMPTY_AUTOSAVE)
    })

    test('drops broken parts and layouts for templates that no longer exist', () => {
        const autosave = decodeAutosave(JSON.stringify({
            version: 2,
            open: 7,
            layouts: {
                [MIPS_NAME]: {
                    nodes: { pc: { x: 1, y: 2, rotation: 90 }, bad: { x: 'a', y: 0 }, worse: null, odd: { x: 3, y: 4, rotation: 45 } },
                    wires: { 'pc.d': [{ x: 3, y: 4 }], 'alu.a': [{ x: 'a', y: 0 }], 'alu.b': 7 },
                },
                Gone: { nodes: { pc: { x: 0, y: 0 } } },
                [STUB_NAME]: null,
            },
            imported: { name: 'x' },
        }), templates)
        expect(autosave).toEqual({
            version: 2,
            open: null,
            layouts: {
                [MIPS_NAME]: {
                    nodes: { pc: { id: 'pc', x: 1, y: 2, rotation: 90 }, odd: { id: 'odd', x: 3, y: 4 } },
                    wires: { 'pc.d': [{ x: 3, y: 4 }] },
                },
            },
            imported: null,
        })
    })

    test('reads a version 1 autosave: positions and bend points become one layout per template', () => {
        const autosave = decodeAutosave(JSON.stringify({
            open: MIPS_NAME,
            layouts: { [MIPS_NAME]: { pc: { x: 1, y: 2 } }, [STUB_NAME]: { pc: { x: 5, y: 6 } } },
            bends: { [MIPS_NAME]: { 'pc.d': [{ x: 16, y: 32 }] } },
            imported: { name: 'mine', file: circuitJson(stub) },
        }), templates)
        expect(autosave).toEqual({
            version: 2,
            open: MIPS_NAME,
            layouts: {
                [MIPS_NAME]: { nodes: { pc: { id: 'pc', x: 1, y: 2 } }, wires: { 'pc.d': [{ x: 16, y: 32 }] } },
                [STUB_NAME]: { nodes: { pc: { id: 'pc', x: 5, y: 6 } } },
            },
            imported: { name: 'mine', file: circuitJson(stub) },
        })
    })
})

/** The circuit `autosave` opens, as the app does it. */
const reopen = (autosave: AutosaveEntry) => openFrom(autosave, templates, DEFAULT_TEMPLATE)
/** `autosave` after `edits` to the open circuit, followed the way the app follows them. */
function edited(autosave: AutosaveEntry, open: OpenCircuit, ...edits: Edit[]): AutosaveEntry {
    const session = new Session(open.document)
    onEdit(session, document => { autosave = remember(autosave, open, document) })
    edits.forEach(session.edit)
    return autosave
}

describe('openFrom', () => {
    test('an empty autosave opens the fallback template as it is in code', () => {
        const open = openFrom(EMPTY_AUTOSAVE, templates, MIPS)
        expect(open).toEqual(openTemplate(MIPS))
        expect(open.document.layout).toBe(mips.layout)
    })

    test('a template opens with its saved layout, and goes home to its code layout', () => {
        const open = openFrom({ ...EMPTY_AUTOSAVE, open: MIPS_NAME, layouts: { [MIPS_NAME]: pcAt(7, 9) } }, templates, STUB)
        expect(open.name).toBe(MIPS_NAME)
        expect(open.imported).toBe(false)
        expect(open.programs).toBe(programs)
        expect(open.document.layout.nodes.pc).toEqual({ id: 'pc', x: 7, y: 9 })
        expect(open.home).toBe(mips)
        // components and wires always come from code
        expect(open.document.circuit.components).toBe(mips.components)
    })

    test('a template that no longer exists, or an imported text that is not a circuit, falls back', () => {
        expect(openFrom({ ...EMPTY_AUTOSAVE, open: 'Gone' }, templates, STUB).name).toBe(STUB_NAME)
        expect(openFrom({ ...EMPTY_AUTOSAVE, imported: { name: 'x', file: '{}' } }, templates, STUB).name).toBe(STUB_NAME)
    })

    // #54: the default template used to open with nothing said.
    test('an imported text that can’t be read gives the reason, and stays in the autosave', () => {
        const autosave: AutosaveEntry = { ...EMPTY_AUTOSAVE, imported: { name: 'mine', file: '{oops' } }
        const open = openFrom(autosave, templates, STUB)
        expect(open.importProblem).toBe('This file isn’t valid JSON.')
        expect(edited(autosave, open, move({ pc: { x: 1, y: 1 } })).imported).toEqual({ name: 'mine', file: '{oops' })
        // a template that was asked for, or that replaced one that's gone, has nothing to explain
        expect(openFrom({ ...autosave, open: MIPS_NAME }, templates, STUB).importProblem).toBeUndefined()
        expect(openFrom({ ...EMPTY_AUTOSAVE, open: 'Gone' }, templates, STUB).importProblem).toBeUndefined()
    })

    test('the fallback opens with its saved layout too', () => {
        const open = openFrom({ ...EMPTY_AUTOSAVE, open: 'Gone', layouts: { [STUB_NAME]: pcAt(7, 9) } }, templates, STUB)
        expect(open.document.layout.nodes.pc).toMatchObject({ x: 7, y: 9 })
    })

    test('the imported circuit opens whole, laid out by its saved layout', () => {
        const open = openFrom({ ...EMPTY_AUTOSAVE, imported: { name: 'mine', file: circuitJson(stub), layout: pcAt(3, 4) } }, templates, MIPS)
        expect(open.imported).toBe(true)
        expect(open.name).toBe('mine')
        expect(open.document.layout.nodes.pc).toMatchObject({ id: 'pc', x: 3, y: 4 })
        expect(open.document.circuit.wires).toEqual(stub.wires)
    })
})

describe('remember', () => {
    test('each template keeps its own layout across switching and a reload', () => {
        let autosave = edited(EMPTY_AUTOSAVE, openTemplate(MIPS), move({ pc: { x: 1, y: 1 } }))
        autosave = reload({ ...autosave, open: STUB_NAME })
        expect(reopen(autosave).name).toBe(STUB_NAME)
        expect(reopen({ ...autosave, open: MIPS_NAME }).document.layout.nodes.pc).toEqual({ id: 'pc', x: 1, y: 1 })
    })

    test("a template's whole layout is kept, bend points included, by name and layout only", () => {
        const autosave = edited(EMPTY_AUTOSAVE, openTemplate(STUB), move({ pc: { x: 16, y: 32 } }), bend('pc.d', [{ x: 16, y: 32 }]))
        expect(encodeAutosave(autosave)).not.toContain('"components"')
        expect(reopen(reload(autosave)).document.layout).toEqual({
            nodes: { ...stub.layout.nodes, pc: { ...stub.layout.nodes.pc, x: 16, y: 32 } },
            wires: { ...stub.layout.wires, 'pc.d': [{ x: 16, y: 32 }] },
        })
    })

    test('loading a program saves no layout for a template that was never edited', () => {
        const autosave = edited(EMPTY_AUTOSAVE, openTemplate(MIPS), loadProgram(sumLoop))
        expect(autosave.layouts).toEqual({})
    })

    test('a layout moved back to where it was is still kept as yours', () => {
        const { x, y } = mips.layout.nodes.pc
        const autosave = edited(EMPTY_AUTOSAVE, openTemplate(MIPS), move({ pc: { x: x + 16, y } }), move({ pc: { x, y } }))
        expect(autosave.layouts[MIPS_NAME]).toEqual(mips.layout)
    })

    test('the imported circuit survives switching to a template, editing that, and a reload', () => {
        let autosave = withImported(EMPTY_AUTOSAVE, 'mine', stub)
        expect(autosave).toMatchObject({ open: null, imported: { name: 'mine', file: circuitJson(stub) } })
        autosave = reload(edited({ ...autosave, open: MIPS_NAME }, openTemplate(MIPS), move({ pc: { x: 1, y: 1 } })))
        expect(autosave.open).toBe(MIPS_NAME)
        const back = reopen({ ...autosave, open: null })
        expect(back.name).toBe('mine')
        expect(back.document.circuit.components).toEqual(stub.components)
    })

    // #55: Reset layout on an imported circuit did nothing after a reopen, because the
    // dragged layout overwrote the file as imported.
    test('an imported circuit with an edited layout still goes home to its layout as imported after a reload', () => {
        const start = withImported(EMPTY_AUTOSAVE, 'mine', stub)
        const reopened = reopen(reload(edited(start, reopen(start), move({ pc: { x: 400, y: 400 } }))))
        expect(reopened.document.layout.nodes.pc).toMatchObject({ x: 400, y: 400 })
        const home = reopen(reload(edited(start, reopened, setLayout(reopened.home.layout))))
        expect(home.document.layout).toEqual(stub.layout)
    })
})

describe('a renamed component of an imported circuit', () => {
    test('keeps its name after a reload, and Reset layout still goes to the layout as imported', () => {
        const start = withImported(EMPTY_AUTOSAVE, 'mine', stub)
        const open = reopen(reload(edited(start, reopen(start), rename('pc', 'counter'), move({ pc: { x: 400, y: 400 } }))))
        expect(nameOf(open.document.circuit, 'pc')).toBe('counter')
        expect(open.document.layout.nodes.pc).toMatchObject({ x: 400, y: 400 })
        expect(open.home.layout).toEqual(stub.layout)
    })
})

describe('onEdit', () => {
    test('saves after an edit, not after a Step, until stopped', () => {
        const session = new Session(openTemplate(MIPS).document)
        const saved: unknown[] = []
        const stop = onEdit(session, d => saved.push(d))
        session.step()
        expect(saved).toEqual([])
        session.edit(move({ pc: { x: 1, y: 1 } }))
        session.back()
        expect(saved).toEqual([session.document])
        stop()
        session.edit(move({ pc: { x: 2, y: 2 } }))
        expect(saved).toHaveLength(1)
    })

    // Saving there wrote this tab's whole entry over what another tab had saved.
    test('doesn’t save after picking a program, but does after the next edit to the layout or a name', () => {
        const session = new Session(openTemplate(MIPS).document)
        const saved: unknown[] = []
        onEdit(session, d => saved.push(d))
        session.edit(loadProgram(sumLoop))
        expect(session.document.program).toBe(sumLoop)
        expect(saved).toEqual([])
        session.edit(move({ pc: { x: 1, y: 1 } }))
        session.edit(rename('pc', 'counter'))
        expect(saved).toHaveLength(2)
    })
})

describe('openImported', () => {
    test('offers the bundled programs only with one InstrMem, and loads the first', () => {
        expect(openImported('m', mips).programs).toBe(programs)
        expect(openImported('m', mips).document.program).toBe(demo)
        expect(openImported('s', stub).programs).toEqual([])
        expect(openImported('s', stub).document.program).toBeNull()
    })
})

// Story #140. The canvas draws the document, so what's checked here is the document, Export and
// the autosave; dragging on the canvas is checked in the running app until Playwright (#43).
describe('One circuit document', () => {
    test('Moving a component', () => {
        const open = openTemplate(MIPS)
        const session = new Session(open.document)
        let autosave = EMPTY_AUTOSAVE
        onEdit(session, d => { autosave = remember(autosave, open, d) })
        session.edit(move({ alu: { x: 320, y: 160 } }))
        const at = { x: 320, y: 160 }
        expect(session.document.layout.nodes.alu).toMatchObject(at)
        expect(parseCircuit(circuitJson(fileOf(session.document))).layout.nodes.alu).toMatchObject(at)
        expect(reopen(reload(autosave)).document.layout.nodes.alu).toMatchObject(at)
    })

    test('A broken circuit stays open', () => {
        // the ALU's 4-bit op is driven by a 32-bit output
        const broken: CircuitFile = { ...stub, wires: stub.wires.map(w => w.to === 'alu.op' ? { from: 'pc.q', to: 'alu.op' } : w) }
        const start = withImported(EMPTY_AUTOSAVE, 'mine', parseCircuit(circuitJson(broken)))
        const open = reopen(reload(edited(start, reopen(start), move({ alu: { x: 320, y: 160 } }))))
        expect(open.name).toBe('mine')
        expect(open.document.circuit).toEqual({ version: 1, components: stub.components, wires: broken.wires })
        expect(open.document.layout.nodes.alu).toMatchObject({ x: 320, y: 160 })
        const session = new Session(open.document)
        expect(session.view.problems).toEqual([expect.objectContaining({ code: 'width-mismatch', wires: [{ from: 'pc.q', to: 'alu.op' }] })])
        expect(session.canStep).toBe(false)
    })

    // #54: a saved import that a later version can't simulate used to open the default template instead.
    test('an imported circuit whose component type was renamed opens, with the problem listed', () => {
        const renamed: CircuitFile = { ...stub, components: stub.components.map(c => c.id === 'pc' ? { ...c, type: 'OldRegister' } : c) }
        const open = reopen(reload(withImported(EMPTY_AUTOSAVE, 'mine', renamed)))
        expect(open.name).toBe('mine')
        expect(new Session(open.document).view.problems[0]).toMatchObject({ code: 'unknown-type', components: ['pc'] })
    })

    test('Reset layout', () => {
        const before = edited(EMPTY_AUTOSAVE, openTemplate(MIPS), move({ alu: { x: 320, y: 160 } }), bend('alu.a', [{ x: 16, y: 16 }]))
        // Reset in a later visit, so the layout being reset is one that was saved.
        const open = reopen(reload(before))
        const session = new Session(open.document)
        let autosave = before
        onEdit(session, d => { autosave = remember(autosave, open, d) })
        session.edit(setLayout(open.home.layout))
        expect(session.document.layout).toBe(mips.layout)
        expect(parseCircuit(circuitJson(fileOf(session.document))).layout).toEqual(mips.layout)
        const after = reload(autosave)
        expect(after.layouts).toEqual({})
        expect(reopen(after).document.layout).toBe(mips.layout)
    })
})
