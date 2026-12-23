import { ESLint } from 'eslint'
import { describe, expect, test } from 'vitest'
import { documentOf } from '#src/session/document.ts'
import { Session } from '#src/session/session.ts'
import { mips } from '#src/templates/mips.ts'
import { demo } from '#src/templates/programs.ts'
import { currentCycle } from './currentCycle.ts'

const CYCLE_CAP = 100

/** What the import check says about `code`, as if it were the file at `filePath`. */
async function importErrors(filePath: string, code: string): Promise<string[]> {
    const [result] = await new ESLint().lintText(code, { filePath })
    return result.messages.filter(m => m.ruleId === 'no-restricted-imports').map(m => m.message)
}

// Story #146. "The app is unchanged" is checked in the running app: browser tests wait for Playwright (#43).
describe('The Session is its own layer', () => {
    // That nothing here comes from the UI or React is lint's to check: this file is under the rule too.
    test('The Session runs without a screen', () => {
        const session = new Session(documentOf(mips, demo))
        const start = currentCycle(session.view)
        while (session.canStep) {
            if (currentCycle(session.view).number >= CYCLE_CAP) throw new Error('never ended')
            session.step()
        }
        expect(currentCycle(session.view).number).toBe(8)
        session.back()
        expect(currentCycle(session.view).number).toBe(7)
        session.reset()
        expect(currentCycle(session.view).number).toBe(0)
        expect([...currentCycle(session.view).values]).toEqual([...start.values])
    })

    test('An import in the wrong direction', async () => {
        const errors = await importErrors('src/session/example.ts', "import '../ui/shared/format.ts'\nimport '#src/sim/bits.ts'\n")
        expect(errors).toHaveLength(1)
        expect(errors[0]).toContain('../ui/shared/format.ts')
    })

    test.each([
        ['src/session/example.ts', '#src/ui/shared/format.ts'],
        ['src/session/example.ts', '#src/App.tsx'],
        ['src/session/example.ts', '#src/main.tsx'],
        ['src/session/example.ts', 'react'],
        ['src/session/example.ts', 'lucide-react'],
        ['src/session/example.ts', 'libavoid-js'],
        ['test/session/example.ts', '#src/ui/shared/format.ts'],
        ['src/sim/example.ts', '../session/session.ts'],
        ['src/sim/example.ts', '#src/ui/shared/format.ts'],
        ['src/templates/example.ts', '#src/session/session.ts'],
    ])('%s cannot import %s', async (file, target) => {
        expect(await importErrors(file, `import '${target}'\n`)).toHaveLength(1)
    })

    test('the UI can import from both layers', async () => {
        const code = "import '#src/session/session.ts'\nimport '#src/sim/cycle.ts'\nimport 'react'\n"
        expect(await importErrors('src/ui/example.ts', code)).toEqual([])
    })
})
