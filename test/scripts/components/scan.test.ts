import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { categoryPath, existingCategories, scanComponents, sortCategories } from '#root/scripts/components/scan.ts'

let dir: string
const make = (...paths: string[]) => {
    dir = mkdtempSync(join(tmpdir(), 'components-'))
    for (const p of paths) {
        if (p.endsWith('/')) { mkdirSync(join(dir, p), { recursive: true }); continue }
        mkdirSync(join(dir, p, '..'), { recursive: true })
        writeFileSync(join(dir, p), 'export default () => ({})\n')
    }
    return dir
}
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('scanComponents', () => {
    test('the file name is the type and its folders, joined with hyphens, the category', () => {
        const { files, problems } = scanComponents(make('index.ts', 'Wiring/Slice.ts', 'Logic/Gates/And.ts'))
        expect(problems).toEqual([])
        expect(files.map(f => [f.type, f.category, f.path])).toEqual([['And', 'Logic-Gates', 'Logic/Gates/And.ts'], ['Slice', 'Wiring', 'Wiring/Slice.ts']])
    })

    test('a file loose in components/ is a problem (only the index belongs there)', () => {
        expect(scanComponents(make('index.ts', 'Adder.ts')).problems).toEqual([expect.stringContaining('components/Adder.ts: every component goes in a category folder')])
    })

    test('folder names are PascalCase with no hyphen; file names PascalCase', () => {
        const { problems } = scanComponents(make('Logic-Gates/And.ts', 'Wiring/slice.ts'))
        expect(problems).toEqual([
            expect.stringContaining('components/Logic-Gates/: folder names must be PascalCase'),
            expect.stringContaining('components/Wiring/slice.ts: the file name is the type name'),
        ])
    })

    test('a type name used twice, in any categories, is a problem', () => {
        expect(scanComponents(make('Wiring/Slice.ts', 'Logic/Slice.ts')).problems).toEqual([expect.stringContaining('Type "Slice" is defined more than once')])
    })
})

describe('categories', () => {
    test('nested categories map to folders', () => {
        expect(categoryPath('Logic-Gates')).toBe('Logic/Gates')
    })

    test('existingCategories lists every folder, empty ones included', () => {
        expect(existingCategories(make('State/', 'Logic/Gates/And.ts'))).toEqual(['Logic', 'Logic-Gates', 'State'])
    })

    test('reference order: alphabetical, a parent before its children, Uncategorized last', () => {
        dir = mkdtempSync(join(tmpdir(), 'components-'))
        expect(sortCategories(['Uncategorized', 'Wiring', 'Logic-Gates', 'Logic', 'Arithmetic', 'LogicExtra']))
            .toEqual(['Arithmetic', 'Logic', 'Logic-Gates', 'LogicExtra', 'Wiring', 'Uncategorized'])
    })
})
