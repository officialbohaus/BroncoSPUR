// The Glossary's terms, read from Glossary.md, the one place they're written.
//
// - glossaryCards: on the Glossary page, each entry (**Term**:, its definition, _Avoid_: …)
//   renders as a card whose id is the term's slug, so other pages can link to Glossary.md#cycle.
// - readGlossary: term slug → name and definition, for the hover card on links to a term
//   (docs-links.mjs attaches it; public/glossary-hover.js shows it).
import { defineMdastPlugin } from 'satteri'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { slug } from 'github-slugger'

/** The Glossary page's path inside the docs folder. */
export const GLOSSARY = 'Glossary.md'

// An entry is one paragraph: **Term**: on its own line, then the definition, then _Avoid_: ….
const ENTRY = /^\*\*(.+?)\*\*:\n([\s\S]*?)(?:\n_Avoid_:[\s\S]*)?$/

/** Markdown inline marks dropped, links reduced to their text: the definition as the card shows it. */
const plain = (md) => md
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|\*|_|`)/g, '')
    .replace(/\s*\n\s*/g, ' ')
    .trim()

/** Term slug → { name, definition } from the Glossary's source. */
export function readGlossary(file) {
    const terms = new Map()
    for (const para of readFileSync(file, 'utf8').split(/\n{2,}/)) {
        const m = para.match(ENTRY)
        if (m) terms.set(slug(m[1]), { name: m[1], definition: plain(m[2]) })
    }
    return terms
}

/** The Glossary page's entries as cards: name, definition, and the Avoid line on its own. */
export function glossaryCards({ docsDir }) {
    const page = resolve(docsDir, GLOSSARY)
    return ({ fileURL }) => fileURL && fileURLToPath(fileURL) === page ? cards() : null
}

const cards = () => defineMdastPlugin({
    name: 'glossary-cards',
    paragraph(node, ctx) {
        const [first, second] = node.children
        if (first?.type !== 'strong' || second?.type !== 'text' || !/^:\s*\n/.test(second.value)) return
        const name = first.children.map(c => c.value ?? '').join('')
        const rest = [{ ...second, value: second.value.replace(/^:\s*\n/, '') }, ...node.children.slice(2)]
        // The Avoid line starts at the _Avoid_ emphasis; the soft break before it is dropped.
        const at = rest.findIndex(c => c.type === 'emphasis' && c.children?.[0]?.value === 'Avoid')
        const definition = at < 0 ? rest : rest.slice(0, at)
        const last = definition.at(-1)
        if (last?.type === 'text') definition[definition.length - 1] = { ...last, value: last.value.replace(/\s+$/, '') }
        const block = (cls, children, hName = 'p') => ({ type: 'glossaryPart', data: { hName, hProperties: { className: [cls] } }, children })
        ctx.replaceNode(node, {
            type: 'glossaryTerm',
            data: { hName: 'div', hProperties: { id: slug(name), className: ['glossary-term'] } },
            children: [
                block('glossary-term-name', first.children),
                block('glossary-term-definition', definition),
                ...(at < 0 ? [] : [block('glossary-term-avoid', rest.slice(at))]),
            ],
        })
    },
})
