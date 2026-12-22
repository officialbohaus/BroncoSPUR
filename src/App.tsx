import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { DEFAULT_TEMPLATE, templates } from '#src/templates/index.ts'
import { Canvas } from '#src/ui/canvas/Canvas.tsx'
import { Icon } from '#src/ui/shared/Icon.tsx'
import { Inspector } from '#src/ui/panels/Inspector.tsx'
import { loadProgram } from '#src/session/edits.ts'
import { Session } from '#src/session/session.ts'
import { SessionProvider } from '#src/ui/workbench/SessionProvider.tsx'
import { useCycle, useProgram, useSession } from '#src/ui/workbench/SessionContext.ts'
import { setTheme, useTheme } from '#src/ui/shared/theme.ts'
import { DataMemorySection, RegistersSection, SimpleSection } from '#src/ui/panels/StatePanel.tsx'
import { ProblemList } from '#src/ui/panels/ProblemList.tsx'
import { ProgramStrip } from '#src/ui/program/ProgramStrip.tsx'
import { ModeContext, ownsKeys, pressKey, type Clock, type Mode } from '#src/ui/workbench/mode.ts'
import { loadAutosave, onEdit, openFrom, remember, saveAutosave, withImported, type AutosaveEntry } from '#src/ui/files/autosave.ts'
import { parseCircuit } from '#src/sim/tools/circuitFile.ts'
import { circuitName } from '#src/ui/files/fileNames.ts'
import type { Program } from '#src/templates/programs.ts'
import { FileMenu } from '#src/ui/files/FileMenu.tsx'
import { cx } from '#src/ui/shared/cx.ts'

/**
 * The value of the Circuit picker's option for the imported circuit, which the autosave names
 * null. Every other option's value is a template's name.
 */
const IMPORTED = ''

/** Opens another circuit: the one the changed autosave says is open. */
type OpenAnother = (change: (autosave: AutosaveEntry) => AutosaveEntry) => void

/**
 * The root: holds the autosave, which says which circuit is open, and renders a Workbench for
 * it. The layout of the screen is in Workbench; how it works is in
 * site/src/content/docs/Code/UI Overview.md. While a circuit is open the Workbench's Session
 * holds it, and each edit to its circuit or layout is written back to the autosave, so it reopens
 * on the next visit; each template keeps its own layout (autosave.ts).
 */
function App() {
    const [autosave, setAutosave] = useState<AutosaveEntry>(() => loadAutosave(templates))
    // Goes up each time another circuit is opened. Workbench is keyed by it, so opening
    // starts over with a new Session, selection and panel state.
    const [workbenchKey, setWorkbenchKey] = useState(0)
    // Held here, not in Workbench, so the mode survives picking another circuit.
    const [mode, setMode] = useState<Mode>('simulate')

    // An effect, so every change to the saved entry is written, whichever setter made it.
    useEffect(() => saveAutosave(autosave), [autosave])

    const open: OpenAnother = next => {
        setAutosave(next)
        setWorkbenchKey(k => k + 1)
    }

    return (
        <ModeContext value={mode}>
            <Workbench key={workbenchKey} autosave={autosave} onAutosave={setAutosave} onOpen={open} mode={mode} onMode={setMode} />
        </ModeContext>
    )
}

// The docs site is deployed next to the app (docs/ under the base path), so the link opens
// the docs of this same build. `npm run dev` has no docs, so there it opens the published ones
// (PUBLISHED_DOCS_URL, defined in vite.config.ts).
const DOCS_URL = import.meta.env.DEV ? import.meta.env.PUBLISHED_DOCS_URL : `${import.meta.env.BASE_URL}docs/`

/**
 * Everything for one circuit: the header, the side panel, the canvas and the strip under it.
 * @param autosave says which circuit to open. Read once, when this Workbench is made: from then
 * on the Session has the circuit, and the autosave follows it
 * @param onAutosave changes the autosave after an edit to the circuit or layout
 * @param onOpen opens another circuit
 */
