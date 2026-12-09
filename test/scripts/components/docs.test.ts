import { describe, expect, test } from 'vitest'
import { parseComment, parseParamTag, readComponentDoc } from '#root/scripts/components/docs.ts'

describe('parseParamTag', () => {
    test('an optional param with its default in brackets', () => {
        expect(parseParamTag('[hi=width - 1] Highest bit sliced.')).toEqual({ name: 'hi', default: 'width - 1', required: false, description: 'Highest bit sliced.' })
    })
    test('a default with braces and brackets inside', () => {
        expect(parseParamTag('[signals={ out: [1] }] Each signal.')).toMatchObject({ name: 'signals', default: '{ out: [1] }' })
    })
    test('no brackets: required, with no default', () => {
        expect(parseParamTag('value The value.')).toEqual({ name: 'value', required: true, description: 'The value.' })
    })
    test('brackets without a default: optional, default unknown', () => {
        expect(parseParamTag('[table] The table.')).toEqual({ name: 'table', default: undefined, required: false, description: 'The table.' })
    })
})

describe('parseComment', () => {
    test('summary first, then tags, with continuation lines and newlines kept', () => {
        const { summary, tags } = parseComment(`/**
         * Line one.
         * Line two.
         *
         * @port a first
         *   continued
         * @example { id: 'x',
         *   type: 'Adder' }
         */`)
        expect(summary).toBe('Line one.\nLine two.')
        expect(tags).toEqual([
            { tag: 'port', text: 'a first\n  continued' },
            { tag: 'example', text: "{ id: 'x',\n  type: 'Adder' }" },
        ])
    })
})

describe('readComponentDoc', () => {
    const src = (comment: string, factory = "({ width = 32, hi = width - 1 } = {}) => ({})") => `import x from 'y'\n${comment}\nexport default ${factory}\n`

    test('tags win; the signature fills in defaults the tags leave out, marked inferred', () => {
        const doc = readComponentDoc(src('/**\n * Sum.\n * @param [width=16] Width.\n * @param hi Top.\n */'))
        expect(doc.summary).toBe('Sum.')
        expect(doc.params).toEqual([
            { name: 'width', description: 'Width.', default: '16', inferred: false, required: false, tagged: true },
            { name: 'hi', description: 'Top.', default: 'width - 1', inferred: true, required: true, tagged: true },
        ])
    })

    test('an untagged param is still listed, from the signature', () => {
        const doc = readComponentDoc(src('/** Sum. */'))
        expect(doc.params.map(p => [p.name, p.default, p.tagged, p.inferred])).toEqual([['width', '32', false, true], ['hi', 'width - 1', false, true]])
        expect(doc.signatureKnown).toBe(true)
    })

    test('a factory built by a helper: params come from tags only', () => {
        const doc = readComponentDoc(src('/**\n * AND.\n * @param [width=32] Width.\n */', 'gate2((a, b) => a & b)'))
        expect(doc.signatureKnown).toBe(false)
        expect(doc.params.map(p => p.name)).toEqual(['width'])
    })

    test('unknown tags are reported, not dropped', () => {
        expect(readComponentDoc(src('/**\n * X.\n * @prot a typo\n */')).unknownTags).toEqual(['@prot'])
    })

    test('no comment, and no default export', () => {
        expect(readComponentDoc(src('// plain')).hasComment).toBe(false)
        expect(readComponentDoc('export const x = 1\n').hasDefaultExport).toBe(false)
    })
})
