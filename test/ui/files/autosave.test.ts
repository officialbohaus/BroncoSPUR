import { describe, expect, test } from 'vitest'
import {
    decodeAutosave, EMPTY_AUTOSAVE, encodeAutosave, forget, markOpen, openFrom, openImported, openTemplate, remember,
    type AutosaveEntry,
} from '#src/ui/files/autosave.ts'
import { circuitJson } from '#src/sim/tools/circuitFile.ts'
import { withLayout } from '#src/ui/files/layout.ts'
import { templates } from '#src/templates/index.ts'
import { programs } from '#src/templates/programs.ts'
import { stub } from '#src/templates/stub.ts'
import { mips } from '#src/templates/mips.ts'
import type { Layout } from '#src/sim/types.ts'

const MIPS = templates.findIndex(t => t.circuit === mips)
const STUB = templates.findIndex(t => t.circuit === stub)
const MIPS_NAME = templates[MIPS].name
const STUB_NAME = templates[STUB].name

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

describe('openFrom', () => {
    test('an empty autosave opens the fallback template as it is in code', () => {
        expect(openFrom(EMPTY_AUTOSAVE, templates, MIPS)).toEqual(openTemplate(templates, MIPS))
    })

    test('a template opens with its saved layout, and goes home to its code layout', () => {
        const autosave: AutosaveEntry = { ...EMPTY_AUTOSAVE, open: MIPS_NAME, layouts: { [MIPS_NAME]: pcAt(7, 9) } }
        const open = openFrom(autosave, templates, STUB)
        expect(open.template).toBe(MIPS)
        expect(open.programs).toBe(programs)
        expect(open.circuit.layout.nodes.pc).toEqual({ id: 'pc', x: 7, y: 9 })
        expect(open.home).toBe(mips)
        // components and wires always come from code
        expect(open.circuit.components).toBe(mips.components)
    })

    test('a template that no longer exists, or a broken imported circuit, falls back', () => {
        expect(openFrom({ ...EMPTY_AUTOSAVE, open: 'Gone' }, templates, STUB).template).toBe(STUB)
        expect(openFrom({ ...EMPTY_AUTOSAVE, imported: { name: 'x', file: '{}' } }, templates, STUB).template).toBe(STUB)
    })

    test('the imported circuit opens whole, laid out by its saved layout', () => {
        const autosave = { ...EMPTY_AUTOSAVE, imported: { name: 'mine', file: circuitJson(stub), layout: pcAt(3, 4) } }
        const open = openFrom(autosave, templates, MIPS)
        expect(open.template).toBeNull()
        expect(open.name).toBe('mine')
        expect(open.circuit.layout.nodes.pc).toMatchObject({ id: 'pc', x: 3, y: 4 })
        expect(open.circuit.wires).toEqual(stub.wires)
    })
})

describe('remember', () => {
    test('each template keeps its own layout across switching and a reload', () => {
        let autosave = EMPTY_AUTOSAVE
        const mipsOpen = openTemplate(templates, MIPS)
        autosave = remember(autosave, { ...mipsOpen, circuit: withLayout(mipsOpen.circuit, pcAt(1, 1)) }, templates)
        autosave = remember(autosave, openTemplate(templates, STUB, autosave.layouts), templates)
        autosave = reload(autosave)
        expect(autosave.open).toBe(STUB_NAME)
        expect(openTemplate(templates, MIPS, autosave.layouts).circuit.layout.nodes.pc).toEqual({ id: 'pc', x: 1, y: 1 })
    })

    test("a template's whole layout is kept, bend points included, and wins over the code's", () => {
        const stubOpen = openTemplate(templates, STUB)
        const edited = withLayout(stubOpen.circuit, { ...pcAt(16, 32), wires: { 'pc.d': [{ x: 16, y: 32 }] } })
        const autosave = reload(remember(EMPTY_AUTOSAVE, { ...stubOpen, circuit: edited }, templates))
        expect(autosave.layouts[STUB_NAME]).toEqual(edited.layout)
        expect(openTemplate(templates, STUB, autosave.layouts).circuit.layout).toEqual(edited.layout)
    })

    test('a template is kept by name and layout only', () => {
        const autosave = remember(EMPTY_AUTOSAVE, openTemplate(templates, STUB), templates)
        expect(autosave.layouts[STUB_NAME]).toEqual(stub.layout)
        expect(encodeAutosave(autosave)).not.toContain('"components"')
    })

    test('the imported circuit survives switching to a template and a reload', () => {
        let autosave = remember(EMPTY_AUTOSAVE, openImported('mine', stub), templates)
        autosave = reload(remember(autosave, openTemplate(templates, MIPS), templates))
        expect(autosave.open).toBe(MIPS_NAME)
        const back = openFrom({ ...autosave, open: null }, templates, MIPS)
        expect(back.name).toBe('mine')
        expect(back.circuit.components).toEqual(stub.components)
    })

    // #55: Reset layout on an imported circuit did nothing after a reopen, because the
    // dragged layout overwrote the file as imported.
    test('an imported circuit with an edited layout still goes home to its layout as imported after a reload', () => {
        const imported = openImported('mine', stub)
        const edited = { ...imported, circuit: withLayout(imported.circuit, pcAt(400, 400)) }
        const reopened = openFrom(reload(remember(EMPTY_AUTOSAVE, edited, templates)), templates, MIPS)
        expect(reopened.circuit.layout.nodes.pc).toMatchObject({ x: 400, y: 400 })
        expect(reopened.home.layout.nodes.pc).toEqual(stub.layout.nodes.pc)
    })
})

describe('markOpen', () => {
    test('opening a template records it as open but saves no layout for it', () => {
        const autosave = markOpen(EMPTY_AUTOSAVE, openTemplate(templates, MIPS), templates)
        expect(autosave.open).toBe(MIPS_NAME)
        expect(autosave.layouts).toEqual({})
    })

    test("keeps other templates' saved layouts and the imported circuit", () => {
        const before: AutosaveEntry = {
            ...EMPTY_AUTOSAVE, open: STUB_NAME, layouts: { [STUB_NAME]: pcAt(1, 1) },
            imported: { name: 'mine', file: circuitJson(stub) },
        }
        const after = markOpen(before, openTemplate(templates, MIPS), templates)
        expect(after.layouts).toEqual(before.layouts)
        expect(after.imported).toEqual(before.imported)
    })

    test('opening an imported circuit saves it whole', () => {
        const autosave = markOpen(EMPTY_AUTOSAVE, openImported('mine', stub), templates)
        expect(autosave.open).toBeNull()
        expect(autosave.imported?.name).toBe('mine')
        expect(autosave.imported?.file).toBe(circuitJson(stub))
    })
})

describe('forget', () => {
    test("drops one template's saved layout, so it opens with its code layout again", () => {
        const autosave: AutosaveEntry = { ...EMPTY_AUTOSAVE, layouts: { [MIPS_NAME]: pcAt(7, 9), [STUB_NAME]: pcAt(1, 1) } }
        const after = forget(autosave, MIPS_NAME)
        expect(Object.keys(after.layouts)).toEqual([STUB_NAME])
        expect(openTemplate(templates, MIPS, after.layouts).circuit).toBe(mips)
    })
})

describe('openImported', () => {
    test('offers the bundled programs only with one InstrMem', () => {
        expect(openImported('m', mips).programs).toBe(programs)
        expect(openImported('s', stub).programs).toEqual([])
    })
})