function Workbench({ autosave, onAutosave, onOpen, mode, onMode }: {
    autosave: AutosaveEntry; onAutosave: Dispatch<SetStateAction<AutosaveEntry>>; onOpen: OpenAnother
    mode: Mode; onMode(m: Mode): void
}) {
    const [open] = useState(() => openFrom(autosave, templates, DEFAULT_TEMPLATE))
    // One Session per Workbench: App keys Workbench by circuit, so another circuit gets a new one.
    const [session] = useState(() => new Session(open.document))
    const [selected, setSelected] = useState<string | null>(null)
    const [importError, setImportError] = useState<string | null>(null)
    // Apart from importError, because here another circuit did open, so the notice says something else.
    const [openError, setOpenError] = useState(open.importProblem)

    useClockKeys(session, mode)

    useEffect(() => onEdit(session, document => onAutosave(a => remember(a, open, document))), [session, open, onAutosave])

    const importFile = async (file: File) => {
        try {
            const circuit = parseCircuit(await file.text())
            onOpen(a => withImported(a, circuitName(file.name), circuit))
        } catch (e) {
            setImportError(e instanceof Error ? e.message : String(e))
        }
    }

    return (
        <SessionProvider session={session}>
            <div className="app">
                <header className="header">
                    <div className="brand">
                        <span className="brand-mark"><Icon name="cpu" size="1.125rem" /></span>
                        <span>
                            <span className="brand-name">BroncoSPUR</span>
                            <a className="brand-sub brand-docs" href={DOCS_URL} target="_blank" rel="noopener"
                                title="Open the documentation in a new tab">
                                Datapath simulator · docs <Icon name="external" size="0.625rem" />
                            </a>
                        </span>
                    </div>
                    <span className="header-divider" />
                    <ModeToggle mode={mode} onMode={onMode} />
                    <label className="program-select">
                        <span>Circuit</span>
                        <select value={open.imported ? IMPORTED : open.name}
                            onChange={e => {
                                const name = e.target.value
                                onOpen(a => ({ ...a, open: name === IMPORTED ? null : name }))
                            }}>
                            {autosave.imported && <option value={IMPORTED}>{autosave.imported.name} (imported)</option>}
                            {templates.map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
                        </select>
                    </label>
                    {open.programs.length > 0 && <ProgramPicker programs={open.programs} />}
                    <FileMenu circuitName={open.name} onImport={importFile} />
                    <TextSize />
                    <ThemeToggle />
                </header>

                <aside className="panel">
                    <SimpleSection title="Inspector">
                        <Inspector selected={selected} />
                    </SimpleSection>
                    <RegistersSection />
                    <DataMemorySection />
                </aside>

                <main className="canvas">
                    <ReactFlowProvider>
                        <Canvas onSelect={setSelected} home={open.home.layout} />
                    </ReactFlowProvider>
                    <div className="notices">
                        <ActionError />
                        {openError && (
                            <div className="notice sim-error" role="alert">
                                <strong>Your imported circuit couldn’t be opened</strong>
                                <span>{openError}</span>
                                <span className="muted">{open.name} is open in its place.</span>
                                <button className="sim-error-close" onClick={() => setOpenError(undefined)} title="Dismiss">×</button>
                            </div>
                        )}
                        {importError && (
                            <div className="notice sim-error" role="alert">
                                <strong>Couldn’t import that file</strong>
                                <span>{importError}</span>
                                <span className="muted">The open circuit is unchanged.</span>
                                <button className="sim-error-close" onClick={() => setImportError(null)} title="Dismiss">×</button>
                            </div>
                        )}
                        <ProblemList />
                    </div>
                </main>

                <ProgramStrip />
            </div>
        </SessionProvider>
    )
}

/** The header's program picker: shows the document's program, and loads another. */
function ProgramPicker({ programs }: { programs: Program[] }) {
    const session = useSession()
    const program = useProgram()
    return (
        <label className="program-select">
            <span>Program</span>
            <select value={program?.name} onChange={e => session.edit(loadProgram(programs.find(p => p.name === e.target.value)!))}>
                {programs.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
            </select>
        </label>
    )
}

/**
 * The keyboard: ← / → are Back / Step in both modes; ⌘Z / ⇧⌘Z are Undo / Redo in Edit
 * mode and do nothing in Simulate mode. ⌘Z never moves the clock (see mode.ts). Keys typed
 * into a text field or select stay with it.
 */
function useClockKeys(clock: Clock, mode: Mode) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.defaultPrevented || ownsKeys(e.target)) return
            if (pressKey(e, mode, clock)) e.preventDefault()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [clock, mode])
}

/** The error from the last Step, Reset or switch that failed, until Back, a Reset that works, or dismissing it. */
// Its own component, so a Step re-renders this box rather than the whole Workbench.
function ActionError() {
    const { error } = useCycle()
    const { dismissError } = useSession()
    if (!error) return null
    return (
        <div className="notice sim-error" role="alert">
            <strong>That didn’t work</strong>
            <span>{error.message}</span>
            {error.action !== 'reset' && <span className="muted">Back or Reset to continue.</span>}
            <button className="sim-error-close" onClick={dismissError} title="Dismiss">×</button>
        </div>
    )
}

/**
 * Simulate | Edit, in the header: one switch with a highlight over the current mode.
 * Clicking anywhere on it flips the mode and slides the highlight across.
 */
function ModeToggle({ mode, onMode }: { mode: Mode; onMode(m: Mode): void }) {
    const editing = mode === 'edit'
    return (
        <button className={cx('mode-toggle', editing && 'editing')} role="switch" aria-checked={editing}
            aria-label="Edit mode" onClick={() => onMode(editing ? 'simulate' : 'edit')}
            title={editing ? 'Switch to Simulate: lock the circuit' : 'Switch to Edit: change the circuit'}>
            <span className="mode-highlight" aria-hidden="true" />
            <span className={cx('mode-label', !editing && 'active')}>Simulate</span>
            <span className={cx('mode-label', editing && 'active')}>Edit</span>
        </button>
    )
}

// A−/A+ (Decisions/UI, "Sizing"): sets the root font size, which every rem in the
// interface scales with. The canvas has its own zoom. Doesn't persist across reloads.
const SIZES = [
    { name: 'Compact', px: 14 },
    { name: 'Default', px: 16 },
    { name: 'Projector', px: 20 },
]

/** A−/A+: steps the root font size through SIZES. */
function TextSize() {
    const [i, setI] = useState(1)
    useEffect(() => {
        document.documentElement.style.fontSize = `${SIZES[i].px}px`
    }, [i])
    return (
        <div className="text-size" role="group" aria-label="Text size">
            <button className="tool" onClick={() => setI(i - 1)} disabled={i === 0} title="Smaller text">A−</button>
            <span className="text-size-name">{SIZES[i].name}</span>
            <button className="tool" onClick={() => setI(i + 1)} disabled={i === SIZES.length - 1} title="Larger text">A+</button>
        </div>
    )
}

/** Dark or light (the projector fallback), remembered across reloads. */
function ThemeToggle() {
    const theme = useTheme()
    const next = theme === 'dark' ? 'light' : 'dark'
    return (
        <button className="tool theme-toggle" onClick={() => setTheme(next)} title={`Switch to the ${next} theme`}>
            {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
    )
}

export default App
