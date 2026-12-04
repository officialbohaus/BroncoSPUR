import { useEffect, useRef, useState } from 'react'
import { formatValue } from './format.ts'
import { Icon } from './Icon.tsx'
import { InstrHex, InstrTokens } from './InstrTokens.tsx'
import { useSim } from './SimContext.ts'
import { formatEffect, type TraceRow } from './trace.ts'

/**
 * The trace strip under the canvas (Decisions/UI, "Instruction tracing"): one row
 * per cycle, newest at the bottom, scrolled to keep the current row in view. The
 * current row's effect is pending (it happens on Step). Clicking a past row steps
 * back to it. The current instruction's tokens link to the datapath (InstrTokens), and
 * its word is shown in hex underneath, lit bit by bit by the shown traces (InstrHex).
 * Collapsible; renders nothing for a circuit without an InstrMem.
 */
export function TraceStrip() {
    const { trace, backTo } = useSim()
    const [open, setOpen] = useState(true)
    const scroller = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const el = scroller.current
        if (el) el.scrollTop = el.scrollHeight
    }, [trace, open])

    if (trace.length === 0) return null
    const current = trace[trace.length - 1]

    return (
        <section className={`trace-strip${open ? '' : ' closed'}`} aria-label="Trace">
            <button className="section-head trace-head" onClick={() => setOpen(o => !o)} aria-expanded={open}>
                <span className={`section-chevron${open ? '' : ' closed'}`}><Icon name="chevron" size="0.75rem" /></span>
                Trace
                {!open && <span className="trace-head-current"><Instruction row={current} /></span>}
            </button>
            {open && (
                <div className="trace-scroll" ref={scroller}>
                    <table className="trace-table">
                        <thead>
                            <tr><th>Cycle</th><th>PC</th><th>Instruction</th><th>Effect</th></tr>
                        </thead>
                        <tbody>
                            {trace.map(row => row === current
                                ? <Row key={row.cycle} row={row} current />
                                : <Row key={row.cycle} row={row} onClick={() => backTo(row.cycle)} />)}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}

function Row({ row, current = false, onClick }: { row: TraceRow; current?: boolean; onClick?(): void }) {
    const effect = row.effect ? formatEffect(row.effect) : ''
    return (
        <tr className={current ? 'trace-current' : 'trace-past'}
            {...(onClick && {
                onClick,
                tabIndex: 0,
                title: `Go back to cycle ${row.cycle}`,
                onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } },
            })}>
            <td className="trace-cycle">{String(row.cycle).padStart(3, '0')}</td>
            <td className="trace-pc">{formatValue(row.pc, 32, 'hex')}</td>
            <td className="trace-instr">
                <Instruction row={row} linked={current} />
                {current && row.word !== null && <div className="trace-hex"><InstrHex word={row.word} /></div>}
            </td>
            <td className={`trace-effect${current ? ' pending' : ''}`}
                title={current && effect ? 'Happens on Step' : undefined}>{effect}</td>
        </tr>
    )
}

/** The instruction's text; only the current one links to the datapath (past rows' values are gone). */
function Instruction({ row, linked = false }: { row: TraceRow; linked?: boolean }) {
    if (!row.tokens) return <span className="muted">— end of program —</span>
    return linked ? <InstrTokens tokens={row.tokens} /> : <>{row.tokens.map((t, i) => <span key={i}>{t.text}</span>)}</>
}
