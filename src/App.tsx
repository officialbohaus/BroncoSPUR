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

/**
 * The root: holds which circuit is picked and renders a Workbench for it. The layout
 * of the screen is in Workbench; how it works is in docs/BroncoSPUR/Code/UI Overview.md.
 */
function App() {
    const [templateIndex, setTemplateIndex] = useState(DEFAULT_TEMPLATE)
    // Keyed by template, so picking another circuit starts over with a new simulator,
    // selection and panel state.
    return <Workbench key={templateIndex} template={templates[templateIndex]} templateIndex={templateIndex} onTemplate={setTemplateIndex} />
}

/** Everything for one circuit: the header, the side panel, the canvas and the strip under it. */
function Workbench({ template, templateIndex, onTemplate }: { template: Template; templateIndex: number; onTemplate(i: number): void }) {
    const { circuit, programs } = template
    const [programIndex, setProgramIndex] = useState(0)
    const view = useSimulator(circuit, programs[0]?.words)
    const [selected, setSelected] = useState<string | null>(null)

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
