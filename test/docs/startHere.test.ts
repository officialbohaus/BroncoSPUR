import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { describe as describePorts } from '#src/sim/library.ts'
import type { ComponentDef } from '#src/sim/types.ts'
import { stub } from '#src/templates/stub.ts'
import { portsOf, type Visual } from '#src/ui/canvas/registry.ts'
import { template } from '../../scripts/new-component.ts'

// Start here's answers are fenced blocks titled with the file they belong in; these tests
// check them against the code, so the page can't drift from the codebase (#97).
const PAGE = readFileSync(new URL('../../site/src/content/docs/Start Here.md', import.meta.url), 'utf8')

/** The body of the page's code block titled `title`. */
function answer(title: string): string {
    for (const [, meta, body] of PAGE.matchAll(/^```\w*([^\n]*)\n([\s\S]*?)^```/gm))
        if (meta.includes(`title="${title}"`)) return body
    throw new Error(`Start here has no code block titled "${title}"`)
}

/** The page's section under the `##` heading that contains `name`. */
function section(name: string): string {
    const parts = PAGE.split(/^## /m)
    const found = parts.find((p) => p.split('\n')[0].includes(name))
    if (!found) throw new Error(`Start here has no "## …${name}…" heading`)
    return found
}

/** One object literal from a line of an answer, such as `{ id: 'inc', type: 'Increment' },`. */
const literal = (line: string): any => new Function(`return (${line.trim().replace(/,$/, '')})`)()

/** The answer's lines with the doc comment and blank lines left out. */
const code = (src: string) => src.split('\n').filter((l) => l.trim() && !/^\s*(\/\*\*|\*)/.test(l))

const INCREMENT = 'src/sim/components/Arithmetic/Increment.ts'

// A temp folder inside the repo (node_modules is ignored), so the answer's #src imports resolve.
const CACHE = fileURLToPath(new URL('../../node_modules/.cache/start-here/', import.meta.url))

async function incrementAnswer(): Promise<(params?: { width?: number }) => ComponentDef> {
    mkdirSync(CACHE, { recursive: true })
    const file = join(mkdtempSync(CACHE), 'Increment.ts')
    writeFileSync(file, answer(INCREMENT))
    return (await import(/* @vite-ignore */ file)).default
}

describe('Start here', () => {
    test('Reading order', () => {
        const tryIt = PAGE.indexOf('## ' + section('Try the app').split('\n')[0])
        const read = section('Read')
        expect(tryIt).toBeGreaterThan(-1)
        expect(tryIt).toBeLessThan(PAGE.indexOf(read))
        expect(section('Try the app')).toContain('PC incrementer')

        const items = read.split('\n').filter((l) => /^\d+\. /.test(l))
        const links = items.map((l) => l.match(/\]\(([^)]+)\)/)?.[1])
        expect(links).toEqual(['Vision.md', 'Code/Overview.mdx', 'Concepts/Components.mdx'])
        // Each page comes with a reason: text after the link.
        for (const item of items) expect(item.replace(/^.*?\]\([^)]+\)\**/, '').length).toBeGreaterThan(10)
    })

    test('Practice component', async () => {
        // The answer does what the page says: adds one, kept to width bits.
        const increment = await incrementAnswer()
        const def = increment()
        expect(def.evaluate({ in: 0 }, undefined)).toEqual({ out: 1 })
        expect(def.evaluate({ in: 0xffffffff }, undefined)).toEqual({ out: 0 })
        expect(increment({ width: 4 }).evaluate({ in: 15 }, undefined)).toEqual({ out: 0 })

        // It's the scaffold with only the doc comment, evaluate and an added import changed.
        const scaffold = code(template('Increment'))
        expect(answer(INCREMENT)).not.toContain('TODO')
        for (const line of scaffold.filter((l) => l.startsWith('import '))) expect(answer(INCREMENT)).toContain(line)
        const changed = (l: string) => l.startsWith('import ') || l.trim().startsWith('evaluate:')
        expect(code(answer(INCREMENT)).filter((l) => !changed(l))).toEqual(scaffold.filter((l) => !changed(l)))

        // Its registry entry places exactly its ports.
        const entryLine = answer('src/ui/canvas/registry.ts').split('\n').find((l) => l.trim().startsWith('Increment:'))!
        const visual: Visual = literal(`{ ${entryLine} }`).Increment
        const ports = [...def.inputs, ...def.outputs].map((p) => p.name).sort()
        expect(Object.values(portsOf(visual)).flat().sort()).toEqual(ports)

        // Its place in the stub: a new id, fed from a real output, with a layout entry.
        const lines = answer('src/templates/stub.ts').split('\n')
        const component = literal(lines.find((l) => l.includes("type: 'Increment'"))!)
        const wire = literal(lines.find((l) => l.includes('from:'))!)
        const node = literal(lines.find((l) => l.trim().startsWith(`${component.id}:`))!.replace(/^\s*\w+:\s*/, ''))
        expect(stub.components.map((c) => c.id)).not.toContain(component.id)
        const [fromId, fromPort] = wire.from.split('.')
        const source = stub.components.find((c) => c.id === fromId)!
        expect(describePorts(source.type, source.params).outputs.map((p) => p.name)).toContain(fromPort)
        expect(wire.to).toBe(`${component.id}.in`)
        expect(node.id).toBe(component.id)
    })
})
