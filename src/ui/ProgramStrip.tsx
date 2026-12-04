import { useEffect, useRef, useState } from 'react'
import { disassemble } from '#src/sim/tools/disassembler.ts'
import { formatAddress, formatValue } from './format.ts'
import { Icon } from './Icon.tsx'
import { InstrHex, InstrTokens } from './InstrTokens.tsx'
import { pcPort } from './program.ts'
import { useSim } from './SimContext.ts'
import { formatEffect, type TraceRow } from './trace.ts'

/**
 * The strip under the canvas (Decisions/UI, "Instruction tracing"), in two parts:
 * - **Focus**: the current instruction, large, with its tokens linked to the datapath
 *   (InstrTokens), its word in hex lit bit by bit (InstrHex), and what the next Step
 *   will do.
 * - **Program**: every loaded instruction, with a pointer at the running line, kept
 *   scrolled into view.
 * Collapsible; renders nothing for a circuit without an InstrMem.
 */
export function ProgramStrip() {
    const { trace } = useSim()
    const [open, setOpen] = useState(true)
    const current = trace.at(-1)
    if (!current) return null
    return (
        <section className={`program-strip${open ? '' : ' closed'}`} aria-label="Program">
            <button className="section-head strip-head" onClick={() => setOpen(o => !o)} aria-expanded={open}>
                <span className={`section-chevron${open ? '' : ' closed'}`}><Icon name="chevron" size="0.75rem" /></span>
                Program
                {!open && <span className="strip-head-current">
                    {current.tokens ? current.tokens.map(t => t.text).join('') : <span className="muted">— end of program —</span>}
                </span>}
            </button>
            {open && (
                <div className="strip-body">
                    <Focus row={current} />
                    <Listing pc={current.pc} />
                </div>
            )}
        </section>
    )
}

/** The current instruction, enlarged, and the effect it has on Step. */
function Focus({ row }: { row: TraceRow }) {
    const effect = row.effect ? formatEffect(row.effect) : null
    return (
        <div className="focus">
            <div className="focus-meta">
                <span>Cycle <strong>{String(row.cycle).padStart(3, '0')}</strong></span>
                <span>PC <strong>{formatValue(row.pc, 32, 'hex')}</strong></span>
            </div>
            {row.tokens && row.word !== null ? <>
                <div className="focus-instr"><InstrTokens tokens={row.tokens} /></div>
                <div className="focus-hex"><InstrHex word={row.word} /></div>
                <div className="focus-effect">
                    <span className="focus-effect-label">On Step</span>
                    {effect ?? <span className="muted">no register, memory or branch effect</span>}
                </div>
            </> : <div className="focus-instr muted">— end of program —</div>}
        </div>
    )
}

/** Every loaded instruction in address order, the running one marked and kept in view. */
function Listing({ pc }: { pc: number }) {
    const { sim, circuit } = useSim()
    const scroller = useRef<HTMLDivElement>(null)
    const imem = pcPort(circuit)?.imem
    const program = [...(imem ? sim.inspect<Map<number, number>>(imem) ?? new Map<number, number>() : new Map<number, number>())]
        .sort(([a], [b]) => a - b)
    const ended = program.length === 0 || pc > program[program.length - 1][0]

    // Keep the running line in view, in the middle where it can be, whenever it moves or
    // the program changes. Measured against the listing itself: a line's offsetTop
    // counts from a further ancestor, which scrolled the listing to its bottom.
    useEffect(() => {
        const el = scroller.current
        const line = el?.querySelector<HTMLElement>('.listing-line.current')
        if (!el || !line) return
        const offset = line.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop
        const target = Math.max(0, offset - (el.clientHeight - line.offsetHeight) / 2)
        if (Math.abs(el.scrollTop - target) > 1) el.scrollTo({ top: target, behavior: 'smooth' })
    })

    return (
        <div className="listing" ref={scroller} aria-label="Program listing">
            {program.map(([addr, word]) => {
                const here = addr === pc
                return (
                    <div key={addr} className={`listing-line${here ? ' current' : ''}`} aria-current={here ? 'step' : undefined}>
                        <span className="listing-pointer" aria-hidden>{here ? '▶' : ''}</span>
                        <span className="listing-addr">{formatAddress(addr)}</span>
                        <span className="listing-word">{formatValue(word, 32, 'hex')}</span>
                        <span className="listing-text">{disassemble(word)}</span>
                    </div>
                )
            })}
            <div className={`listing-line listing-end${ended ? ' current' : ''}`}>
                <span className="listing-pointer" aria-hidden>{ended ? '▶' : ''}</span>
                <span className="listing-text muted">— end of program —</span>
            </div>
        </div>
    )
}
