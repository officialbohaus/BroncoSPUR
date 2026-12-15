import { useState, type ReactNode } from 'react'
import { toSigned } from '#src/sim/bits.ts'
import { REG_NAMES } from '#src/sim/tools/disassembler.ts'
import { stateKey } from '../session/changes.ts'
import { formatAddress, formatRegNumber, formatValue, formatWord, nextPanelFormat, panelFormatLabel, type PanelFormat } from '../shared/format.ts'
import { Icon } from '../shared/Icon.tsx'
import { dataMemId, regFileId, touchesMemory } from '../session/program.ts'
import { circuitRegisters, hiddenLook, splitRegisters, startValue, writtenRegisters, type Overrides } from './registers.ts'
import { useSim } from '../session/SimContext.ts'
import { hueVars, useFieldLink } from '../tracing/fieldLink.ts'

// The state panel sections below the Inspector (Decisions/UI, "Left panel"):
// Registers and Data memory. The PC and current instruction moved to the program strip
// (ProgramStrip.tsx). Each renders nothing for a circuit without the component it shows
// (e.g. Data memory in the stub).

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

/** A data memory word's table cells in a panel format: one cell, or two for `hex+dec`. Lime when changed. */
function Word({ value, format, changed }: { value: number; format: PanelFormat; changed: boolean }) {
    const { main, extra } = formatWord(value, format)
    return (
        <>
            <td className={changed ? 'changed' : undefined}>{main}</td>
            {extra !== undefined && <td className={`word-extra${changed ? ' changed' : ''}`}>{extra}</td>}
        </>
    )
}

/**
 * The registers: first every Register component in the circuit (the PC), always listed,
 * as a chip named by its id with its width beneath and its value in short hex (`0x04`); then, in its own subsection headed
 * with the component's id, the register file's, if there is one. Of those, listed in full: the special registers, any whose value isn't its
 * starting value, and any written so far (registers.ts), as a two-column grid of chips
 * like the canvas's port chips: the name (`$t0`) with its number in decimal and hex
 * beneath (`8 · 0x08`), then the value in signed decimal, which shows the full hex word
 * while hovered. The rest are hidden: listed compactly by name, lime if one changed on
 * the last step, white if it holds a nonzero value other than its start. Clicking a
 * name moves it between the two (the choice lasts until reload). A register named by a
 * lit instruction field (rs, rt, rd) is highlighted in that field's hue, as on the canvas.
 */
export function RegistersSection() {
    const { sim, circuit, changed, records } = useSim()
    const link = useFieldLink()
    const [open, setOpen] = useState(true)
    const [overrides, setOverrides] = useState<Overrides>(new Map())
    const id = regFileId(circuit)
    const standalone = circuitRegisters(circuit)
    if (!id && standalone.length === 0) return null
    const regs = id ? sim.inspect<number[]>(id) ?? [] : []
    const init: Record<number, number> = circuit.components.find(c => c.id === id)?.params?.init ?? {}
    const { listed, hidden } = splitRegisters(regs, init, writtenRegisters(records), overrides)
    const toggle = (r: number, to: 'shown' | 'hidden') => setOverrides(o => new Map(o).set(r, to))
    // Registers named by lit instruction fields (rs, rt, rd) take those fields' hues.
    const traced = (r: number) => {
        const keys = link.registers.get(r) ?? []
        return { keys, cls: keys.length ? ` traced${keys.length > 1 ? ' trace-multi' : ''}` : '', style: hueVars(keys) }
    }
    return (
        <Section title="Registers" open={open} onToggle={() => setOpen(o => !o)}>
            {standalone.length > 0 && <div className="reg-grid">
                {standalone.map(({ id: reg, width }) => {
                    const v = sim.inspect<number>(reg) ?? 0
                    // short hex, like a memory address: these hold the PC, an address
                    const short = formatAddress(v)
                    return (
                        <div key={reg} className={`reg-chip${changed.has(`${reg}.q`) ? ' changed' : ''}`}>
                            <span className="reg-chip-name reg-chip-fixed" title={`${reg}: a ${width}-bit Register component`}>
                                <span className="reg-chip-reg">{reg}</span>
                                <span className="reg-chip-num">{width}-bit</span>
                            </span>
                            <span className="reg-chip-value" tabIndex={0} aria-label={`${reg} = ${short}, ${formatValue(v, width, 'hex')}`}>
                                {short}
                                <span className="reg-chip-hex" aria-hidden>{formatValue(v, width, 'hex')}</span>
                            </span>
                        </div>
                    )
                })}
            </div>}
            {id && <div className="reg-file">
                <div className="reg-subhead">Register file <span className="reg-subhead-id">{id}</span></div>
                <div className="reg-grid">
                    {listed.map(r => {
                        const isChanged = changed.has(stateKey(id, r))
                        const t = traced(r)
                        return (
                            <div key={r} className={`reg-chip${isChanged ? ' changed' : ''}${t.cls}`} style={t.style}>
                                <button className="reg-chip-name" onClick={() => toggle(r, 'hidden')} title={`Hide ${REG_NAMES[r]}`}>
                                    <span className="reg-chip-reg">{REG_NAMES[r]}</span>
                                    <span className="reg-chip-num">{r} · {formatRegNumber(r)}</span>
                                </button>
                                <span className="reg-chip-value" tabIndex={0} aria-label={`${REG_NAMES[r]} = ${toSigned(regs[r] >>> 0, 32)}, ${formatValue(regs[r], 32, 'hex')}`}>
                                    {toSigned(regs[r] >>> 0, 32)}
                                    <span className="reg-chip-hex" aria-hidden>{formatValue(regs[r], 32, 'hex')}</span>
                                </span>
                            </div>
                        )
                    })}
                </div>
                {hidden.length > 0 && (
                    <div className="reg-hidden">
                        <div className="reg-hidden-label">Hidden</div>
                        <div className="reg-hidden-list">
                            {hidden.map(r => (
                                <button key={r}
                                    className={`reg-hidden-name ${hiddenLook(regs[r], startValue(init, r), changed.has(stateKey(id, r)))}${traced(r).cls}`}
                                    style={traced(r).style}
                                    onClick={() => toggle(r, 'shown')}
                                    title={`${REG_NAMES[r]} / ${r} = ${toSigned(regs[r] >>> 0, 32)} (${formatValue(regs[r], 32, 'hex')}). Click to show.`}>
                                    {REG_NAMES[r]}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>}
        </Section>
    )
}

/**
 * Data memory: only the addresses that were preloaded or written. Starts collapsed,
 * and opens the first time an `lw` or `sw` is the current instruction. Addresses are
 * short hex in an outlined key field (`0x04`, as on the canvas), set apart from the
 * full 32-bit values; the format toggle changes only the values.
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
                : <table className="value-table state-table mem-table">
                    <thead>
                        <tr><th>Address</th><th colSpan={2}>Value</th></tr>
                    </thead>
                    <tbody>
                        {words.map(([addr, v]) => (
                            <tr key={addr}>
                                <th><span className="mem-addr" title={formatValue(addr, 32, 'hex')}>{formatAddress(addr)}</span></th>
                                <Word value={v} format={format} changed={changed.has(stateKey(id, addr))} />
                            </tr>
                        ))}
                    </tbody>
                  </table>}
        </Section>
    )
}
