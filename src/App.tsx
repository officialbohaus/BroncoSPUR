import { useEffect, useRef, useState } from 'react'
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
import { loadStore, openFrom, openImported, openTemplate, remember, saveStore, type OpenCircuit, type Positions, type Store } from '#src/ui/autosave.ts'
import { circuitJson, parseCircuit } from '#src/sim/tools/circuitFile.ts'
import { circuitName, fileName, withPositions } from '#src/ui/circuitFile.ts'

/** The value of the Circuit picker's option for the imported circuit. */
const IMPORTED = -1

/**
 * The root: holds which circuit is open and renders a Workbench for it. The layout
 * of the screen is in Workbench; how it works is in docs/BroncoSPUR/Code/UI Overview.md.
 * The open circuit, dragged positions included, is autosaved on every change and
 * reopened on the next visit; each template keeps its own layout (autosave.ts).
 */
function App() {
    // What's saved (autosave.ts): which circuit is open, each template's layout, the imported circuit.
    const [store, setStore] = useState<Store>(() => loadStore(templates))
    const [open, setOpen] = useState<OpenCircuit>(() => openFrom(store, templates, DEFAULT_TEMPLATE))
    // Goes up each time another circuit is opened. Workbench is keyed by it, so opening
    // starts over with a new simulator, selection and panel state.
    const [session, setSession] = useState(0)
    // Held here, not in Workbench, so the mode survives picking another circuit.
    const [mode, setMode] = useState<Mode>('simulate')

    useEffect(() => saveStore(store), [store])

    // Shows `next` and writes it back to the Store.
    const show = (next: OpenCircuit) => {
        setOpen(next)
        setStore(s => remember(s, next, templates))
    }
    const openCircuit = (next: OpenCircuit) => {
        show(next)
        setSession(s => s + 1)
    }
    const pick = (i: number) => {
        if (i !== IMPORTED) openCircuit(openTemplate(templates, i, store.layouts))
        else if (store.imported) openCircuit(openFrom({ ...store, open: null }, templates, DEFAULT_TEMPLATE))
    }
    // Dragging moves the open circuit's layout, but isn't a new session.
    const move = (positions: Positions) => show({ ...open, circuit: withPositions(open.circuit, positions) })

    return (
        <ModeContext value={mode}>
            <Workbench key={session} open={open} importedName={store.imported?.name ?? null} onPick={pick}
                onOpen={openCircuit} onMove={move} mode={mode} onMode={setMode} />
        </ModeContext>
    )
}

/** Everything for one circuit: the header, the side panel, the canvas and the strip under it. */
function Workbench({ open, importedName, onPick, onOpen, onMove, mode, onMode }: {
    open: OpenCircuit; importedName: string | null; onPick(i: number): void; onOpen(o: OpenCircuit): void
    onMove(positions: Positions): void; mode: Mode; onMode(m: Mode): void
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
                            <span className="brand-sub">Datapath simulator</span>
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
                        <Canvas onSelect={setSelected} home={home} onMove={onMove} />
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
 * The File menu in the header (Decisions/Sharing.md): Import… opens a circuit file, which
 * then shows in the Circuit picker as imported; Export downloads the open circuit, as
 * currently arranged, as a circuit file (`{ version, components, wires, layout }`).
 * The menu is a browser popover, so Escape and a click outside close it.
 */
function FileMenu({ open, onImport }: { open: OpenCircuit; onImport(file: File): void }) {
    const input = useRef<HTMLInputElement>(null)
    const menu = useRef<HTMLDivElement>(null)
    const name = fileName(open.name)

    // A popover sits in the top layer, not under its button, so it's placed by hand
    // just below the button each time it opens.
    const place = (e: React.MouseEvent<HTMLButtonElement>) => {
        const r = e.currentTarget.getBoundingClientRect()
        menu.current?.style.setProperty('top', `${r.bottom + 4}px`)
        menu.current?.style.setProperty('left', `${r.left}px`)
    }

    const download = () => {
        const url = URL.createObjectURL(new Blob([circuitJson(open.circuit)], { type: 'application/json' }))
        const a = document.createElement('a')
        a.href = url
        a.download = name
        a.click()
        URL.revokeObjectURL(url)
    }

    // Runs a menu item, then closes the menu.
    const run = (action: () => void) => {
        menu.current?.hidePopover()
        action()
    }
    const pickFile = () => input.current?.click()

    return (
        <>
            <button className="tool file-button" popoverTarget="file-menu" onClick={place} aria-haspopup="menu"
                title="Import or export a circuit file">
                <Icon name="file" /><span>File</span><Icon name="chevron" />
            </button>
            <div ref={menu} id="file-menu" popover="auto" role="menu" className="menu">
                <button role="menuitem" className="menu-item" onClick={() => run(pickFile)}>
                    <Icon name="upload" />
                    <span className="menu-label">Import…<span className="menu-hint">.json circuit file</span></span>
                </button>
                <button role="menuitem" className="menu-item" onClick={() => run(download)}>
                    <Icon name="download" />
                    <span className="menu-label">Export<span className="menu-hint">{name}</span></span>
                </button>
            </div>
            <input ref={input} type="file" accept=".json,application/json" hidden onChange={e => {
                const file = e.target.files?.[0]
                e.target.value = ''   // so picking the same file again still fires
                if (file) onImport(file)
            }} />
        </>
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
