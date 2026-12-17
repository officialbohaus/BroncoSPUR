// #120: the docs editor saves pages, and never overwrites a change made on disk without asking.
import { describe, expect, test } from 'vitest'
import { SCRATCH } from '#root/site/tools/docs-editor/app/pages.mjs'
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

        expect(await pages.saveAll()).toEqual({ saved: ['A.md'], skipped: ['B.md'], failed: [] })
        expect(ed.read('A.md')).toBe(page('A', 'a2\n'))
        expect(ed.read('B.md')).toBe(page('B', 'theirs\n'))
    })

    test('Save asks before overwriting a change on disk', async () => {
        // (The asking is the page's: a confirm. Here, what a yes does.)
        const ed = await editorOn({ 'Vision.md': page('Vision', 'One.\n') })
        const pages = ed.pages()
        await pages.open('Vision.md')
        const mine = page('Vision', 'Mine.\n')
        pages.edit('Vision.md', mine)
        ed.write('Vision.md', page('Vision', 'Theirs.\n'))

        expect(await pages.save('Vision.md')).toBe('conflict')
        expect(await pages.save('Vision.md', { force: true })).toBe('saved')
        expect(ed.read('Vision.md')).toBe(mine)
        expect(pages.get('Vision.md')?.disk).toBeUndefined()
    })

    test('Save all saves the rest and lists the pages it could not save', async () => {
        // Given two unsaved pages, one without a title
        const ed = await editorOn({ 'A.md': page('A', 'a\n'), 'B.md': page('B', 'b\n') })
        const pages = ed.pages()
        await pages.open('A.md')
        await pages.open('B.md')
        pages.edit('A.md', 'No title.\n')
        pages.edit('B.md', page('B', 'b2\n'))

        // When I save all, then B is saved and A is listed with why
        const result = await pages.saveAll()
        expect(result.saved).toEqual(['B.md'])
        expect(result.failed).toEqual([{ path: 'A.md', error: expect.stringContaining('title') }])
        expect(ed.read('B.md')).toBe(page('B', 'b2\n'))
        expect(pages.isUnsaved('A.md')).toBe(true)
    })

    test('A page deleted on disk with unsaved text can be created again', async () => {
        // Given page X with unsaved text, deleted on disk
        const ed = await editorOn({ 'X.md': page('X', 'Old.\n') })
        const pages = ed.pages()
        await pages.open('X.md')
        const mine = page('X', 'Mine.\n')
        pages.edit('X.md', mine)
        await ed.api.remove('X.md')

        // New page with its name is refused, and the text is kept
        await expect(pages.create('X.md', 'X')).rejects.toThrow('unsaved changes')
        expect(pages.get('X.md')?.text).toBe(mine)
        expect(ed.exists('X.md')).toBe(false)

        // When I save, the page is gone; told so, I create it again with my text
        expect(await pages.save('X.md')).toBe('gone')
        await pages.recreate('X.md')
        expect(ed.read('X.md')).toBe(mine)
        expect(pages.isUnsaved('X.md')).toBe(false)
    })

    test('A malformed request body is answered 400', async () => {
        const ed = await editorOn({ 'Vision.md': page('Vision') })
        const res = await fetch(`${ed.url}page`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{not json' })
        expect(res.status).toBe(400)
        expect((await res.json()).error).toContain('not JSON')
        expect(ed.read('Vision.md')).toBe(page('Vision'))
    })
})

describe('The scratch page', () => {
    test("A new page can't take the scratch page's name", async () => {
        const ed = await editorOn({})
        const pages = ed.pages()
        pages.edit(SCRATCH, 'Draft.\n')

        await expect(pages.create(SCRATCH, 'Scratch')).rejects.toThrow("scratch page's name")
        expect(ed.exists(SCRATCH)).toBe(false)
        expect(pages.get(SCRATCH)?.text).toBe('Draft.\n')
        expect(pages.tabs).toEqual([SCRATCH])
    })
})
