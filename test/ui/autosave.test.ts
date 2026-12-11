import { describe, expect, test } from 'vitest'
import { decodeStore, EMPTY_STORE, encodeStore, forget, markOpen, openFrom, openImported, openTemplate, remember, type Store } from '#src/ui/autosave.ts'
import { circuitJson } from '#src/sim/tools/circuitFile.ts'
import { withPositions } from '#src/ui/circuitFile.ts'
import { templates } from '#src/templates/index.ts'
import { programs } from '#src/templates/programs.ts'
import { stub } from '#src/templates/stub.ts'
import { mips } from '#src/templates/mips.ts'

const MIPS = templates.findIndex(t => t.circuit === mips)
const STUB = templates.findIndex(t => t.circuit === stub)
const MIPS_NAME = templates[MIPS].name
const STUB_NAME = templates[STUB].name

/** The Store after encoding and decoding it, as on a reload. */
const reload = (store: Store) => decodeStore(encodeStore(store), templates)

describe('decodeStore', () => {
    test('nothing saved, or broken text, is an empty Store', () => {
        expect(decodeStore(null, templates)).toEqual(EMPTY_STORE)
        expect(decodeStore('{oops', templates)).toEqual(EMPTY_STORE)
        expect(decodeStore('[]', templates)).toEqual(EMPTY_STORE)
        expect(decodeStore('null', templates)).toEqual(EMPTY_STORE)
    })

    test('drops broken parts and layouts for templates that no longer exist', () => {
        const store = decodeStore(JSON.stringify({
            open: 7,
            layouts: {
                [MIPS_NAME]: { pc: { x: 1, y: 2 }, bad: { x: 'a', y: 0 }, worse: null },
                Gone: { pc: { x: 0, y: 0 } },
                [STUB_NAME]: null,
            },
            imported: { name: 'x' },
        }), templates)
        expect(store).toEqual({ open: null, layouts: { [MIPS_NAME]: { pc: { x: 1, y: 2 } } }, imported: null })
    })
})

describe('openFrom', () => {
    test('an empty Store opens the fallback template as it is in code', () => {
        expect(openFrom(EMPTY_STORE, templates, MIPS)).toEqual(openTemplate(templates, MIPS))
    })

    test('a template opens with its saved layout', () => {
        const store: Store = { ...EMPTY_STORE, open: MIPS_NAME, layouts: { [MIPS_NAME]: { pc: { x: 7, y: 9 } } } }
        const open = openFrom(store, templates, STUB)
        expect(open.template).toBe(MIPS)
        expect(open.programs).toBe(programs)
        expect(open.circuit.layout.nodes.pc).toEqual({ id: 'pc', x: 7, y: 9 })
        // components and wires always come from code
        expect(open.circuit.components).toBe(mips.components)
    })

    test('a template that no longer exists, or a broken imported circuit, falls back', () => {
        expect(openFrom({ ...EMPTY_STORE, open: 'Gone' }, templates, STUB).template).toBe(STUB)
        expect(openFrom({ ...EMPTY_STORE, imported: { name: 'x', file: '{}' } }, templates, STUB).template).toBe(STUB)
    })

    test('the imported circuit opens whole', () => {
        const circuit = withPositions(stub, { pc: { x: 3, y: 4 } })
        const open = openFrom({ ...EMPTY_STORE, imported: { name: 'mine', file: circuitJson(circuit) } }, templates, MIPS)
        expect(open.template).toBeNull()
        expect(open.name).toBe('mine')
        expect(open.circuit.layout.nodes.pc).toMatchObject({ id: 'pc', x: 3, y: 4 })
        expect(open.circuit.wires).toEqual(stub.wires)
    })
})

describe('remember', () => {
    test('each template keeps its own layout across switching and a reload', () => {
        let store = EMPTY_STORE
        const mipsOpen = openTemplate(templates, MIPS)
        store = remember(store, { ...mipsOpen, circuit: withPositions(mipsOpen.circuit, { pc: { x: 1, y: 1 } }) }, templates)
        store = remember(store, openTemplate(templates, STUB, store.layouts), templates)
        store = reload(store)
        expect(store.open).toBe(STUB_NAME)
        expect(openTemplate(templates, MIPS, store.layouts).circuit.layout.nodes.pc).toEqual({ id: 'pc', x: 1, y: 1 })
    })

    test('the imported circuit survives switching to a template and a reload', () => {
        let store = remember(EMPTY_STORE, openImported('mine', stub), templates)
        store = reload(remember(store, openTemplate(templates, MIPS), templates))
        expect(store.open).toBe(MIPS_NAME)
        const back = openFrom({ ...store, open: null }, templates, MIPS)
        expect(back.name).toBe('mine')
        expect(back.circuit.components).toEqual(stub.components)
    })

    test('a template is kept by name and positions only', () => {
        const store = remember(EMPTY_STORE, openTemplate(templates, STUB), templates)
        expect(store.layouts[STUB_NAME].pc).toEqual({ x: stub.layout.nodes.pc.x, y: stub.layout.nodes.pc.y })
        expect(encodeStore(store)).not.toContain('"wires"')
    })
})

describe('markOpen', () => {
    test('opening a template records it as open but saves no layout for it', () => {
        const store = markOpen(EMPTY_STORE, openTemplate(templates, MIPS), templates)
        expect(store.open).toBe(MIPS_NAME)
        expect(store.layouts).toEqual({})
    })

    test("keeps other templates' saved layouts and the imported circuit", () => {
        const before: Store = { open: STUB_NAME, layouts: { [STUB_NAME]: { pc: { x: 1, y: 1 } } }, imported: { name: 'mine', file: circuitJson(stub) } }
        const after = markOpen(before, openTemplate(templates, MIPS), templates)
        expect(after.layouts).toEqual(before.layouts)
        expect(after.imported).toEqual(before.imported)
    })

    test('opening an imported circuit saves it whole', () => {
        const store = markOpen(EMPTY_STORE, openImported('mine', stub), templates)
        expect(store.open).toBeNull()
        expect(store.imported?.name).toBe('mine')
    })
})

describe('forget', () => {
    test("drops one template's saved layout, so it opens with its code layout again", () => {
        const store: Store = { ...EMPTY_STORE, layouts: { [MIPS_NAME]: { pc: { x: 7, y: 9 } }, [STUB_NAME]: { pc: { x: 1, y: 1 } } } }
        const after = forget(store, MIPS_NAME)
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
