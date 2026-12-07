import { useEffect, useState } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { mips } from '#src/presets/mips.ts'
import { programs } from '#src/presets/programs.ts'
import { Canvas } from '#src/ui/Canvas.tsx'
import { Icon } from '#src/ui/Icon.tsx'
import { Inspector } from '#src/ui/Inspector.tsx'
import { SimContext, useSimulator } from '#src/ui/SimContext.ts'
import { setTheme, useTheme } from '#src/ui/theme.ts'
import { DataMemorySection, RegistersSection, SimpleSection } from '#src/ui/StatePanel.tsx'
import { ProgramStrip } from '#src/ui/ProgramStrip.tsx'
// PROTOTYPE: component shapes
import { PrototypeSwitcher } from '#src/ui/prototype/PrototypeSwitcher.tsx'
import { useVariant } from '#src/ui/prototype/variant.ts'
import { INNER_VARIANTS } from '#src/ui/prototype/innerVariants.tsx'

const circuit = mips

function App() {
    const [programIndex, setProgramIndex] = useState(0)
    const view = useSimulator(circuit, programs[0].words)
    const [selected, setSelected] = useState<string | null>(null)
    const inner = useVariant('inner', 'A')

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
                <PrototypeSwitcher param="inner" variants={INNER_VARIANTS} current={inner} />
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
