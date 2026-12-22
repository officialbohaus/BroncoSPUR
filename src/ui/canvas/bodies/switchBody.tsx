// The SwitchBank node as a row of switches: each signal gets a row beside the output
// port it drives, showing its name and value. Clicking a row sets the signal (a 1-bit
// signal flips, a wider one counts up and wraps), between clock edges, through
// Simulator.set(). Following the control rule, a switch is amber when it's nonzero and
// used this cycle, dim otherwise.
import { useSession } from '../../workbench/SessionContext.ts'
import type { BodyDef } from './types.ts'
import { cx } from '../../shared/cx.ts'
import { NO_VALUE } from '../../shared/format.ts'

const ROW = 24      // the right-side port pitch (portGrid: at least 24px apart on a card)
const HEAD = 28     // room above the first row for the title

/** A SwitchBank's signals and their widths (its `signals` param; one 1-bit `out` by default). */
const signalsOf = (params: Record<string, any>): Record<string, number> => params.signals ?? { out: 1 }

/** SwitchBank: a switch per signal beside its output port. Clicking one sets the signal between clock edges. */
export const switchBankBody: BodyDef = {
    size: ({ params }) => ({ w: 136, h: HEAD + Object.keys(signalsOf(params)).length * ROW }),
    bareSides: ['right'],
    className: 'body-switches',
    Body({ id, name: title, params, hasValues, state, portY, isActive }) {
        const { set } = useSession()
        const values = (state ?? {}) as Record<string, number>
        return (
            <>
                <span className="body-switches-head">
                    <span className="node-title">{title}</span> <span className="body-muted">Manual control</span>
                </span>
                {Object.entries(signalsOf(params)).map(([name, width]) => {
                    const value = values[name] ?? 0
                    const next = (value + 1) % 2 ** width
                    const lit = value !== 0 && isActive(`${id}.${name}`)
                    return (
                        <button key={name} className={cx('body-switch nodrag nopan', lit && 'body-lit')}
                            style={{ top: portY(name) - ROW / 2, height: ROW }}
                            onClick={e => { e.stopPropagation(); set(id, name, next) }}
                            disabled={!hasValues}
                            aria-pressed={width === 1 && hasValues ? value === 1 : undefined}
                            title={hasValues ? `${name} = ${value}. Click to set it to ${next}.` : name}>
                            <span className="body-switch-name">{name}</span>
                            {!hasValues ? <span className="body-switch-value">{NO_VALUE}</span> : width === 1
                                ? <span className={cx('body-toggle', Boolean(value) && 'on')} aria-hidden><span className="body-toggle-knob" /></span>
                                : <span className="body-switch-value">{value.toString(2).padStart(width, '0')}</span>}
                        </button>
                    )
                })}
            </>
        )
    },
}
