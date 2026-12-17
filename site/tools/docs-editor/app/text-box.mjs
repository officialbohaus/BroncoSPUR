// The text editor behind one interface, so the page's script doesn't depend on which one it is:
//   get text, selection: [start, end], set(text) (a new document, undo cleared),
//   replace(text, start, end) (an edit, undoable), goTo(line), focus(), onChange(fn)
// This one is CodeMirror 6: Markdown with each code block highlighted in its own language,
// line numbers, find and replace (⌘F), wrapped lines, and the system's light or dark look.
import { EditorView, basicSetup } from 'codemirror'
import { Compartment, EditorState } from '@codemirror/state'
import { keymap, placeholder } from '@codemirror/view'
import { indentUnit } from '@codemirror/language'
import { markdown } from '@codemirror/lang-markdown'
import { languages } from '@codemirror/language-data'
import { oneDark } from '@codemirror/theme-one-dark'

const FOUR = '    '

// The editor fills its pane and uses the page's monospace font; one-dark brings its own colours.
const base = EditorView.theme({
    '&': { height: '100%', fontSize: '13px' },
    '.cm-scroller': { fontFamily: 'ui-monospace, Menlo, monospace', lineHeight: '1.5' },
    '.cm-content': { padding: '12px 0' },
    '&.cm-focused': { outline: 'none' },
})
const light = EditorView.theme({ '&': { backgroundColor: 'var(--soft)' }, '.cm-gutters': { backgroundColor: 'var(--soft)' } })

/**
 * @param {HTMLElement} parent Where the editor goes.
 * @param {{ hint?: string }} [options] hint: the placeholder shown while it's empty.
 */
export function textBox(parent, { hint = '' } = {}) {
    const listeners = new Set()
    const look = new Compartment()
    const dark = matchMedia('(prefers-color-scheme: dark)')
    const theme = () => dark.matches ? oneDark : light

    const extensions = () => [
        basicSetup,
        markdown({ codeLanguages: languages }),
        EditorView.lineWrapping,
        indentUnit.of(FOUR),
        EditorState.tabSize.of(4),
        // Tab types four spaces, as the docs indent; Esc then Tab still moves focus on.
        keymap.of([{ key: 'Tab', run: (v) => { v.dispatch(v.state.replaceSelection(FOUR), { scrollIntoView: true, userEvent: 'input' }); return true } }]),
        placeholder(hint),
        base,
        look.of(theme()),
        EditorView.updateListener.of((u) => {
            if (!u.docChanged) return
            const text = u.state.doc.toString()
            for (const fn of listeners) fn(text)
        }),
    ]
    const view = new EditorView({ parent, state: EditorState.create({ extensions: extensions() }) })
    dark.addEventListener('change', () => view.dispatch({ effects: look.reconfigure(theme()) }))

    return {
        get text() { return view.state.doc.toString() },
        get selection() { const r = view.state.selection.main; return [r.from, r.to] },
        // A new state, so Undo can't step back into the previous page.
        set(text) {
            view.setState(EditorState.create({ doc: text, extensions: extensions() }))
            view.scrollDOM.scrollTop = 0
        },
        // Changes only the part that differs, so Undo takes back just the insert.
        replace(next, start, end) {
            const old = view.state.doc.toString()
            let a = 0
            while (a < old.length && a < next.length && old[a] === next[a]) a++
            let b = 0
            while (b < old.length - a && b < next.length - a && old[old.length - 1 - b] === next[next.length - 1 - b]) b++
            view.dispatch({
                changes: { from: a, to: old.length - b, insert: next.slice(a, next.length - b) },
                selection: { anchor: start, head: end },
                scrollIntoView: true,
                userEvent: 'input',
            })
            view.focus()
        },
        /** Puts the cursor at the start of a line (from 1) and scrolls it into view. */
        goTo(line) {
            const at = view.state.doc.line(Math.min(Math.max(line, 1), view.state.doc.lines)).from
            view.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: 'center' }) })
            view.focus()
        },
        focus: () => view.focus(),
        onChange: (fn) => listeners.add(fn),
    }
}
