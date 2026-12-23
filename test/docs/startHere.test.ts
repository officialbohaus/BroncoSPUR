import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, test } from 'vitest'
import { describe as describePorts, library } from '#src/sim/library.ts'
import type { ComponentFactory, NumberParam } from '#src/sim/component.ts'
import { stub } from '#src/templates/stub.ts'
import { portsOf, type Visual } from '#src/ui/canvas/registry.ts'
import { template } from '#root/scripts/new-component.ts'

// Start here's answers are fenced blocks titled with the file they belong in; these tests
// check them against the code, so the page can't drift from the codebase (#97).
const PAGE = readFileSync(new URL('../../site/src/content/docs/Start Here.md', import.meta.url), 'utf8')

/** The body of the page's code block titled `title`. */
function answer(title: string): string {
    for (const [, meta, body] of PAGE.matchAll(/^```\w*([^\n]*)\n([\s\S]*?)^```/gm))
        if (meta.includes(`title="${title}"`)) return body
    throw new Error(`Start here has no code block titled "${title}"`)
}

/** The page's section under the `##` heading that contains `name`: where its heading starts, and its text. */
function section(name: string): { at: number; text: string } {
    for (const m of PAGE.matchAll(/^## (.*)\n[\s\S]*?(?=^## |(?![\s\S]))/gm))
        if (m[1].includes(name)) return { at: m.index, text: m[0] }
    throw new Error(`Start here has no "## …${name}…" heading`)
}

/** The first line of `lines` that starts with `prefix` once indentation is trimmed. */
function lineStarting(lines: string[], prefix: string, where: string): string {
    const found = lines.find((l) => l.trim().startsWith(prefix))
    if (found === undefined) throw new Error(`Start here's ${where} answer has no line starting "${prefix}"`)
    return found
}

/** One object literal from a line of an answer, such as `{ id: 'inc', type: 'Increment' },`. */
// The page's snippets are object literals, so evaluating them compares their meaning, not their spacing.
const literal = (line: string): any => new Function(`return (${line.trim().replace(/,$/, '')})`)()

/** The answer's lines with the doc comment and blank lines left out. */
const withoutDocComment = (src: string) => src.split('\n').filter((l) => l.trim() && !/^\s*(\/\*\*|\*)/.test(l))

const INCREMENT = 'src/sim/components/Arithmetic/Increment.ts'
const INCREMENT_TEST = 'test/sim/increment.test.ts'

// A temp folder inside the repo (node_modules is ignored), so the answer's #src imports resolve.
const CACHE = fileURLToPath(new URL('../../node_modules/.cache/start-here/', import.meta.url))
const made: string[] = []
afterAll(() => {
    for (const dir of made) rmSync(dir, { recursive: true })
})

const importLine = `from '#src/${INCREMENT.replace(/^src\//, '')}'`
if (!answer(INCREMENT_TEST).includes(importLine))
    throw new Error(`Start here's ${INCREMENT_TEST} answer has no import ${importLine} to point at the saved Increment`)
// The page's Increment and its test answer, saved side by side so the test imports this Increment.
mkdirSync(CACHE, { recursive: true })
const dir = mkdtempSync(CACHE)
made.push(dir)
writeFileSync(join(dir, 'Increment.ts'), answer(INCREMENT))
writeFileSync(join(dir, 'increment.test.ts'), answer(INCREMENT_TEST).replace(importLine, `from './Increment.ts'`))
const increment: ComponentFactory<{ width: NumberParam }> = (await import(/* @vite-ignore */ join(dir, 'Increment.ts'))).default

// A reader who did the exercise already has the real Increment in the library; leave theirs alone.
const registered = !('Increment' in library)
if (registered) library.Increment = increment
afterAll(() => {
    if (registered) delete library.Increment
})
// Runs the page's test answer as part of this file: its Simulator case needs Increment in the library.
await import(/* @vite-ignore */ join(dir, 'increment.test.ts'))

describe('Start here: a first-hour path for new contributors', () => {
    test('Reading order', () => {
        const tryAt = section('Try the app')
        const read = section('Read')
        expect(tryAt.at).toBeLessThan(read.at)
        expect(tryAt.text).toContain('PC incrementer')

        const items = read.text.split('\n').filter((l) => /^\d+\. /.test(l))
        const links = items.map((l) => l.match(/\]\(([^)]+)\)/)?.[1])
        expect(links).toEqual(['Vision.md', 'Code/Overview.mdx', 'Concepts/Components.mdx'])
        // Each page comes with a reason: text after the link.
        for (const item of items) expect(item.replace(/^.*?\]\([^)]+\)\**/, '').length).toBeGreaterThan(10)
    })

    test('Practice component', async () => {
        // The answer does what the page says: adds one, kept to width bits.
        const def = increment()
        expect(def.evaluate({ in: 0 }, undefined)).toEqual({ out: 1 })
        expect(def.evaluate({ in: 0xffffffff }, undefined)).toEqual({ out: 0 })
        expect(increment({ width: 4 }).evaluate({ in: 15 }, undefined)).toEqual({ out: 0 })

        // It's the scaffold with only the descriptions, evaluate and an added import changed.
        const scaffold = withoutDocComment(template('Increment'))
        expect(answer(INCREMENT)).not.toContain('TODO')
        for (const line of scaffold.filter((l) => l.startsWith('import '))) expect(answer(INCREMENT)).toContain(line)
        const changed = (l: string) => l.startsWith('import ') || l.trim().startsWith('evaluate:')
        // A description is the first text on the line of a summary, a param or a port.
        const described = (l: string) => l.replace(/(summary: |about: |width\()'[^']*'/, "$1''")
        expect(withoutDocComment(answer(INCREMENT)).filter((l) => !changed(l)).map(described)).toEqual(scaffold.filter((l) => !changed(l)).map(described))

        // Its registry entry places exactly its ports.
        const entryLine = lineStarting(answer('src/ui/canvas/registry.ts').split('\n'), 'Increment:', 'registry')
        const visual: Visual = literal(`{ ${entryLine} }`).Increment
        const ports = [...def.inputs, ...def.outputs].map((p) => p.name).sort()
        expect(Object.values(portsOf(visual)).flat().sort()).toEqual(ports)

        // Its place in the stub: an id no other type uses, fed from a real output, with a layout entry.
        const lines = answer('src/templates/stub.ts').split('\n')
        const component = literal(lineStarting(lines, '{ id:', 'stub'))
        const wire = literal(lineStarting(lines, '{ from:', 'stub'))
        const node = literal(lineStarting(lines, `${component.id}:`, 'stub').replace(/^\s*\w+:\s*/, ''))
        expect(component.type).toBe('Increment')
        // A reader who did step 6 already has this Increment in the stub, so only another type clashes.
        expect(stub.components.filter((c) => c.id === component.id && c.type !== 'Increment')).toEqual([])
        const [fromId, fromPort] = wire.from.split('.')
        const source = stub.components.find((c) => c.id === fromId)
        if (!source) throw new Error(`The stub has no component "${fromId}" for the wire from ${wire.from}`)
        expect(describePorts(source.type, source.params).outputs.map((p) => p.name)).toContain(fromPort)
        const [toId, toPort] = wire.to.split('.')
        expect(toId).toBe(component.id)
        expect(def.inputs.map((p) => p.name)).toContain(toPort)
        expect(node.id).toBe(component.id)
    })
})
