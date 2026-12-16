import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { disassemble } from '#src/sim/tools/disassembler.ts'
import { formatAddress, formatValue } from '../shared/format.ts'
import { Icon } from '../shared/Icon.tsx'
import { InstrHex, InstrTokens } from '../tracing/InstrTokens.tsx'
import { pcPort } from '../session/program.ts'
import { useCycle, useSession } from '../session/SessionContext.ts'
import type { Simulator } from '#src/sim/simulator.ts'
import type { Circuit } from '#src/sim/types.ts'
import { formatEffect, type CycleRecord } from '../session/cycleRecord.ts'
import { cx } from '../shared/cx.ts'

/**
 * The strip under the canvas (Decisions/UI, "Program strip"), in two parts:
 * - **Focus**: the current instruction on a card, large, with its tokens linked to the
 *   datapath (InstrTokens), its word in hex lit bit by bit (InstrHex), and what the next
 *   Step will do. The previous instruction is a card tucked behind it; clicking that is
 *   Back. The step controls sit beside the cards (in the header while collapsed).
 * - **Program**: every loaded instruction, with a pointer at the running line, kept
 *   scrolled into view.
 * Collapsible. A circuit without an InstrMem has no program to show, so it gets the
 * ClockStrip instead: the cycle and the step controls.
 */
export function ProgramStrip() {
    const { records } = useCycle()
    const [open, setOpen] = useState(true)
    const current = records.at(-1)
    if (!current) return <ClockStrip />
    return (
        <section className={`program-strip${open ? '' : ' closed'}`} aria-label="Program">
            <div className="strip-head-row">
                <button className="section-head strip-head" onClick={() => setOpen(o => !o)} aria-expanded={open}>
                    <span className={`section-chevron${open ? '' : ' closed'}`}><Icon name="chevron" size="0.75rem" /></span>
                    Program
                    {!open && <span className="strip-head-current">
                        {current.tokens ? current.tokens.map(t => t.text).join('') : <span className="muted">— end of program —</span>}
                    </span>}
                </button>
                {!open && <StepControls inline />}
            </div>
            {open && (
                <div className="strip-body">
                    <div className="focus">
                        <CardStack row={current} prev={records.at(-2)} />
                        <StepControls />
                    </div>
                    <Listing pc={current.pc} />
                </div>
            )}
        </section>
    )
}

/**
 * The strip for a circuit with no program (the PC incrementer): one row with the cycle
 * count and the step controls. Step never stops, since there's no program to run off.
 */
function ClockStrip() {
    const { sim } = useCycle()
    return (
        <section className="program-strip clock-strip" aria-label="Clock">
            <div className="strip-head-row">
                <span className="section-head strip-head">
                    Clock
                    <span className="strip-head-current">Cycle <strong>{cycleText(sim.cycle)}</strong></span>
                    <span className="clock-hint">No program: each Step is one clock edge.</span>
                </span>
                <StepControls inline />
            </div>
        </section>
    )
}

/** Back, Step and Reset: a column beside the cards, or a row in the collapsed header. */
function StepControls({ inline = false }: { inline?: boolean }) {
    const { step, back, reset } = useSession()
    const { sim, canStep } = useCycle()
    return (
        <div className={`strip-controls${inline ? ' inline' : ''}`} role="group" aria-label="Step controls">
            <button className="tool tool-primary" onClick={step} disabled={!canStep} title="Step one cycle (→)">
                <Icon name="step" /><span>Step</span>
            </button>
            <button className="tool" onClick={back} disabled={!sim.canBack} title="Back one cycle (←)">
                <Icon name="back" /><span>Back</span>
            </button>
            <button className="tool" onClick={reset} title="Reset to cycle 0">
                <Icon name="reset" /><span>Reset</span>
            </button>
        </div>
    )
}

/** A cycle number as the strip shows it, three digits: `007`. */
const cycleText = (cycle: number) => String(cycle).padStart(3, '0')

/** Which way the cycle moved since the last render: one step forward, one back, or a jump (Reset, load). */
type Motion = 'fwd' | 'back' | 'none'
/** Where a card sits: in front (the current instruction) or tucked behind (the previous one). */
type Place = 'front' | 'back'
/** A card animating away: the old front card dropping (Back), or the old back card fading (Step). */
type Leaving = { row: CycleRecord; how: 'drop' | 'fade' }

