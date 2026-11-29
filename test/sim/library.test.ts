import { describe as group, expect, test } from 'vitest'
import { describe, libraryTypes, library } from '#src/sim/library.ts'

group('describe', () => {
    test('reports the ports from the component definition', () => {
        expect(describe('Mux2')).toEqual({
            inputs: [{ name: 'a', width: 32 }, { name: 'b', width: 32 }, { name: 'sel', width: 1 }],
            outputs: [{ name: 'out', width: 32 }],
        })
    })

    test('uses params, so parameterised widths come through', () => {
        expect(describe('Constant', { width: 3 }).outputs).toEqual([{ name: 'out', width: 3 }])
        expect(describe('Adder', { width: 8 }).inputs.map(p => p.width)).toEqual([8, 8])
    })

    test('matches the library definition for every type (no second source of truth)', () => {
        for (const type of libraryTypes()) {
            const def = library[type]()
            expect(describe(type)).toEqual({ inputs: def.inputs, outputs: def.outputs })
        }
    })

    test('throws on an unknown type', () => {
        expect(() => describe('NoSuchThing')).toThrow(/Unknown component type/)
    })

    test('returns copies, so callers cannot change the library', () => {
        const ports = describe('Register')
        ports.inputs[0].width = 99
        ports.outputs.push({ name: 'extra', width: 1 })
        expect(describe('Register')).toEqual({
            inputs: [{ name: 'd', width: 32 }],
            outputs: [{ name: 'q', width: 32 }],
        })
    })
})

group('libraryTypes', () => {
    test('lists every library type', () => {
        expect(libraryTypes().sort()).toEqual(Object.keys(library).sort())
        expect(libraryTypes()).toContain('InstrMem')
    })
})
