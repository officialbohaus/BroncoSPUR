import { describe, expect, test } from 'vitest'
import { parseComment, readComponentDoc } from '#root/scripts/components/docs.ts'

describe('parseComment', () => {
    test('the text before any tag, then the tags, with continuation lines and newlines kept', () => {
        const { leadingText, tags } = parseComment(`/**
         * Line one.
         * Line two.
         *
         * @port a first
         *   continued
         * @example { id: 'x',
         *   type: 'Adder' }
         */`)
        expect(leadingText).toBe('Line one.\nLine two.')
        expect(tags).toEqual([
            { tag: 'port', text: 'a first\n  continued' },
            { tag: 'example', text: "{ id: 'x',\n  type: 'Adder' }" },
        ])
    })

    test('a comment that starts with a tag has no leading text', () => {
        expect(parseComment('/** @note One. */')).toEqual({ leadingText: '', tags: [{ tag: 'note', text: 'One.' }] })
    })
})

describe('readComponentDoc', () => {
    const src = (comment: string) => `import x from 'y'\n${comment}\nexport default component({})\n`

    test('reads examples, behavior and notes', () => {
        const doc = readComponentDoc(src("/**\n * @example { id: 'x' }\n * @behavior Counts.\n * @note One.\n * @note Two.\n */"))
        expect(doc).toEqual({ examples: ["{ id: 'x' }"], behavior: ['Counts.'], notes: ['One.', 'Two.'], strayText: '', unknownTags: [] })
    })

    test('unknown tags, and text before the first tag, are reported, not dropped', () => {
        const doc = readComponentDoc(src('/**\n * Adds.\n * @param [width=32] Width.\n */'))
        expect(doc).toMatchObject({ strayText: 'Adds.', unknownTags: ['@param'] })
    })

    test('no comment, and no default export', () => {
        const none = { examples: [], behavior: [], notes: [], strayText: '', unknownTags: [] }
        expect(readComponentDoc(src('// plain'))).toEqual(none)
        expect(readComponentDoc('/** @note x */\nexport const x = 1\n')).toEqual(none)
    })
})
