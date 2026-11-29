import { useState } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { stub } from '#src/presets/stub.ts'
import { Canvas } from '#src/ui/Canvas.tsx'
import { Icon } from '#src/ui/Icon.tsx'
import { Inspector } from '#src/ui/Inspector.tsx'
import { SimContext, useSimulator, type SimView } from '#src/ui/SimContext.ts'

// The stub preset until the MIPS preset lands (see docs/BroncoSPUR/Checkpoints.md).
const circuit = stub

function App() {
    const view = useSimulator(circuit)
    const [selected, setSelected] = useState<string | null>(null)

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
                    <span className="header-circuit">Stub circuit</span>
                </header>

                <aside className="panel">
                    <Section title="Inspector">
                        <Inspector selected={selected} />
                    </Section>
                </aside>

                <main className="canvas">
                    <ReactFlowProvider>
                        <Canvas onSelect={setSelected} />
                    </ReactFlowProvider>
                    <Toolbar view={view} />
                    <div className="chip cycle-chip">
                        <span>Cycle</span>
                        <strong>{String(view.sim.cycle).padStart(3, '0')}</strong>
                    </div>
                </main>
            </div>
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

/** A collapsible panel section. Collapsed state doesn't persist across reloads. */
function Section({ title, children, startOpen = true }: { title: string; children: React.ReactNode; startOpen?: boolean }) {
    const [open, setOpen] = useState(startOpen)
    return (
        <section className="section">
            <button className="section-head" onClick={() => setOpen(o => !o)} aria-expanded={open}>
                <span className={`section-chevron${open ? '' : ' closed'}`}><Icon name="chevron" size="0.75rem" /></span>
                {title}
            </button>
            {open && <div className="section-body">{children}</div>}
        </section>
    )
}

export default App
