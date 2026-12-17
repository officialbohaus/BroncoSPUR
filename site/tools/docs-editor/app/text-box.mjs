// The text editor behind one interface, so the page's script doesn't depend on which one it is:
//   get text, selection: [start, end], set(text) (a new document, undo cleared),
//   replace(text, start, end) (an edit, undoable), goTo(line), focus(), onChange(fn)
// This one is a plain <textarea>.

export function textBox(textarea) {
    const listeners = new Set()
    textarea.addEventListener('input', () => { for (const fn of listeners) fn(textarea.value) })
    textarea.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab' || e.metaKey || e.ctrlKey || e.altKey) return
        e.preventDefault()
        document.execCommand('insertText', false, '    ')
    })
    return {
        get text() { return textarea.value },
        get selection() { return [textarea.selectionStart, textarea.selectionEnd] },
        set(text) {
            textarea.value = text
            textarea.setSelectionRange(0, 0)
            textarea.scrollTop = 0
        },
        // Changes only the part that differs, through the browser's editing, so Undo still works.
        replace(next, start, end) {
            const old = textarea.value
            let a = 0
            while (a < old.length && a < next.length && old[a] === next[a]) a++
            let b = 0
            while (b < old.length - a && b < next.length - a && old[old.length - 1 - b] === next[next.length - 1 - b]) b++
            textarea.focus()
            textarea.setSelectionRange(a, old.length - b)
            if (!document.execCommand('insertText', false, next.slice(a, next.length - b))) {
                textarea.value = next
                textarea.dispatchEvent(new Event('input'))
            }
            textarea.setSelectionRange(start, end)
        },
        /** Puts the cursor at the start of a line (from 1) and scrolls it into view. */
        goTo(line) {
            const at = textarea.value.split('\n').slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0)
            textarea.focus()
            textarea.setSelectionRange(at, at)
            const lineHeight = parseFloat(getComputedStyle(textarea).lineHeight) || 20
            textarea.scrollTop = Math.max(0, (line - 5) * lineHeight)
        },
        focus: () => textarea.focus(),
        onChange: (fn) => listeners.add(fn),
    }
}