/**
 * The current instruction's card, with the previous instruction's card tucked behind
 * it: only its header (cycle and instruction) shows, and clicking it steps back (as the
 * Back button). No previous card at cycle 0 or once the history runs out.
 *
 * Cards are keyed by cycle, so on a step of one cycle the same element moves between
 * front and back: CSS slides its frame and crossfades its two layouts (the front's
 * full contents and the back's header). Text doesn't move between them: interpolating
 * its positions didn't look right, so it fades.
 * Stepping scrolls the paper a line: it also brings a card in (up from below in front on
 * Step, down from above behind on Back) and sends one away (off the top on Step, sinking
 * under the front card on Back), kept in `leaving` until its animation ends. Reset and
 * program loads jump without animating.
 */
function CardStack({ row, prev }: { row: CycleRecord; prev?: CycleRecord }) {
    const { circuit, back } = useSession()
    const { sim } = useCycle()
    const behind = prev && sim.canBack ? prev : undefined
    // The rows last shown, to tell which way the cycle moved (React's "store information
    // from previous renders" pattern: set state while rendering, not in an effect).
    const [seen, setSeen] = useState<{ row: CycleRecord; behind?: CycleRecord; motion: Motion; leaving: Leaving[] }>(
        { row, behind, motion: 'none', leaving: [] })
    if (seen.row !== row) {
        const d = row.cycle - seen.row.cycle
        const motion: Motion = d === 1 ? 'fwd' : d === -1 ? 'back' : 'none'
        const gone: Leaving[] =
            motion === 'fwd' && seen.behind ? [{ row: seen.behind, how: 'fade' }]
            : motion === 'back' ? [{ row: seen.row, how: 'drop' }]
            : []
        setSeen({ row, behind, motion, leaving: [...seen.leaving.filter(l => l.row.cycle !== row.cycle && l.row.cycle !== behind?.cycle), ...gone] })
    }
    const done = (cycle: number) => setSeen(s => ({ ...s, leaving: s.leaving.filter(l => l.row.cycle !== cycle) }))

    const { first, last } = programSpan(sim, circuit)
    const card = (r: CycleRecord, place: Place, cls = '', onEnd?: () => void) => (
        <InstrCard key={r.cycle} row={r} place={place} cls={cls} torn={tornEdges(r, first, last)} onBack={back} onEnd={onEnd} />
    )
    return (
        <div className="card-stack">
            {seen.leaving.filter(l => l.how === 'fade').map(l => card(l.row, 'back', 'fade', () => done(l.row.cycle)))}
            {behind && card(behind, 'back', seen.motion === 'back' ? 'tuck' : '')}
            {card(row, 'front', seen.motion === 'fwd' ? 'enter' : '')}
            {seen.leaving.filter(l => l.how === 'drop').map(l => card(l.row, 'front', 'drop', () => done(l.row.cycle)))}
        </div>
    )
}

/** The first and last loaded instruction addresses, or undefined with no program. */
function programSpan(sim: Simulator, circuit: Circuit): { first?: number; last?: number } {
    const imem = pcPort(circuit)?.imem
    const addrs = [...(imem ? sim.inspect<Map<number, number>>(imem)?.keys() ?? [] : [])]
    return addrs.length ? { first: Math.min(...addrs), last: Math.max(...addrs) } : {}
}

/**
 * The card's torn edges, as classes: the program is a strip of paper the cards are torn
 * from, so a card is torn on each side that joined another instruction. The first
 * instruction is torn only along the bottom, the last only along the top. The
 * end-of-program card isn't from the strip, so it's plain.
 */
function tornEdges(row: CycleRecord, first?: number, last?: number): string {
    if (row.word === null || first === undefined || last === undefined) return ''
    return cx(row.pc > first && 'torn-top', row.pc < last && 'torn-bottom')
}

/** A row's instruction as plain text, or the end-of-program line. */
const plainText = (row: CycleRecord) => row.tokens ? row.tokens.map(t => t.text).join('') : '— end of program —'

/**
 * One instruction card, in front (everything, the tokens linked to the datapath) or
 * tucked behind (a header of cycle and instruction; clicking it is Back). Both layouts
 * are always there, so CSS can crossfade them when the card changes place.
 */
