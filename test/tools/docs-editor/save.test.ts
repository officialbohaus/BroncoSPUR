// #120: the docs editor saves pages, and never overwrites a change made on disk without asking.
import { describe, expect, test } from 'vitest'
import { editorOn, page } from './harness.ts'

describe('Save pages, catching changes made on disk', () => {
    test('Save writes the page exactly', async () => {
        const ed = await editorOn({ 'Code/Testing.md': page('Testing', 'Old.\n') })
        const pages = ed.pages()
        await pages.open('Code/Testing.md')
        const mine = page('Testing', 'New, with no trailing newline')
        pages.edit('Code/Testing.md', mine)

        expect(await pages.save('Code/Testing.md')).toBe('saved')
        expect(ed.read('Code/Testing.md')).toBe(mine)
        expect(pages.isUnsaved('Code/Testing.md')).toBe(false)
    })

    test("A page without a title isn't saved", async () => {
        const before = page('Vision', 'Text.\n')
        const ed = await editorOn({ 'Vision.md': before })
        const pages = ed.pages()
        await pages.open('Vision.md')
        pages.edit('Vision.md', 'No frontmatter at all.\n')

        await expect(pages.save('Vision.md')).rejects.toMatchObject({ status: 422, message: expect.stringContaining('title') })
        expect(ed.read('Vision.md')).toBe(before)
    })

    test('A change on disk reloads a page with no unsaved changes', async () => {
        const ed = await editorOn({ 'Vision.md': page('Vision', 'One.\n') })
        const pages = ed.pages()
        await pages.open('Vision.md')
        const theirs = page('Vision', 'Two.\n')
        ed.write('Vision.md', theirs)

        expect(pages.onDisk('Vision.md', theirs)).toBe('reloaded')
        expect(pages.get('Vision.md')).toMatchObject({ text: theirs, base: theirs })
        expect(pages.isUnsaved('Vision.md')).toBe(false)
    })

    test('A change on disk never overwrites without asking', async () => {
        const ed = await editorOn({ 'Vision.md': page('Vision', 'One.\n') })
        const pages = ed.pages()
        await pages.open('Vision.md')
        const mine = page('Vision', 'Mine.\n')
        const theirs = page('Vision', 'Theirs.\n')
        pages.edit('Vision.md', mine)
        ed.write('Vision.md', theirs)

        // The page is marked, and Save refuses until I choose.
        expect(pages.onDisk('Vision.md', theirs)).toBe('conflict')
        expect(pages.get('Vision.md')).toMatchObject({ text: mine, disk: theirs })
        expect(await pages.save('Vision.md')).toBe('conflict')
        expect(ed.read('Vision.md')).toBe(theirs)

        // Keep mine: the next save overwrites.
        pages.keepMine('Vision.md')
        expect(await pages.save('Vision.md')).toBe('saved')
        expect(ed.read('Vision.md')).toBe(mine)

        // Load theirs drops my text for the file's.
        const again = page('Vision', 'Again.\n')
        pages.edit('Vision.md', page('Vision', 'Mine again.\n'))
        ed.write('Vision.md', again)
        pages.onDisk('Vision.md', again)
        pages.loadTheirs('Vision.md')
        expect(pages.get('Vision.md')).toMatchObject({ text: again, base: again })
        expect(pages.isUnsaved('Vision.md')).toBe(false)
    })

    test('A save that finds the file changed, with no notice yet, is refused too', async () => {
        const ed = await editorOn({ 'Vision.md': page('Vision', 'One.\n') })
        const pages = ed.pages()
        await pages.open('Vision.md')
        pages.edit('Vision.md', page('Vision', 'Mine.\n'))
        const theirs = page('Vision', 'Theirs.\n')
        ed.write('Vision.md', theirs)

        expect(await pages.save('Vision.md')).toBe('conflict')
        expect(pages.get('Vision.md')?.disk).toBe(theirs)
        expect(ed.read('Vision.md')).toBe(theirs)
    })

    test('Save all skips pages that changed on disk', async () => {
        const ed = await editorOn({ 'A.md': page('A', 'a\n'), 'B.md': page('B', 'b\n') })
        const pages = ed.pages()
        await pages.open('A.md')
        await pages.open('B.md')
        pages.edit('A.md', page('A', 'a2\n'))
        pages.edit('B.md', page('B', 'b2\n'))
        ed.write('B.md', page('B', 'theirs\n'))

        expect(await pages.saveAll()).toEqual({ saved: ['A.md'], skipped: ['B.md'] })
        expect(ed.read('A.md')).toBe(page('A', 'a2\n'))
        expect(ed.read('B.md')).toBe(page('B', 'theirs\n'))
    })
})
