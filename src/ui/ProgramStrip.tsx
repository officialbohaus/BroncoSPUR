import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { disassemble } from '#src/sim/tools/disassembler.ts'
import { formatAddress, formatValue } from './format.ts'
import { Icon } from './Icon.tsx'
import { InstrHex, InstrTokens } from './InstrTokens.tsx'
import { pcPort } from './program.ts'
import { useSim } from './SimContext.ts'
import { formatEffect, type TraceRow } from './trace.ts'

/**
 * The strip under the canvas (Decisions/UI, "Program strip"), in two parts:
 * - **Focus**: the current instruction on a card, large, with its tokens linked to the
 *   datapath (InstrTokens), its word in hex lit bit by bit (InstrHex), and what the next
 *   Step will do. The previous instruction is a card tucked behind it; clicking that is
 *   Back. The step controls sit beside the cards (in the header while collapsed).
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
                        <CardStack row={current} prev={trace.at(-2)} />
                        <StepControls />
                    </div>
                    <Listing pc={current.pc} />
                </div>
            )}
        </section>
    )
}

/** Back, Step and Reset: a column beside the cards, or a row in the collapsed header. */
function StepControls({ inline = false }: { inline?: boolean }) {
    const { sim, canStep, step, back, reset } = useSim()
    return (
        <div className={`strip-controls${inline ? ' inline' : ''}`} role="group" aria-label="Step controls">
            <button className="tool tool-primary" onClick={step} disabled={!canStep} title="Step one cycle">
                <Icon name="step" /><span>Step</span>
            </button>
            <button className="tool" onClick={back} disabled={!sim.canBack} title="Back one cycle">
                <Icon name="back" /><span>Back</span>
            </button>
            <button className="tool" onClick={reset} title="Reset to cycle 0">
                <Icon name="reset" /><span>Reset</span>
            </button>
        </div>
    )
}

const cycleText = (cycle: number) => String(cycle).padStart(3, '0')

type Motion = 'fwd' | 'back' | 'none'
type Place = 'front' | 'back'
/** A card animating away: the old front card dropping (Back), or the old back card fading (Step). */
type Leaving = { row: TraceRow; how: 'drop' | 'fade' }

const FLIP_MS = 220
const FLIP_EASE = 'cubic-bezier(.2, .8, .2, 1)'

/**
 * The current instruction's card, with the previous instruction's card tucked behind
 * it: only its header (cycle and instruction) shows, and clicking it steps back (as the
 * Back button). No previous card at cycle 0 or once the history runs out.
 *
 * Cards are keyed by cycle, so on a step of one cycle the same element moves between
 * front and back: CSS slides its frame and fades the parts only the front shows, and
 * the layout effect below flies the cycle number and instruction between the two
 * layouts (FLIP: measured where they were, then animated from there to where they are).
 * Stepping also brings a card in (rising in front on Step, sliding in behind on Back)
 * and sends one away (dropping out on Back, fading behind on Step), kept in `leaving`
 * until its animation ends. Reset and program loads jump without animating.
 */
