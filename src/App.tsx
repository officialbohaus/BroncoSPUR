import { useEffect, useState } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { DEFAULT_TEMPLATE, templates, type Template } from '#src/templates/index.ts'
import { Canvas } from '#src/ui/Canvas.tsx'
import { Icon } from '#src/ui/Icon.tsx'
import { Inspector } from '#src/ui/Inspector.tsx'
import { SimContext, useSimulator } from '#src/ui/SimContext.ts'
import { setTheme, useTheme } from '#src/ui/theme.ts'
import { DataMemorySection, RegistersSection, SimpleSection } from '#src/ui/StatePanel.tsx'
import { ProgramStrip } from '#src/ui/ProgramStrip.tsx'
import { ModeContext, ownsKeys, pressKey, type Clock, type Mode } from '#src/ui/mode.ts'

/**
 * The root: holds which circuit is picked and renders a Workbench for it. The layout
 * of the screen is in Workbench; how it works is in docs/BroncoSPUR/Code/UI Overview.md.
 */
function App() {
    const [templateIndex, setTemplateIndex] = useState(DEFAULT_TEMPLATE)
    // Held here, not in Workbench, so the mode survives picking another circuit.
    const [mode, setMode] = useState<Mode>('simulate')
    // Keyed by template, so picking another circuit starts over with a new simulator,
    // selection and panel state.
    return (
        <ModeContext value={mode}>
            <Workbench key={templateIndex} template={templates[templateIndex]} templateIndex={templateIndex}
                onTemplate={setTemplateIndex} mode={mode} onMode={setMode} />
        </ModeContext>
    )
}

/** Everything for one circuit: the header, the side panel, the canvas and the strip under it. */
function Workbench({ template, templateIndex, onTemplate, mode, onMode }: {
    template: Template; templateIndex: number; onTemplate(i: number): void; mode: Mode; onMode(m: Mode): void
}) {
    const { circuit, programs } = template
    const [programIndex, setProgramIndex] = useState(0)
    const view = useSimulator(circuit, programs[0]?.words)
    const [selected, setSelected] = useState<string | null>(null)

    useClockKeys(view, mode)

    const choose = (i: number) => {
        setProgramIndex(i)
        view.load(programs[i].words)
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
                        <select value={templateIndex} onChange={e => onTemplate(Number(e.target.value))}>
                            {templates.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
                        </select>
                    </label>
                    {programs.length > 0 && <label className="program-select">
                        <span>Program</span>
                        <select value={programIndex} onChange={e => choose(Number(e.target.value))}>
                            {programs.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
                        </select>
                    </label>}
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
                        <Canvas onSelect={setSelected} />
                    </ReactFlowProvider>
                    {view.error && (
                        <div className="sim-error" role="alert">
                            <strong>Step failed</strong>
                            <span>{view.error}</span>
                            <span className="muted">Back or Reset to continue.</span>
                            <button className="sim-error-close" onClick={view.dismissError} title="Dismiss">×</button>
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
