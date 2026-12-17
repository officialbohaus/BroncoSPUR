// #124: the docs editor's tabs, and unsaved pages that outlive switching, closing and reloading.
import { describe, expect, test } from 'vitest'
import { SCRATCH, openPages } from '#root/site/tools/docs-editor/app/pages.mjs'
import { editorOn, page } from './harness.ts'

describe('Tabs and unsaved pages', () => {
    test('Switching pages keeps unsaved changes', async () => {
        const ed = await editorOn({ 'Code/Simulator.md': page('Simulator', 'Old.\n'), 'Code/Testing.md': page('Testing') })
        const pages = ed.pages()
        await pages.open('Code/Simulator.md')
        const mine = page('Simulator', 'Mine.\n')
        pages.edit('Code/Simulator.md', mine)

        await pages.open('Code/Testing.md')
        expect(pages.isUnsaved('Code/Simulator.md')).toBe(true)
        await pages.open('Code/Simulator.md')
        expect(pages.get('Code/Simulator.md')?.text).toBe(mine)
        expect(pages.tabs).toEqual([SCRATCH, 'Code/Simulator.md', 'Code/Testing.md'])
    })

    test('Closing a tab keeps its unsaved changes', async () => {
        const ed = await editorOn({ 'A.md': page('A'), 'B.md': page('B') })
        const pages = ed.pages()
        await pages.open('A.md')
        await pages.open('B.md')
        const mine = page('A', 'Unsaved.\n')
        pages.edit('A.md', mine)

        pages.close('A.md')
        expect(pages.tabs).not.toContain('A.md')
        expect(pages.unsavedPaths()).toEqual(['A.md'])
        await pages.open('A.md')
        expect(pages.get('A.md')?.text).toBe(mine)

        // A saved page's tab lets the page go; the tab beside it becomes active.
        pages.close('B.md')
        expect(pages.get('B.md')).toBeUndefined()
        expect(pages.active).toBe('A.md')
    })

    test('Unsaved pages survive closing the browser tab', async () => {
        const ed = await editorOn({ 'A.md': page('A'), 'B.md': page('B'), 'C.md': page('C') })
        const before = ed.pages()
        await before.open('A.md')
        await before.open('B.md')
        await before.open('C.md')
        before.edit('A.md', page('A', 'a\n'))
        before.edit('B.md', page('B', 'b\n'))
        await before.open('B.md')

        // A new editor on the same storage: what a reload sees.
        const after = openPages({ api: ed.api, storage: ed.storage })
        expect(after.tabs).toEqual([SCRATCH, 'A.md', 'B.md', 'C.md'])
        expect(after.active).toBe('B.md')
        expect(after.unsavedPaths()).toEqual(['A.md', 'B.md'])
        expect(after.get('A.md')?.text).toBe(page('A', 'a\n'))
        // A saved page isn't kept; its tab reads it again.
        expect(after.get('C.md')).toBeUndefined()
        expect((await after.open('C.md')).text).toBe(page('C'))
    })

    test("Two editor windows keep each other's unsaved pages", async () => {
        // Given the editor open in windows A and B, on the same storage
        const ed = await editorOn({ 'X.md': page('X'), 'Y.md': page('Y') })
        const a = ed.pages()
        const b = ed.pages()

        // When A edits X, and then B edits Y
        await a.open('X.md')
        a.edit('X.md', page('X', 'from A\n'))
        await b.open('Y.md')
        b.edit('Y.md', page('Y', 'from B\n'))
        // (B closing a saved page of its own doesn't touch A's either.)
        await b.open('X.md')
        b.close('X.md')

        // Then a reload keeps both
        const after = openPages({ api: ed.api, storage: ed.storage })
        expect(after.unsavedPaths()).toEqual(['X.md', 'Y.md'])
        expect(after.get('X.md')?.text).toBe(page('X', 'from A\n'))

        // A page saved stops being kept
        await after.save('X.md')
        expect(openPages({ api: ed.api, storage: ed.storage }).get('X.md')).toBeUndefined()
    })

    test('Discard changes goes back to the file', async () => {
        const ed = await editorOn({ 'A.md': page('A', 'File.\n') })
        const pages = ed.pages()
        await pages.open('A.md')
        pages.edit('A.md', page('A', 'Mine.\n'))

        pages.discard('A.md')
        expect(pages.get('A.md')?.text).toBe(page('A', 'File.\n'))
        expect(pages.isUnsaved('A.md')).toBe(false)
    })
})
