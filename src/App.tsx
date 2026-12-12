import { useEffect, useState } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { DEFAULT_TEMPLATE, templates } from '#src/templates/index.ts'
import { Canvas } from '#src/ui/Canvas.tsx'
import { Icon } from '#src/ui/Icon.tsx'
import { Inspector } from '#src/ui/Inspector.tsx'
import { SimContext, useSimulator } from '#src/ui/SimContext.ts'
import { setTheme, useTheme } from '#src/ui/theme.ts'
import { DataMemorySection, RegistersSection, SimpleSection } from '#src/ui/StatePanel.tsx'
import { ProgramStrip } from '#src/ui/ProgramStrip.tsx'
import { ModeContext, ownsKeys, pressKey, type Clock, type Mode } from '#src/ui/mode.ts'
import { forget, loadStore, markOpen, openFrom, openImported, openTemplate, remember, saveStore, type OpenCircuit, type Positions, type Store } from '#src/ui/autosave.ts'
import { parseCircuit } from '#src/sim/tools/circuitFile.ts'
import { circuitName, withBends, withPositions, type Bends } from '#src/ui/circuitFile.ts'
import { FileMenu } from '#src/ui/FileMenu.tsx'

/** The value of the Circuit picker's option for the imported circuit. */
const IMPORTED = -1

/**
 * The root: holds which circuit is open and renders a Workbench for it. The layout
 * of the screen is in Workbench; how it works is in docs/BroncoSPUR/Code/UI Overview.md.
 * The open circuit, dragged positions and bend points included, is autosaved on every change and
 * reopened on the next visit; each template keeps its own layout (autosave.ts).
 */
function App() {
    // What's saved (autosave.ts): which circuit is open, each template's layout, the imported circuit.
    const [store, setStore] = useState<Store>(() => loadStore(templates))
    const [open, setOpen] = useState<OpenCircuit>(() => openFrom(store, templates, DEFAULT_TEMPLATE))
    // Goes up each time another circuit is opened. Workbench is keyed by it, so opening
    // starts over with a new simulator, selection and panel state.
    const [workbenchKey, setWorkbenchKey] = useState(0)
    // Held here, not in Workbench, so the mode survives picking another circuit.
    const [mode, setMode] = useState<Mode>('simulate')

    useEffect(() => saveStore(store), [store])

    const setOpenAndSave = (next: OpenCircuit) => {
        setOpen(next)
        setStore(s => remember(s, next, templates))
    }
    // Opening records which circuit is open; a template's layout is saved only once it's dragged.
    const openCircuit = (next: OpenCircuit) => {
        setOpen(next)
        setStore(s => markOpen(s, next, templates))
        setWorkbenchKey(k => k + 1)
    }
    const pick = (i: number) => {
        if (i !== IMPORTED) openCircuit(openTemplate(templates, i, store))
        else if (store.imported) openCircuit(openFrom({ ...store, open: null }, templates, DEFAULT_TEMPLATE))
    }
    // Dragging moves the open circuit's layout, but isn't a new opening.
    const move = (positions: Positions) => setOpenAndSave({ ...open, circuit: withPositions(open.circuit, positions) })
    // So do bend point edits.
    const saveBends = (bends: Bends) => setOpenAndSave({ ...open, circuit: withBends(open.circuit, bends) })
    // Reset layout: a template forgets its saved layout and follows its code layout again;
    // an imported circuit saves the layout it was opened with.
    const reset = (positions: Positions, bends: Bends) => {
        const next = { ...open, circuit: withBends(withPositions(open.circuit, positions), bends) }
        if (next.template === null) return setOpenAndSave(next)
        const name = templates[next.template].name
        setOpen(next)
        setStore(s => forget(s, name))
    }

    return (
        <ModeContext value={mode}>
            <Workbench key={workbenchKey} open={open} importedName={store.imported?.name ?? null} onPick={pick}
                onOpen={openCircuit} onMove={move} onBends={saveBends} onReset={reset} mode={mode} onMode={setMode} />
        </ModeContext>
    )
}

// The docs site is deployed next to the app (docs/ under the base path), so the link opens
// the docs of this same build. `npm run dev` has no docs, so there it opens the published ones
// (PUBLISHED_DOCS_URL, defined in vite.config.ts).
const DOCS_URL = import.meta.env.DEV ? import.meta.env.PUBLISHED_DOCS_URL : `${import.meta.env.BASE_URL}docs/`

/** Everything for one circuit: the header, the side panel, the canvas and the strip under it. */
function Workbench({ open, importedName, onPick, onOpen, onMove, onBends, onReset, mode, onMode }: {
    open: OpenCircuit; importedName: string | null; onPick(i: number): void; onOpen(o: OpenCircuit): void
    onMove(positions: Positions): void; onBends(bends: Bends): void; onReset(positions: Positions, bends: Bends): void
    mode: Mode; onMode(m: Mode): void
}) {
    // Read once, when this circuit is opened: dragging changes `open.circuit`'s layout, not the sim.
    const [{ circuit, programs, home }] = useState(() => ({
        circuit: open.circuit,
        programs: open.programs,
        // Where Reset layout goes: a template's positions in code, or the circuit as opened.
        home: open.template === null ? open.circuit : templates[open.template].circuit,
    }))
    const [programIndex, setProgramIndex] = useState(0)
    const view = useSimulator(circuit, programs[0]?.words)
    const [selected, setSelected] = useState<string | null>(null)
    const [importError, setImportError] = useState<string | null>(null)

    useClockKeys(view, mode)

    const choose = (i: number) => {
        setProgramIndex(i)
        view.load(programs[i].words)
    }

    const importFile = async (file: File) => {
        try {
            onOpen(openImported(circuitName(file.name), parseCircuit(await file.text())))
        } catch (e) {
            setImportError(e instanceof Error ? e.message : String(e))
        }
    }

    return (
        <SimContext value={view}>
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
                        <Canvas onSelect={setSelected} home={home} onMove={onMove} onBends={onBends} onReset={onReset} />
                    </ReactFlowProvider>
                    {view.error && (
                        <div className="sim-error" role="alert">
                            <strong>Step failed</strong>
                            <span>{view.error}</span>
                            <span className="muted">Back or Reset to continue.</span>
                            <button className="sim-error-close" onClick={view.dismissError} title="Dismiss">×</button>
                        </div>
                    )}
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
        </SimContext>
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

/**
 * Simulate | Edit, in the header: one switch with a highlight over the current mode.
 * Clicking anywhere on it flips the mode and slides the highlight across.
 */
function ModeToggle({ mode, onMode }: { mode: Mode; onMode(m: Mode): void }) {
    const editing = mode === 'edit'
    return (
        <button className={`mode-toggle${editing ? ' editing' : ''}`} role="switch" aria-checked={editing}
            aria-label="Edit mode" onClick={() => onMode(editing ? 'simulate' : 'edit')}
            title={editing ? 'Switch to Simulate: lock the circuit' : 'Switch to Edit: change the circuit'}>
            <span className="mode-highlight" aria-hidden="true" />
            <span className={`mode-label${editing ? '' : ' active'}`}>Simulate</span>
            <span className={`mode-label${editing ? ' active' : ''}`}>Edit</span>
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
