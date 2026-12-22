import { useState } from 'react'
import { formatValue } from '../shared/format.ts'
import { Icon } from '../shared/Icon.tsx'
import { InstrHex, InstrTokens } from '../tracing/InstrTokens.tsx'
import { pcPort } from '#src/session/program.ts'
import { useCircuit, useCycle, useSession } from '../workbench/SessionContext.ts'
import type { Cycle, ReadonlyCircuit } from '#src/sim/cycle.ts'
import type { CycleRecord } from '#src/session/cycleRecord.ts'
import { cx } from '../shared/cx.ts'
import { cycleText } from './cycleText.ts'
import { formatEffect } from './effectText.ts'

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
export function CardStack({ row, prev }: { row: CycleRecord; prev?: CycleRecord }) {
    const { back } = useSession()
    const circuit = useCircuit()
    const { cycle, canBack } = useCycle()
    const behind = prev && canBack ? prev : undefined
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
    const done = (number: number) => setSeen(s => ({ ...s, leaving: s.leaving.filter(l => l.row.cycle !== number) }))

    const { first, last } = programSpan(cycle, circuit)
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
function programSpan(cycle: Cycle | null, circuit: ReadonlyCircuit): { first?: number; last?: number } {
    const imem = pcPort(circuit)?.imem
    const addrs = [...(imem ? cycle?.inspect<Map<number, number>>(imem)?.keys() ?? [] : [])]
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
