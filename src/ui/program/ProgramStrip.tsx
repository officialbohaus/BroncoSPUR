import { useState } from 'react'
import { Icon } from '../shared/Icon.tsx'
import { useCycle, useSession } from '../workbench/SessionContext.ts'
import { CardStack } from './CardStack.tsx'
import { cycleText } from './cycleText.ts'
import { Listing } from './Listing.tsx'
import { cx } from '../shared/cx.ts'
import { NO_VALUE } from '../shared/format.ts'

/**
 * The strip under the canvas (Decisions/UI, "Program strip"), in two parts:
 * - **Focus**: the current instruction on a card, large, with its tokens linked to the
 *   datapath (InstrTokens), its word in hex lit bit by bit (InstrHex), and what the next
 *   Step will do. The previous instruction is a card tucked behind it; clicking that is
 *   Back. The step controls sit beside the cards (in the header while collapsed).
 * - **Program**: every loaded instruction, with a pointer at the running line, kept
 *   scrolled into view.
 * Collapsible. A circuit without an InstrMem has no program to show, so it gets the
 * ClockStrip instead: the cycle and the step controls. So does one that can't run.
 */
export function ProgramStrip() {
    const { records } = useCycle()
    const [open, setOpen] = useState(true)
    const current = records.at(-1)
    if (!current) return <ClockStrip />
    return (
        <section className={cx('program-strip', !open && 'closed')} aria-label="Program">
            <div className="strip-head-row">
                <button className="section-head strip-head" onClick={() => setOpen(o => !o)} aria-expanded={open}>
                    <span className={cx('section-chevron', !open && 'closed')}><Icon name="chevron" size="0.75rem" /></span>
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
 * Also shown for any circuit that can't run, with no count and every control off.
 */
function ClockStrip() {
    const { cycle } = useCycle()
    return (
        <section className="program-strip clock-strip" aria-label="Clock">
            <div className="strip-head-row">
                <span className="section-head strip-head">
                    Clock
                    <span className="strip-head-current">Cycle <strong>{cycle ? cycleText(cycle.number) : NO_VALUE}</strong></span>
                    <span className="clock-hint">{cycle ? 'No program: each Step is one clock edge.' : 'This circuit can’t run until its problems are fixed.'}</span>
                </span>
                <StepControls inline />
            </div>
        </section>
    )
}

/** Back, Step and Reset: a column beside the cards, or a row in the collapsed header. */
function StepControls({ inline = false }: { inline?: boolean }) {
    const { step, back, reset } = useSession()
    const { cycle, canStep, canBack } = useCycle()
    return (
        <div className={cx('strip-controls', inline && 'inline')} role="group" aria-label="Step controls">
            <button className="tool tool-primary" onClick={step} disabled={!canStep} title="Step one cycle (→)">
                <Icon name="step" /><span>Step</span>
            </button>
            <button className="tool" onClick={back} disabled={!canBack} title="Back one cycle (←)">
                <Icon name="back" /><span>Back</span>
            </button>
            <button className="tool" onClick={reset} disabled={!cycle} title="Reset to cycle 0">
                <Icon name="reset" /><span>Reset</span>
            </button>
        </div>
    )
}
