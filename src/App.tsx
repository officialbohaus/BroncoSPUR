import { useEffect, useState } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { DEFAULT_TEMPLATE, templates } from '#src/templates/index.ts'
import { Canvas } from '#src/ui/canvas/Canvas.tsx'
import { Icon } from '#src/ui/shared/Icon.tsx'
import { Inspector } from '#src/ui/panels/Inspector.tsx'
import { Session } from '#src/session/session.ts'
import { SessionProvider } from '#src/ui/workbench/SessionProvider.tsx'
import { useCycle, useSession } from '#src/ui/workbench/SessionContext.ts'
import { setTheme, useTheme } from '#src/ui/shared/theme.ts'
import { DataMemorySection, RegistersSection, SimpleSection } from '#src/ui/panels/StatePanel.tsx'
import { ProgramStrip } from '#src/ui/program/ProgramStrip.tsx'
import { ModeContext, ownsKeys, pressKey, type Clock, type Mode } from '#src/ui/workbench/mode.ts'
import { forget, loadAutosave, markOpen, openFrom, openImported, openTemplate, remember, saveAutosave, type AutosaveEntry, type OpenCircuit } from '#src/ui/files/autosave.ts'
import { parseCircuit } from '#src/sim/tools/circuitFile.ts'
import { circuitName, withLayout } from '#src/ui/files/layout.ts'
import type { Layout } from '#src/sim/types.ts'
import { FileMenu } from '#src/ui/files/FileMenu.tsx'
import { cx } from '#src/ui/shared/cx.ts'

/** The value of the Circuit picker's option for the imported circuit. */
const IMPORTED = -1

/**
 * The root: holds which circuit is open and renders a Workbench for it. The layout
 * of the screen is in Workbench; how it works is in site/src/content/docs/Code/UI Overview.md.
 * The open circuit, its layout included, is autosaved on every change and reopened on
 * the next visit; each template keeps its own layout (autosave.ts).
 */
function App() {
    // What's saved (autosave.ts): which circuit is open, each template's layout, the imported circuit.
    const [autosave, setAutosave] = useState<AutosaveEntry>(() => loadAutosave(templates))
    const [open, setOpen] = useState<OpenCircuit>(() => openFrom(autosave, templates, DEFAULT_TEMPLATE))
    // Goes up each time another circuit is opened. Workbench is keyed by it, so opening
    // starts over with a new simulator, selection and panel state.
    const [workbenchKey, setWorkbenchKey] = useState(0)
    // Held here, not in Workbench, so the mode survives picking another circuit.
    const [mode, setMode] = useState<Mode>('simulate')

    // An effect, so every change to the saved entry is written, whichever setter made it.
    useEffect(() => saveAutosave(autosave), [autosave])

    const setOpenAndSave = (next: OpenCircuit) => {
        setOpen(next)
        setAutosave(a => remember(a, next, templates))
    }
    // Opening records which circuit is open; a template's layout is saved only after a layout edit.
    const openCircuit = (next: OpenCircuit) => {
        setOpen(next)
        setAutosave(a => markOpen(a, next, templates))
        setWorkbenchKey(k => k + 1)
    }
    const pick = (i: number) => {
        if (i !== IMPORTED) openCircuit(openTemplate(templates, i, autosave.layouts))
        else if (autosave.imported) openCircuit(openFrom({ ...autosave, open: null }, templates, DEFAULT_TEMPLATE))
    }
    // A layout edit (moving a component or bend point) changes the open circuit's layout,
    // but isn't a new opening.
    const editLayout = (layout: Layout) => setOpenAndSave({ ...open, circuit: withLayout(open.circuit, layout) })
    // Reset layout goes back home: a template forgets its saved layout and follows its code
    // layout again; an imported circuit goes back to the layout it was imported with.
    const reset = () => {
        const next = { ...open, circuit: open.home }
        if (next.template === null) return setOpenAndSave(next)
        const name = templates[next.template].name
        setOpen(next)
        setAutosave(a => forget(a, name))
    }

    return (
        <ModeContext value={mode}>
            <Workbench key={workbenchKey} open={open} importedName={autosave.imported?.name ?? null} onPick={pick}
                onOpen={openCircuit} onLayout={editLayout} onReset={reset} mode={mode} onMode={setMode} />
        </ModeContext>
    )
}

// The docs site is deployed next to the app (docs/ under the base path), so the link opens
// the docs of this same build. `npm run dev` has no docs, so there it opens the published ones
// (PUBLISHED_DOCS_URL, defined in vite.config.ts).
const DOCS_URL = import.meta.env.DEV ? import.meta.env.PUBLISHED_DOCS_URL : `${import.meta.env.BASE_URL}docs/`

/** Everything for one circuit: the header, the side panel, the canvas and the strip under it. */
function Workbench({ open, importedName, onPick, onOpen, onLayout, onReset, mode, onMode }: {
    open: OpenCircuit; importedName: string | null; onPick(i: number): void; onOpen(o: OpenCircuit): void
    onLayout(layout: Layout): void; onReset(): void
    mode: Mode; onMode(m: Mode): void
}) {
    // Read once, when this circuit is opened: a layout edit changes `open.circuit`'s layout, not the sim.
    const [{ circuit, programs, home }] = useState(() => ({ circuit: open.circuit, programs: open.programs, home: open.home }))
    const [programIndex, setProgramIndex] = useState(0)
    // One Session per Workbench: App keys Workbench by circuit, so another circuit gets a new one.
    const [session] = useState(() => new Session(circuit, programs[0]?.words))
    const [selected, setSelected] = useState<string | null>(null)
    const [importError, setImportError] = useState<string | null>(null)

    useClockKeys(session, mode)

    const choose = (i: number) => {
        setProgramIndex(i)
        session.load(programs[i].words)
    }

    const importFile = async (file: File) => {
        try {
            onOpen(openImported(circuitName(file.name), parseCircuit(await file.text())))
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
                        <select value={open.template ?? IMPORTED} onChange={e => onPick(Number(e.target.value))}>
                            {importedName !== null && <option value={IMPORTED}>{importedName} (imported)</option>}
                            {templates.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
                        </select>
                    </label>
                    {programs.length > 0 && <label className="program-select">
                        <span>Program</span>
                        <select value={programIndex} onChange={e => choose(Number(e.target.value))}>
                            {programs.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
                        </select>
                    </label>}
                    <FileMenu open={open} onImport={importFile} />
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
                        <Canvas onSelect={setSelected} home={home} onLayout={onLayout} onReset={onReset} />
                    </ReactFlowProvider>
                    <ActionError />
                    {importError && (
                        <div className="sim-error" role="alert">
                            <strong>Couldn’t import that file</strong>
                            <span>{importError}</span>
                            <span className="muted">The open circuit is unchanged.</span>
                            <button className="sim-error-close" onClick={() => setImportError(null)} title="Dismiss">×</button>
                        </div>
                    )}
                </main>

                <ProgramStrip />
            </div>
        </SessionProvider>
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
        <div className="sim-error" role="alert">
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
