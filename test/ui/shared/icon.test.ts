import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Icon, type IconName } from '#src/ui/shared/Icon.tsx'
import { registry } from '#src/ui/canvas/registry.ts'

// Rendered to markup, so no DOM is needed.
const draw = (name: IconName, size?: string) => renderToStaticMarkup(createElement(Icon, { name, size }))

// Every name the UI uses: the toolbar, menus and strip, plus each card icon in the registry.
const UI: IconName[] = ['back', 'step', 'reset', 'undo', 'redo', 'chevron', 'file', 'download', 'upload', 'library', 'wire', 'cpu']
const used = [...new Set([...UI, ...Object.values(registry).flatMap(v => v.icon ? [v.icon] : [])])]

describe('Icon', () => {
    test.each(used)('%s draws a decorative line icon in the text color at 1.7px', name => {
        const svg = draw(name)
        expect(svg).toMatch(/^<svg /)
        expect(svg).toContain('stroke="currentColor"')
        expect(svg).toContain('stroke-width="1.7"')
        expect(svg).toContain('aria-hidden="true"')
        expect(svg).toMatch(/<(path|rect|circle)/)
    })

    test('is 1rem by default and takes any CSS size', () => {
        expect(draw('step')).toContain('width="1rem" height="1rem"')
        expect(draw('chevron', '0.75rem')).toContain('width="0.75rem" height="0.75rem"')
    })

    test('draws the hand-drawn ALU outline', () => {
        expect(draw('alu')).toContain('d="M5 3l14 6v6L5 21v-7l3-2-3-2Z"')
    })

    test('Back and Step never draw like Undo and Redo', () => {
        const [back, step, undo, redo] = (['back', 'step', 'undo', 'redo'] as const).map(n => draw(n))
        expect(new Set([back, step, undo, redo]).size).toBe(4)
        expect(back).toContain('lucide-skip-back')
        expect(undo).toContain('lucide-undo-2')
    })
})
