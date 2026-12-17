// #125: renaming a page or folder in the docs editor, and the links and sidebar that follow it.
import { describe, expect, test } from 'vitest'
import { editorOn, page } from './harness.ts'

describe('Rename updates links and the sidebar', () => {
    test('Rename offers to update the links', async () => {
        const ed = await editorOn({
            'Code/Testing.md': page('Testing'),
            'Vision.md': page('Vision', 'See [coverage](Code/Testing.md#coverage).\n\n```md\n[kept](Code/Testing.md)\n```\n'),
            '../CONTRIBUTING.md': '[Testing](site/src/content/docs/Code/Testing.md#coverage)\n',
        })
        const pages = ed.pages()
        await pages.open('Code/Testing.md')

        const { linkers } = await ed.api.rename('Code/Testing.md', 'Code/Tests.md')
        pages.renamed({ from: 'Code/Testing.md', to: 'Code/Tests.md' })
        expect(linkers.sort()).toEqual(['CONTRIBUTING.md', 'Vision.md'])
        expect(ed.exists('Code/Tests.md') && !ed.exists('Code/Testing.md')).toBe(true)
        expect(pages.active).toBe('Code/Tests.md')

        // I choose to update them.
        expect((await ed.api.relink('Code/Testing.md', 'Code/Tests.md', [])).updated.sort()).toEqual(['CONTRIBUTING.md', 'Vision.md'])
        expect(ed.read('Vision.md')).toBe(page('Vision', 'See [coverage](Code/Tests.md#coverage).\n\n```md\n[kept](Code/Testing.md)\n```\n'))
        expect(ed.read('../CONTRIBUTING.md')).toBe('[Testing](site/src/content/docs/Code/Tests.md#coverage)\n')
    })

    test('An update reaches unsaved pages as unsaved changes', async () => {
        const vision = page('Vision', 'See [it](Code/Testing.md).\n')
        const ed = await editorOn({ 'Code/Testing.md': page('Testing'), 'Vision.md': vision })
        const pages = ed.pages()
        await pages.open('Vision.md')
        pages.edit('Vision.md', page('Vision', 'See [it](Code/Testing.md). Mine.\n'))

        const rename = { from: 'Code/Testing.md', to: 'Code/Tests.md' }
        const { linkers } = await ed.api.rename(rename.from, rename.to)
        const unsaved = linkers.filter((p: string) => pages.isUnsaved(p))
        expect(pages.relinkUnsaved(rename, unsaved)).toEqual(['Vision.md'])
        await ed.api.relink(rename.from, rename.to, unsaved)

        expect(pages.get('Vision.md')?.text).toBe(page('Vision', 'See [it](Code/Tests.md). Mine.\n'))
        expect(pages.isUnsaved('Vision.md')).toBe(true)
        expect(ed.read('Vision.md')).toBe(vision)
    })

    test('A link only in unsaved text is fixed on rename', async () => {
        // Given Vision.md whose link to Testing is only in its unsaved text
        const vision = page('Vision', 'No links yet.\n')
        const ed = await editorOn({ 'Code/Testing.md': page('Testing'), 'Vision.md': vision })
        const pages = ed.pages()
        await pages.open('Vision.md')
        pages.edit('Vision.md', page('Vision', 'See [it](Code/Testing.md).\n'))

        // When Testing is renamed, then Vision.md is listed, though the server can't see the link
        const rename = { from: 'Code/Testing.md', to: 'Code/Tests.md' }
        const { linkers } = await ed.api.rename(rename.from, rename.to)
        pages.renamed(rename)
        expect(linkers).toEqual([])
        expect(pages.unsavedLinkers(rename)).toEqual(['Vision.md'])

        // And its unsaved text is fixed, the file left alone
        expect(pages.relinkUnsaved(rename, pages.unsavedLinkers(rename))).toEqual(['Vision.md'])
        expect(pages.get('Vision.md')?.text).toBe(page('Vision', 'See [it](Code/Tests.md).\n'))
        expect(ed.read('Vision.md')).toBe(vision)
    })

    test('Broken links are marked in the explorer', async () => {
        const ed = await editorOn({ 'Code/Testing.md': page('Testing'), 'Code/Simulator.md': page('Simulator', 'Intro.\n\nSee [tests](Testing.md#run).\n') })
        await ed.api.rename('Code/Testing.md', 'Code/Tests.md')

        // I chose not to update the links.
        expect((await ed.api.tree()).broken).toEqual({ 'Code/Simulator.md': [{ line: 7, target: 'Testing.md#run' }] })

        // Fixed by hand, the warning goes.
        ed.write('Code/Simulator.md', page('Simulator', 'Intro.\n\nSee [tests](Tests.md#run).\n'))
        expect((await ed.api.tree()).broken).toEqual({})
    })

    test("Renaming a top-level folder renames its sidebar group", async () => {
        const ed = await editorOn({ 'Concepts/Components.md': page('Components'), 'Code/A.md': page('A', '[c](../Concepts/Components.md)\n') })
        const { linkers } = await ed.api.rename('Concepts', 'Ideas')
        expect(ed.sidebar().map((g) => g.directory)).toEqual(['Decisions', 'Ideas', 'Code', 'UML', 'History', 'Reviews'])
        expect(linkers).toEqual(['Code/A.md'])

        await ed.api.relink('Concepts', 'Ideas', [])
        expect(ed.read('Code/A.md')).toBe(page('A', '[c](../Ideas/Components.md)\n'))
    })
})
