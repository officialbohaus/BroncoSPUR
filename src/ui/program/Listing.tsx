import { useEffect, useLayoutEffect, useRef } from 'react'
import { disassemble } from '#src/sim/tools/disassembler.ts'
import { formatAddress, formatValue } from '../shared/format.ts'
import { pcPort } from '#src/session/program.ts'
import { useCycle, useSession } from '../workbench/SessionContext.ts'
import { cx } from '../shared/cx.ts'

/** The listing's marker for the line at the PC: `PC ▶`. */
const PcPointer = () => <><span className="listing-pointer-pc">PC</span>▶</>

/**
 * Every loaded instruction in address order, the one at the PC marked `PC ▶` and kept
 * in view. Past the last instruction the marker sits on the end-of-program line.
 * The marker and its highlight are one element that slides between lines when the PC
 * moves, rather than each line lighting up on its own.
 */
export function Listing({ pc }: { pc: number }) {
    const { circuit } = useSession()
    const { cycle } = useCycle()
    const scroller = useRef<HTMLDivElement>(null)
    const marker = useRef<HTMLDivElement>(null)
    const imem = pcPort(circuit)?.imem
    const program = [...(imem ? cycle.inspect<Map<number, number>>(imem) ?? new Map<number, number>() : new Map<number, number>())]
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
                    <div key={addr} className={cx('listing-line', here && 'current')} aria-current={here ? 'step' : undefined}>
                        <span aria-hidden />
                        <span className="listing-addr">{formatAddress(addr)}</span>
                        <span className="listing-word">{formatValue(word, 32, 'hex')}</span>
                        <span className="listing-text">{disassemble(word)}</span>
                    </div>
                )
            })}
            <div className={cx('listing-line listing-end', ended && 'current')}>
                <span aria-hidden />
                <span className="listing-text muted">— end of program —</span>
            </div>
        </div>
    )
}