function InstrCard({ row, place, cls, torn, onBack, onEnd }: {
    row: CycleRecord; place: Place; cls: string
    /** Torn-edge classes (tornEdges), e.g. 'torn-top torn-bottom'. */
    torn: string
    onBack(): void; onEnd?: () => void
}) {
    const front = place === 'front'
    const away = cls === 'drop' || cls === 'fade'
    const live = front && !away
    const clickable = !front && !away
    const effect = row.effect ? formatEffect(row.effect) : null
    return (
        <div className={cx('instr-card', place, cls, torn)} data-card={away ? undefined : row.cycle} data-place={place}
            aria-hidden={away || undefined}
            onAnimationEnd={e => { if (away && e.target === e.currentTarget) onEnd?.() }}
            {...clickable && {
                role: 'button', tabIndex: 0, title: `Back to cycle ${row.cycle}`, onClick: onBack,
                onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onBack() } },
            }}>
            <div className="ic-front" aria-hidden={!front || undefined}>
                <div className="focus-meta">
                    <span>Cycle <strong>{cycleText(row.cycle)}</strong></span>
                    <span>PC <strong>{formatValue(row.pc, 32, 'hex')}</strong></span>
                </div>
                {row.tokens && row.word !== null ? <>
                    <div className="focus-instr">{live ? <InstrTokens tokens={row.tokens} /> : plainText(row)}</div>
                    <div className="focus-hex"><InstrHex word={row.word} /></div>
                    <div className="focus-effect">
                        <span className="focus-effect-label">On Step</span>
                        {effect ?? <span className="muted">no register, memory or branch effect</span>}
                    </div>
                </> : <div className="focus-instr muted">— end of program —</div>}
            </div>
            <div className="ic-head" aria-hidden={front || undefined}>
                <span className="ic-head-cycle">{cycleText(row.cycle)}</span>
                <span className="ic-head-instr">{plainText(row)}</span>
                <span className="ic-head-hint"><Icon name="back" size="0.75rem" />Back</span>
            </div>
        </div>
    )
}

/** The listing's marker for the line at the PC: `PC ▶`. */
const PcPointer = () => <><span className="listing-pointer-pc">PC</span>▶</>

/**
 * Every loaded instruction in address order, the one at the PC marked `PC ▶` and kept
 * in view. Past the last instruction the marker sits on the end-of-program line.
 * The marker and its highlight are one element that slides between lines when the PC
 * moves, rather than each line lighting up on its own.
 */
function Listing({ pc }: { pc: number }) {
    const { circuit } = useSession()
    const { sim } = useCycle()
    const scroller = useRef<HTMLDivElement>(null)
    const marker = useRef<HTMLDivElement>(null)
    const imem = pcPort(circuit)?.imem
    const program = [...(imem ? sim.inspect<Map<number, number>>(imem) ?? new Map<number, number>() : new Map<number, number>())]
        .sort(([a], [b]) => a - b)
    const ended = program.length === 0 || pc > program[program.length - 1][0]

    // Keep the running line in view, in the middle where it can be, whenever it moves or
    // the program changes. Measured against the listing itself: a line's offsetTop
    // counts from a further ancestor, which scrolled the listing to its bottom.
    // Move the marker onto the line at the PC, measured like the scroll below. Set on the
    // element directly, before paint; its CSS transition does the slide. The first
    // placement jumps, so the marker doesn't fly in from the top.
    useLayoutEffect(() => {
        const el = scroller.current, mark = marker.current
        const line = el?.querySelector<HTMLElement>('.listing-line.current')
        if (!el || !mark || !line) return
        const top = line.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop
        const placed = mark.dataset.placed === 'true'
        if (!placed) mark.style.transition = 'none'
        mark.style.transform = `translateY(${top}px)`
        mark.style.height = `${line.offsetHeight}px`
        if (!placed) {
            void mark.offsetHeight   // commit the jump before turning the transition back on
            mark.style.transition = ''
            mark.dataset.placed = 'true'
        }
    })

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
            <div className="listing-marker" ref={marker} aria-hidden><span className="listing-pointer"><PcPointer /></span></div>
            {program.map(([addr, word]) => {
                const here = addr === pc
                return (
                    <div key={addr} className={`listing-line${here ? ' current' : ''}`} aria-current={here ? 'step' : undefined}>
                        <span aria-hidden />
                        <span className="listing-addr">{formatAddress(addr)}</span>
                        <span className="listing-word">{formatValue(word, 32, 'hex')}</span>
                        <span className="listing-text">{disassemble(word)}</span>
                    </div>
                )
            })}
            <div className={`listing-line listing-end${ended ? ' current' : ''}`}>
                <span aria-hidden />
                <span className="listing-text muted">— end of program —</span>
            </div>
        </div>
    )
}
