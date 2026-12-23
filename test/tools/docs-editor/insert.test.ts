// Smart insert: what a toolbar button does to the editor's text (app/insert.mjs).
import { describe, expect, test } from 'vitest'
import { asComment, blockAt, smartInsert } from '#root/site/tools/docs-editor/app/insert.mjs'

const fenceFeature = { name: 'Mark lines', fence: 'mark={$n}', example: '```js mark={1}\nx\n```' }
const commentFeature = { name: 'Footnote', comment: { at: 'above' as const, text: '[!ref] «Note.»' }, example: '' }
const endFeature = { name: 'Annotation', comment: { at: 'end' as const, text: '[!annotate] «Note.»' }, example: '' }
const mdxFeature = { name: 'Tabs', mdx: true, example: '<Tabs>«tab»</Tabs>' }

/** smartInsert's edit, for a feature that fits the page: throws if it was refused. */
function inserted(...args: Parameters<typeof smartInsert>) {
    const result = smartInsert(...args)
    if ('error' in result) throw new Error(result.error)
    return result
}

describe('smartInsert', () => {
    test('blockAt finds the code block a line is in, not its closing fence', () => {
        const lines = ['text', '```py', 'x = 1', '```', 'after']
        expect(blockAt(lines, 2)).toMatchObject({ open: 1, lang: 'py' })
        expect(blockAt(lines, 3)).toBeNull()
        expect(blockAt(lines, 4)).toBeNull()
    })

    test('asComment writes a directive in the language\'s comment syntax', () => {
        expect(asComment('py', 'x')).toBe('# x')
        expect(asComment('SQL', 'x')).toBe('-- x')
        expect(asComment('html', 'x')).toBe('<!-- x -->')
        expect(asComment('css', 'x')).toBe('/* x */')
        expect(asComment('ts', 'x')).toBe('// x')
    })

    test('In a code block, a fence feature goes on the opening fence', () => {
        const text = '```js\na\nb\n```\n'
        const at = text.indexOf('b')
        const r = inserted(text, at, at, fenceFeature)
        expect(r).toMatchObject({ text: '```js mark={2}\na\nb\n```\n' })
        // Again on another line adds to the range.
        const again = inserted(r.text, r.text.indexOf('a\n'), r.text.indexOf('a\n'), fenceFeature)
        expect(again).toMatchObject({ text: '```js mark={2, 1}\na\nb\n```\n' })
    })

    test('In a code block, a comment feature goes above the line or at its end, its placeholder selected', () => {
        const text = '```py\n  x = 1\n```'
        const at = text.indexOf('x')
        const above = inserted(text, at, at, commentFeature)
        expect(above.text).toBe('```py\n  # [!ref] Note.\n  x = 1\n```')
        expect(above.text.slice(above.start, above.end)).toBe('Note.')
        const end = inserted(text, at, at, endFeature)
        expect(end.text).toBe('```py\n  x = 1  # [!annotate] Note.\n```')
        expect(end.text.slice(end.start, end.end)).toBe('Note.')
    })

    test('Outside a code block, the example goes on lines of its own', () => {
        const r = inserted('Intro.\nMore.', 6, 6, mdxFeature)
        expect(r.text).toBe('Intro.\n\n<Tabs>tab</Tabs>\n\nMore.')
        expect(r.text.slice(r.start, r.end)).toBe('tab')
    })

    test('A feature that needs .mdx is refused on a .md page', () => {
        expect(smartInsert('', 0, 0, mdxFeature, { mdx: false })).toEqual({ error: 'Tabs needs an .mdx page: switch the page to .mdx first.' })
    })
})
