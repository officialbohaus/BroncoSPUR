import { useState } from 'react'
import { errorsIn } from '#src/sim/checkCircuit.ts'
import { Icon } from '../shared/Icon.tsx'
import { cx } from '../shared/cx.ts'
import { useCycle } from '../workbench/SessionContext.ts'

/**
 * Why the circuit can't run: every error in it, over the canvas. It can't be dismissed, only
 * folded to its first line, and it goes when the errors do. Warnings aren't listed, since a
 * circuit runs with them.
 */
export function ProblemList() {
    const { problems } = useCycle()
    const [open, setOpen] = useState(true)
    const errors = errorsIn(problems)
    if (errors.length === 0) return null
    return (
        <section className="notice problem-list" aria-label="Problems with this circuit">
            <button className="problem-list-head" onClick={() => setOpen(o => !o)} aria-expanded={open}>
                <span className={cx('section-chevron', !open && 'closed')}><Icon name="chevron" size="0.75rem" /></span>
                <strong>{errors.length} problem{errors.length === 1 ? '' : 's'}</strong>
                <span className="muted">Step is off</span>
            </button>
            {/* The index is a fine key: the list is replaced whole, and two problems can read the same. */}
            {open && <ul>{errors.map((p, i) => <li key={i}>{p.message}</li>)}</ul>}
        </section>
    )
}
