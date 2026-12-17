// The links in a docs page's text, and how a rename moves them (shared/links.mjs).
import { describe, expect, test } from 'vitest'
import { brokenLinks, closesFence, findLinks, moved, relinkText, resolveLink } from '#root/site/tools/docs-editor/shared/links.mjs'

describe('links', () => {
    test('findLinks finds inline links and definitions, not links in code', () => {
        const text = 'See [a](A.md) and `[b](B.md)`.\n\n```md\n[c](C.md)\n```\n[d]: <D.md>\n'
        expect(findLinks(text).map((l) => [l.url, l.line])).toEqual([['A.md', 1], ['D.md', 6]])
        const [a] = findLinks(text)
        expect(text.slice(a.start, a.end)).toBe('A.md')
    })

    test('A fence closes only on the same character, at least as long, with nothing after', () => {
        expect(closesFence('```', '```', '')).toBe(true)
        expect(closesFence('```', '````', '  ')).toBe(true)
        expect(closesFence('````', '```', '')).toBe(false)
        expect(closesFence('```', '~~~', '')).toBe(false)
        expect(closesFence('```', '```', 'js')).toBe(false)
    })

    test('resolveLink resolves a relative link from its page, and skips web and absolute links', () => {
        expect(resolveLink('Code/A.md', '../Concepts/My%20Page.md#top')).toEqual({ path: 'Concepts/My Page.md', hash: 'top' })
        expect(resolveLink('Code/A.md', 'B.md')).toEqual({ path: 'Code/B.md', hash: null })
        expect(resolveLink('Code/A.md', 'https://example.com/x.md')).toBeNull()
        expect(resolveLink('Code/A.md', '/BroncoSPUR/docs/')).toBeNull()
        expect(resolveLink('Code/A.md', '#top')).toBeNull()
    })

    test('moved follows a page or folder rename, and leaves other paths alone', () => {
        const rename = { from: 'Code', to: 'Source' }
        expect(moved(rename, 'Code')).toBe('Source')
        expect(moved(rename, 'Code/A.md')).toBe('Source/A.md')
        expect(moved(rename, 'Codex/A.md')).toBeNull()
    })

    test('relinkText points links at the new name, keeping anchors and untouched links', () => {
        const rename = { from: 'Code/Testing.md', to: 'Code/My Tests.md' }
        expect(relinkText('[t](Code/Testing.md#run) [v](Vision.md)', 'Index.md', rename)).toBe('[t](Code/My%20Tests.md#run) [v](Vision.md)')
        // The renamed page's own links are fixed from where it now is.
        expect(relinkText('[v](../Vision.md)', 'Guides/A.md', { from: 'Code', to: 'Guides' })).toBe('[v](../Vision.md)')
    })

    test('brokenLinks lists links to docs pages that do not exist', () => {
        const exists = (p: string) => p === 'Code/A.md'
        expect(brokenLinks('[a](A.md)\n[b](B.md#x)\n[w](https://x.org/B.md)\n[img](a.png)\n', 'Code/Here.md', exists))
            .toEqual([{ line: 2, target: 'B.md#x' }])
    })
})
