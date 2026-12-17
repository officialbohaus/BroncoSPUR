// #121: the docs editor's explorer: the docs as a tree, new pages and folders, delete.
import { describe, expect, test } from 'vitest'
import { SCRATCH } from '#root/site/tools/docs-editor/app/pages.mjs'
import { editorOn, page } from './harness.ts'

describe('Explorer', () => {
    test('The explorer shows the docs as a tree', async () => {
        const ed = await editorOn({ 'Vision.md': page('Vision'), 'Code/Testing.md': page('Testing'), 'Code/Guides/': '', 'History/a.png': 'png' })
        expect(await ed.api.tree()).toEqual({ folders: ['Code', 'Code/Guides', 'History'], pages: ['Code/Testing.md', 'Vision.md'], broken: {} })

        // A file added on disk appears in it.
        ed.write('Code/Simulator.md', page('Simulator'))
        expect((await ed.api.tree()).pages).toContain('Code/Simulator.md')
    })

    test('A new page starts in the editor', async () => {
        const ed = await editorOn({ 'Code/Testing.md': page('Testing') })
        const pages = ed.pages()
        await pages.open(SCRATCH)
        pages.edit(SCRATCH, 'Drafted on the scratch page.\n')

        await pages.create('Code/Docs Editor.md', 'Docs Editor', { fromScratch: true })
        expect(ed.read('Code/Docs Editor.md')).toBe(page('Docs Editor', 'Drafted on the scratch page.\n'))
        expect(pages.active).toBe('Code/Docs Editor.md')
        expect(pages.get(SCRATCH)?.text).toBe('')

        // A title that names an existing page is refused.
        await expect(pages.create('Code/Testing.md', 'Testing')).rejects.toMatchObject({ status: 409 })
        expect(ed.read('Code/Testing.md')).toBe(page('Testing'))
    })

    test('A new top-level folder gets a sidebar group', async () => {
        const ed = await editorOn({ 'Code/Testing.md': page('Testing') })
        await ed.api.mkdir('Guides')
        expect(ed.exists('Guides')).toBe(true)
        expect(ed.sidebar().map((g) => g.directory)).toEqual(['Decisions', 'Concepts', 'Code', 'UML', 'Guides', 'History', 'Reviews'])

        // A subfolder needs no group.
        await ed.api.mkdir('Code/Recipes')
        expect(ed.sidebar()).toHaveLength(7)
    })

    test('Delete asks first and keeps non-empty folders', async () => {
        // (The asking is the page's: a confirm that names unsaved changes. Here, what Delete does.)
        const ed = await editorOn({ 'Code/Testing.md': page('Testing'), 'Code/Simulator.md': page('Simulator'), 'Guides/': '' })
        const pages = ed.pages()
        await pages.open('Code/Testing.md')
        pages.edit('Code/Testing.md', page('Testing', 'Unsaved.\n'))

        await pages.remove('Code/Testing.md')
        expect(ed.exists('Code/Testing.md')).toBe(false)
        expect(pages.get('Code/Testing.md')).toBeUndefined()
        expect(pages.active).toBe(SCRATCH)

        await expect(ed.api.remove('Code')).rejects.toMatchObject({ status: 409 })
        expect(ed.exists('Code/Simulator.md')).toBe(true)

        // An empty top-level folder goes, with its sidebar group.
        await ed.api.mkdir('Extra')
        await ed.api.remove('Extra')
        expect(ed.exists('Extra')).toBe(false)
        expect(ed.sidebar().map((g) => g.directory)).not.toContain('Extra')
    })
})
