import { useState, type ReactNode } from 'react'
import { disassemble, REG_NAMES } from '#src/sim/tools/disassembler.ts'
import { stateKey } from './changes.ts'
import { formatValue, formatWord, nextPanelFormat, panelFormatLabel, type PanelFormat } from './format.ts'
import { Icon } from './Icon.tsx'
import { atProgramEnd, dataMemId, pcPort, regFileId, touchesMemory } from './program.ts'
import { useSim } from './SimContext.ts'

// The state panel sections below the Inspector (Decisions/UI, "Left panel"):
// PC and current instruction, Registers, Data memory. Each renders nothing for a
// circuit without the component it shows (e.g. the stub).

/** A collapsible panel section, optionally with a control in its header. Collapsed state doesn't persist across reloads. */
export function Section({ title, children, open, onToggle, action }: {
    title: string
    children: ReactNode
    open: boolean
    onToggle(): void
    action?: ReactNode
}) {
    return (
        <section className="section">
            <div className="section-row">
                <button className="section-head" onClick={onToggle} aria-expanded={open}>
                    <span className={`section-chevron${open ? '' : ' closed'}`}><Icon name="chevron" size="0.75rem" /></span>
                    {title}
                </button>
                {action}
            </div>
            {open && <div className="section-body">{children}</div>}
        </section>
    )
}

/** A Section that manages its own open state. */
export function SimpleSection({ title, children, startOpen = true }: { title: string; children: ReactNode; startOpen?: boolean }) {
    const [open, setOpen] = useState(startOpen)
    return <Section title={title} open={open} onToggle={() => setOpen(o => !o)}>{children}</Section>
}

/** The section header's format toggle: hex · dec → hex → bin → dec. */
function FormatToggle({ format, onChange }: { format: PanelFormat; onChange(f: PanelFormat): void }) {
    return (
        <button className="section-toggle" onClick={() => onChange(nextPanelFormat(format))} title="Change format">
            {panelFormatLabel[format]}
        </button>
    )
}

function Word({ value, format, changed }: { value: number; format: PanelFormat; changed: boolean }) {
    const { main, extra } = formatWord(value, format)
    return (
        <>
            <td className={changed ? 'changed' : undefined}>{main}</td>
            {extra !== undefined && <td className={`word-extra${changed ? ' changed' : ''}`}>{extra}</td>}
        </>
    )
}

/** PC and the current instruction, e.g. `0x0000_000C  lw $t3, 0($zero)`. */
export function ProgramSection() {
    const { sim, circuit, changed } = useSim()
    const p = pcPort(circuit)
    if (!p) return null
    const pc = sim.get(p.pc)
    const end = atProgramEnd(circuit, sim)
    return (
        <SimpleSection title="PC and instruction">
            <div className="pc-line">
                <span className={`pc-value${changed.has(p.pc) ? ' changed' : ''}`}>{formatValue(pc, 32, 'hex')}</span>
                <span className={end ? 'muted' : 'pc-instr'}>
                    {end ? '— end of program —' : disassemble(sim.get(`${p.imem}.instr`))}
                </span>
            </div>
        </SimpleSection>
    )
}

/** All 32 registers as name / number, with one format toggle. */
export function RegistersSection() {
    const { sim, circuit, changed } = useSim()
    const [open, setOpen] = useState(true)
    const [format, setFormat] = useState<PanelFormat>('hex+dec')
    const id = regFileId(circuit)
    if (!id) return null
    const regs = sim.inspect<number[]>(id) ?? []
    return (
        <Section title="Registers" open={open} onToggle={() => setOpen(o => !o)}
            action={<FormatToggle format={format} onChange={setFormat} />}>
            <table className="value-table state-table">
                <tbody>
                    {regs.map((v, r) => (
                        <tr key={r}>
                            <th>{REG_NAMES[r]}<span className="port-width">{r}</span></th>
                            <Word value={v} format={format} changed={changed.has(stateKey(id, r))} />
                        </tr>
                    ))}
                </tbody>
            </table>
        </Section>
    )
}

/**
 * Data memory: only the addresses that were preloaded or written. Starts collapsed,
 * and opens the first time an `lw` or `sw` is the current instruction.
 */
export function DataMemorySection() {
    const { sim, circuit, changed } = useSim()
    const [open, setOpen] = useState(false)
    const [autoOpened, setAutoOpened] = useState(false)
    const [format, setFormat] = useState<PanelFormat>('hex+dec')
    const id = dataMemId(circuit)
    const touching = touchesMemory(circuit, sim)
    // Adjusting state while rendering (not in an effect), so it opens in the same render.
    if (touching && !autoOpened) {
        setAutoOpened(true)
        setOpen(true)
    }
    if (!id) return null
    const words = [...(sim.inspect<Map<number, number>>(id) ?? new Map<number, number>())].sort(([a], [b]) => a - b)
    return (
        <Section title="Data memory" open={open} onToggle={() => { setOpen(o => !o); setAutoOpened(true) }}
            action={<FormatToggle format={format} onChange={setFormat} />}>
            {words.length === 0
                ? <p className="panel-empty">Nothing stored yet.</p>
                : <table className="value-table state-table">
                    <tbody>
                        {words.map(([addr, v]) => (
                            <tr key={addr}>
                                <th>{formatValue(addr, 32, 'hex')}</th>
                                <Word value={v} format={format} changed={changed.has(stateKey(id, addr))} />
                            </tr>
                        ))}
                    </tbody>
                  </table>}
        </Section>
    )
}
