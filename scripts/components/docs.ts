// Reading a component file's documentation (Decisions/Component Registration): the
// doc comment above its default export, and, as the fallback for param defaults, the
// defaults written in the factory's signature. Syntax only, with TypeScript's parser:
// nothing is imported or run, so this is safe and fast to call from the dev server.
import ts from 'typescript'

/** The tags a component's doc comment may use. Anything else is a mistake. */
export const KNOWN_TAGS = ['param', 'port', 'example', 'behavior', 'note'] as const
export type Tag = typeof KNOWN_TAGS[number]

/** One param, from its `@param` tag, the signature, or both. */
export type ParamDoc = {
    name: string
    /** What the param does, from its tag. Empty when it has no tag. */
    description: string
    /** The default, as written. Undefined for a required param, or one whose default isn't known. */
    default?: string
    /** The default came from the signature, not the tag. */
    inferred: boolean
    /** The tag writes it without brackets: it has no default and must be given. */
    required: boolean
    /** It has an `@param` tag. */
    tagged: boolean
}

/** A component file's documentation, as written. */
export type ComponentDoc = {
    /** Whether the default export has a `/** … *\/` comment at all. */
    hasComment: boolean
    /** The first paragraphs, before any tag. */
    summary: string
    /** Signature order first, then params only a tag names. */
    params: ParamDoc[]
    /** Port meanings, by port name, in tag order. */
    ports: { name: string; description: string }[]
    /** Each `@example`'s text: a circuit-file component entry. */
    examples: string[]
    behavior: string[]
    notes: string[]
    /** Tags that aren't in KNOWN_TAGS, with their `@`. */
    unknownTags: string[]
    /** Whether the file has a default export. */
    hasDefaultExport: boolean
    /**
     * Whether the factory is written in the file as a function, so its signature could be
     * read. False when it's built by a helper call, e.g. `export default gate2(...)`.
     */
    signatureKnown: boolean
}

/** A raw tag: its name and its text (continuation lines included, newlines kept). */
type RawTag = { tag: string; text: string }

/** Splits a `/** … *\/` block into its summary and tags. */
export function parseComment(block: string): { summary: string; tags: RawTag[] } {
    const lines = block
        .replace(/^\/\*\*/, '').replace(/\*\/$/, '')
        .split('\n')
        .map(l => l.replace(/^\s*\* ?/, '').replace(/\s+$/, ''))
    const summary: string[] = []
    const tags: RawTag[] = []
    for (const line of lines) {
        const m = /^@(\w+)(?:\s(.*))?$/.exec(line.trimStart())
        if (m) tags.push({ tag: m[1], text: m[2] ?? '' })
        else if (tags.length) tags[tags.length - 1].text += '\n' + line
        else summary.push(line)
    }
    for (const t of tags) t.text = t.text.trim()
    return { summary: summary.join('\n').trim(), tags }
}

/**
 * Splits an `@param` tag's text: `[name=default] description` (optional, with a
 * default) or `name description` (required). Brackets and braces inside the default
 * are allowed: `[signals={ out: 1 }]`.
 */
export function parseParamTag(text: string): { name: string; default?: string; required: boolean; description: string } {
    if (text.startsWith('[')) {
        let depth = 0, end = -1
        for (let i = 0; i < text.length; i++) {
            const c = text[i]
            if (c === '[' || c === '{' || c === '(') depth++
            else if (c === ']' || c === '}' || c === ')') depth--
            if (depth === 0) { end = i; break }
        }
        const inner = end < 0 ? text.slice(1) : text.slice(1, end)
        const eq = inner.indexOf('=')
        return {
            name: (eq < 0 ? inner : inner.slice(0, eq)).trim(),
            default: eq < 0 ? undefined : inner.slice(eq + 1).trim(),
            required: false,
            description: (end < 0 ? '' : text.slice(end + 1)).trim(),
        }
    }
    const m = /^(\S+)\s*([\s\S]*)$/.exec(text)
    return { name: m?.[1] ?? '', required: true, description: (m?.[2] ?? '').trim() }
}

/** Splits a `@port` tag's text into the port name and its meaning. */
export function parsePortTag(text: string): { name: string; description: string } {
    const m = /^(\S+)\s*([\s\S]*)$/.exec(text)
    return { name: m?.[1] ?? '', description: (m?.[2] ?? '').trim() }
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

/** The factory function a default export is, if it's written as one (not built by a helper call). */
function factoryOf(node: ts.Node): ts.SignatureDeclaration | undefined {
    if (ts.isFunctionDeclaration(node)) return node
    if (ts.isExportAssignment(node)) {
        let e = node.expression
        while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e)) e = e.expression
        if (ts.isArrowFunction(e) || ts.isFunctionExpression(e)) return e
    }
    return undefined
}

/** Names and written defaults of the params destructured in the factory's first parameter. */
function signatureParams(file: ts.SourceFile, factory: ts.SignatureDeclaration | undefined): { name: string; default?: string }[] {
    const first = factory?.parameters[0]
    if (!first || !ts.isObjectBindingPattern(first.name)) return []
    return first.name.elements.map(el => ({
        name: (el.propertyName ?? el.name).getText(file),
        default: el.initializer?.getText(file),
    }))
}

/** Reads the documentation of one component file's source. */
export function readComponentDoc(source: string, fileName = 'component.ts'): ComponentDoc {
    const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    const exp = defaultExport(file)
    const doc: ComponentDoc = {
        hasComment: false, summary: '', params: [], ports: [], examples: [], behavior: [], notes: [],
        unknownTags: [], hasDefaultExport: exp !== undefined, signatureKnown: false,
    }
    if (!exp) return doc

    const comments = ts.getLeadingCommentRanges(source, exp.getFullStart()) ?? []
    const block = comments.map(r => source.slice(r.pos, r.end)).filter(c => c.startsWith('/**')).at(-1)
    const { summary, tags } = block ? parseComment(block) : { summary: '', tags: [] }
    doc.hasComment = block !== undefined
    doc.summary = summary

    const tagged = new Map<string, ReturnType<typeof parseParamTag>>()
    for (const { tag, text } of tags) {
        switch (tag) {
            case 'param': { const p = parseParamTag(text); tagged.set(p.name, p); break }
            case 'port': doc.ports.push(parsePortTag(text)); break
            case 'example': doc.examples.push(text); break
            case 'behavior': doc.behavior.push(text); break
            case 'note': doc.notes.push(text); break
            default: doc.unknownTags.push(`@${tag}`)
        }
    }

    const factory = factoryOf(exp)
    doc.signatureKnown = factory !== undefined
    const fromSignature = signatureParams(file, factory)
    const names = [...fromSignature.map(p => p.name), ...[...tagged.keys()].filter(n => !fromSignature.some(p => p.name === n))]
    doc.params = names.map(name => {
        const tag = tagged.get(name)
        const sig = fromSignature.find(p => p.name === name)
        const tagDefault = tag?.default
        return {
            name,
            description: tag?.description ?? '',
            default: tagDefault ?? sig?.default,
            inferred: tagDefault === undefined && sig?.default !== undefined,
            required: tag?.required ?? false,
            tagged: tag !== undefined,
        }
    })
    return doc
}
