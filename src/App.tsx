import { useEffect, useState } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { mips } from '#src/presets/mips.ts'
import { programs } from '#src/presets/programs.ts'
import { Canvas } from '#src/ui/Canvas.tsx'
import { Icon } from '#src/ui/Icon.tsx'
import { Inspector } from '#src/ui/Inspector.tsx'
import { SimContext, useSimulator, type SimView } from '#src/ui/SimContext.ts'
import { PrototypeSwitcher } from '#src/ui/prototype/PrototypeSwitcher.tsx'
import { setTheme, useTheme } from '#src/ui/theme.ts'
import { DataMemorySection, ProgramSection, RegistersSection, SimpleSection } from '#src/ui/StatePanel.tsx'

const circuit = mips

function App() {
    const [programIndex, setProgramIndex] = useState(0)
    const view = useSimulator(circuit, programs[0].words)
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
                    <span className="header-circuit">Single-cycle MIPS</span>
                    <label className="program-select">
                        <span>Program</span>
                        <select value={programIndex} onChange={e => choose(Number(e.target.value))}>
                            {programs.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
                        </select>
                    </label>
                    <TextSize />
                    <ThemeToggle />
                </header>

                <aside className="panel">
                    <SimpleSection title="Inspector">
                        <Inspector selected={selected} />
                    </SimpleSection>
                    <ProgramSection />
                    <RegistersSection />
                    <DataMemorySection />
                </aside>

                <main className="canvas">
                    <ReactFlowProvider>
                        <Canvas onSelect={setSelected} />
                    </ReactFlowProvider>
                    <Toolbar view={view} />
                    {view.error && (
                        <div className="sim-error" role="alert">
                            <strong>Step failed</strong>
                            <span>{view.error}</span>
                            <span className="muted">Back or Reset to continue.</span>
                            <button className="sim-error-close" onClick={view.dismissError} title="Dismiss">×</button>
                        </div>
                    )}
                    <div className="chip cycle-chip">
                        <span>Cycle</span>
                        <strong>{String(view.sim.cycle).padStart(3, '0')}</strong>
                    </div>
                </main>
            </div>
            <PrototypeSwitcher />
        </SimContext>
    )
}

function Toolbar({ view }: { view: SimView }) {
    return (
        <div className="toolbar">
            <button className="tool" onClick={view.back} disabled={!view.sim.canBack} title="Back one cycle">
                <Icon name="back" /><span>Back</span>
            </button>
            <button className="tool tool-primary" onClick={view.step} disabled={!view.canStep} title="Step one cycle">
                <Icon name="step" /><span>Step</span>
            </button>
            <button className="tool" onClick={view.reset} title="Reset to cycle 0">
                <Icon name="reset" /><span>Reset</span>
            </button>
        </div>
    )
}

// A−/A+ (Decisions/UI, "Sizing"): sets the root font size, which every rem in the
// interface scales with. The canvas has its own zoom. Doesn't persist across reloads.
const SIZES = [
    { name: 'Compact', px: 14 },
    { name: 'Default', px: 16 },
    { name: 'Projector', px: 20 },
]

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
