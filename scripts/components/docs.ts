// Reading the doc comment above a component file's default export (Decisions/Component
// Registration): its examples, behavior and notes. The summary, params and port meanings are
// data in the file itself (src/sim/component.ts). Syntax only, with TypeScript's parser:
// nothing is imported or run.
import ts from 'typescript'

/** A component file's doc comment, as written. */
export type ComponentDoc = {
    /** Each `@example`'s text: a circuit-file component entry. */
    examples: string[]
    behavior: string[]
    notes: string[]
    /** Text before the first tag. It belongs in the component's `summary`, so it's a mistake here. */
    strayText: string
    /** Tags other than @example, @behavior and @note, with their `@`. */
    unknownTags: string[]
}

/** A raw tag: its name and its text (continuation lines included, newlines kept). */
type RawTag = { tag: string; text: string }

/** Splits a `/** … *\/` block into the text before any tag, and its tags. */
export function parseComment(block: string): { leadingText: string; tags: RawTag[] } {
    const lines = block
        .replace(/^\/\*\*/, '').replace(/\*\/$/, '')
        .split('\n')
        .map(l => l.replace(/^\s*\* ?/, '').replace(/\s+$/, ''))
    const leadingText: string[] = []
    const tags: RawTag[] = []
    for (const line of lines) {
        const m = /^@(\w+)(?:\s(.*))?$/.exec(line.trimStart())
        if (m) tags.push({ tag: m[1], text: m[2] ?? '' })
        else if (tags.length) tags[tags.length - 1].text += '\n' + line
        else leadingText.push(line)
    }
    for (const t of tags) t.text = t.text.trim()
    return { leadingText: leadingText.join('\n').trim(), tags }
}

/** The default export: `export default <expr>` or `export default function …`. */
function defaultExport(file: ts.SourceFile): ts.Node | undefined {
    for (const s of file.statements) {
        if (ts.isExportAssignment(s) && !s.isExportEquals) return s
        if (ts.isFunctionDeclaration(s) && s.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)
            && s.modifiers.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)) return s
    }
    return undefined
}

/** Reads the doc comment of one component file's source. */
export function readComponentDoc(source: string, fileName = 'component.ts'): ComponentDoc {
    const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    const doc: ComponentDoc = { examples: [], behavior: [], notes: [], strayText: '', unknownTags: [] }
    const exp = defaultExport(file)
    if (!exp) return doc

    const comments = ts.getLeadingCommentRanges(source, exp.getFullStart()) ?? []
    const block = comments.map(r => source.slice(r.pos, r.end)).filter(c => c.startsWith('/**')).at(-1)
    if (!block) return doc
    const { leadingText, tags } = parseComment(block)
    doc.strayText = leadingText
    // The tags a component's doc comment may use; anything else is a mistake, kept in unknownTags.
    for (const { tag, text } of tags) {
        switch (tag) {
            case 'example': doc.examples.push(text); break
            case 'behavior': doc.behavior.push(text); break
            case 'note': doc.notes.push(text); break
            default: doc.unknownTags.push(`@${tag}`)
        }
    }
    return doc
}
