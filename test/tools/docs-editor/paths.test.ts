// The docs editor's posix path helpers (shared/paths.mjs), which run in the browser too.
import { describe, expect, test } from 'vitest'
import { basename, dirname, join, normalize, relative } from '#root/site/tools/docs-editor/shared/paths.mjs'

describe('paths', () => {
    test('dirname and basename split a path at its last slash', () => {
        expect(dirname('Code/Guides/A.md')).toBe('Code/Guides')
        expect(dirname('A.md')).toBe('.')
        expect(dirname('/A.md')).toBe('/')
        expect(basename('Code/A.md')).toBe('A.md')
        expect(basename('A.md')).toBe('A.md')
    })

    test('normalize resolves . and .., keeping ..s that climb above the start', () => {
        expect(normalize('Code/./Guides/../A.md')).toBe('Code/A.md')
        expect(normalize('Code/../../README.md')).toBe('../README.md')
        expect(normalize('Code/..')).toBe('.')
    })

    test('join leaves out empty and . parts', () => {
        expect(join('.', 'Code/A.md')).toBe('Code/A.md')
        expect(join('Code', '../Concepts/B.md')).toBe('Concepts/B.md')
        expect(join('', 'A.md')).toBe('A.md')
    })

    test('relative gives the path from one folder to a file', () => {
        expect(relative('Code', 'Code/A.md')).toBe('A.md')
        expect(relative('Code/Guides', 'Concepts/B.md')).toBe('../../Concepts/B.md')
        expect(relative('.', 'Vision.md')).toBe('Vision.md')
    })
})