function CardStack({ row, prev }: { row: TraceRow; prev?: TraceRow }) {
    const { sim, back } = useSim()
    const behind = prev && sim.canBack ? prev : undefined
    // The rows last shown, to tell which way the cycle moved (React's "store information
    // from previous renders" pattern: set state while rendering, not in an effect).
    const [seen, setSeen] = useState<{ row: TraceRow; behind?: TraceRow; motion: Motion; leaving: Leaving[] }>(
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

    // FLIP the shared parts of any card that changed place. Offsets are measured within
    // the card, since its frame moves by its own transition.
    const stack = useRef<HTMLDivElement>(null)
    const last = useRef(new Map<string, { place: string; parts: Map<string, DOMRect> }>())
    useLayoutEffect(() => {
        const el = stack.current
        if (!el) return
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches
        const next = new Map<string, { place: string; parts: Map<string, DOMRect> }>()
        for (const card of el.querySelectorAll<HTMLElement>('[data-card]')) {
            const box = card.getBoundingClientRect()
            const parts = new Map<string, DOMRect>()
            for (const part of card.querySelectorAll<HTMLElement>('[data-flip]')) {
                const r = part.getBoundingClientRect()
                parts.set(part.dataset.flip!, new DOMRect(r.left - box.left, r.top - box.top, r.width, r.height))
            }
            const id = card.dataset.card!, place = card.dataset.place!
            const before = last.current.get(id)
            if (before && before.place !== place && !still) {
                for (const part of card.querySelectorAll<HTMLElement>('[data-flip]')) {
                    const from = before.parts.get(part.dataset.flip!), to = parts.get(part.dataset.flip!)
                    if (!from || !to || to.width === 0) continue
                    const k = from.width / to.width
                    part.animate([
                        { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${k})` },
                        { transform: 'none' },
                    ], { duration: FLIP_MS, easing: FLIP_EASE })
                }
            }
            next.set(id, { place, parts })
        }
        last.current = next
    })

    const card = (r: TraceRow, place: Place, cls = '', onEnd?: () => void) => (
        <InstrCard key={r.cycle} row={r} place={place} cls={cls} onBack={back} onEnd={onEnd} />
    )
    return (
        <div className="card-stack" ref={stack}>
            {seen.leaving.filter(l => l.how === 'fade').map(l => card(l.row, 'back', 'fade', () => done(l.row.cycle)))}
            {behind && card(behind, 'back', seen.motion === 'back' ? 'tuck' : '')}
            {card(row, 'front', seen.motion === 'fwd' ? 'enter' : '')}
            {seen.leaving.filter(l => l.how === 'drop').map(l => card(l.row, 'front', 'drop', () => done(l.row.cycle)))}
        </div>
    )
}

const plainText = (row: TraceRow) => row.tokens ? row.tokens.map(t => t.text).join('') : '— end of program —'

/**
 * One instruction card, in front (everything, the tokens linked to the datapath) or
 * tucked behind (a header of cycle and instruction; clicking it is Back). Both layouts
 * are always there, so the shared parts (`data-flip`) can fly from one to the other.
 */
function InstrCard({ row, place, cls, onBack, onEnd }: {
    row: TraceRow; place: Place; cls: string; onBack(): void; onEnd?: () => void
}) {
    const front = place === 'front'
    const away = cls === 'drop' || cls === 'fade'
    const live = front && !away
    const clickable = !front && !away
    const effect = row.effect ? formatEffect(row.effect) : null
    const flip = (name: string, on: boolean) => on ? { 'data-flip': name } : {}
    return (
        <div className={`instr-card ${place}${cls ? ` ${cls}` : ''}`} data-card={away ? undefined : row.cycle} data-place={place}
            aria-hidden={away || undefined}
            onAnimationEnd={e => { if (away && e.target === e.currentTarget) onEnd?.() }}
            {...clickable && {
                role: 'button', tabIndex: 0, title: `Back to cycle ${row.cycle}`, onClick: onBack,
                onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onBack() } },
            }}>
            <div className="ic-front" aria-hidden={!front || undefined}>
                <div className="focus-meta">
                    <span><span className="ic-fade">Cycle </span><strong className="ic-shared" {...flip('cycle', front)}>{cycleText(row.cycle)}</strong></span>
                    <span className="ic-fade">PC <strong>{formatValue(row.pc, 32, 'hex')}</strong></span>
                </div>
                {row.tokens && row.word !== null ? <>
                    <div className="focus-instr"><span className="ic-shared" {...flip('instr', front)}>
                        {live ? <InstrTokens tokens={row.tokens} /> : plainText(row)}
                    </span></div>
                    <div className="focus-hex ic-fade"><InstrHex word={row.word} /></div>
                    <div className="focus-effect ic-fade">
                        <span className="focus-effect-label">On Step</span>
                        {effect ?? <span className="muted">no register, memory or branch effect</span>}
                    </div>
                </> : <div className="focus-instr muted"><span className="ic-shared" {...flip('instr', front)}>— end of program —</span></div>}
            </div>
            <div className="ic-head" aria-hidden={front || undefined}>
                <span className="ic-head-cycle" {...flip('cycle', !front)}>{cycleText(row.cycle)}</span>
                <span className="ic-head-instr"><span {...flip('instr', !front)}>{plainText(row)}</span></span>
                <span className="ic-head-hint"><Icon name="back" size="0.75rem" />Back</span>
            </div>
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
