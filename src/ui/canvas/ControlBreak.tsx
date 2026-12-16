// Control wires drawn "broken", as in an
// architectural drawing. Instead of the whole route, a control wire is two short
// stubs: one leaving the Control output, and one leaving the port it drives, each
// ending in a break mark (//). The driven port's chip is the entry point: it's amber
// and names the signal and its value (`ALUSrc | 1`, see ComponentNode). Control
// signals matter, but they don't need to be traced like data. Hovering either chip
// lights both stubs and shows the full path, dashed, so a signal can still be followed.
// Control wires are also left out of routing, so data wires get the room back.
import { BaseEdge, getSmoothStepPath, Position } from '@xyflow/react'
import { cx } from '../shared/cx.ts'

const STUB = 22      // stub length, px
const TICK = 4       // half-length of a break tick
const TICK_GAP = 2.5 // half the gap between the two ticks

type Pt = { x: number; y: number }

/** The unit direction a port on each side faces, out of the node. */
const DIR: Record<Position, Pt> = {
    [Position.Top]: { x: 0, y: -1 },
    [Position.Bottom]: { x: 0, y: 1 },
    [Position.Left]: { x: -1, y: 0 },
    [Position.Right]: { x: 1, y: 0 },
}

/** A stub from a port out along `side`, and the break mark (two slanted ticks) at its end. */
function stub(port: Pt, side: Position): { d: string; end: Pt } {
    const dir = DIR[side]
    const end = { x: port.x + dir.x * STUB, y: port.y + dir.y * STUB }
    const n = { x: -dir.y, y: dir.x }   // perpendicular
    const tick = (o: number) => {
        const c = { x: end.x - dir.x * o, y: end.y - dir.y * o }
        // slanted: perpendicular, leaned along the wire
        const a = { x: c.x + n.x * TICK + dir.x * 2, y: c.y + n.y * TICK + dir.y * 2 }
        const b = { x: c.x - n.x * TICK - dir.x * 2, y: c.y - n.y * TICK - dir.y * 2 }
        return `M ${a.x} ${a.y} L ${b.x} ${b.y}`
    }
    return {
        d: `M ${port.x} ${port.y} L ${end.x} ${end.y} ${tick(-TICK_GAP)} ${tick(TICK_GAP)}`,
        end: { x: end.x + dir.x * 3, y: end.y + dir.y * 3 },
    }
}

/** Where a control wire's ends are, and how lit it is. */
type ControlBreakProps = {
    id: string
    source: Pt; sourcePosition: Position
    target: Pt; targetPosition: Position
    /** Lit: the Control output's chip or the driven port's chip is hovered. */
    lit: boolean
    /** Used this cycle (active-wire highlighting). */
    active: boolean
    /** On a shown field trace (the mnemonic's): its hue. The full path shows, in that hue. */
    traceColor?: string
}

/**
 * A control wire drawn broken: a stub with a break mark at each end. While lit or on a
 * trace, the full path is drawn too, dashed, so the signal can be followed.
 * Amber while lit, or while the signal is used and nonzero; faint otherwise. On a trace
 * and not lit, it takes the trace's hue.
 */
export function ControlBreak({ id, source, sourcePosition, target, targetPosition, lit, active, traceColor }: ControlBreakProps) {
    const traced = traceColor !== undefined
    const from = stub(source, sourcePosition)
    const to = stub(target, targetPosition)
    const stroke = traced && !lit ? traceColor : lit || active ? 'var(--control)' : 'var(--control-faint)'
    const [full] = getSmoothStepPath({
        sourceX: source.x, sourceY: source.y, sourcePosition,
        targetX: target.x, targetY: target.y, targetPosition, borderRadius: 0,
    })
    return (
        <>
            {(lit || traced) && <path d={full} className={cx('body-control-trace', traced && !lit && 'body-control-trace-field')}
                style={traced && !lit ? { stroke: traceColor } : undefined} />}
            <BaseEdge id={id} path={`${from.d} ${to.d}`} interactionWidth={10}
                style={{ stroke, strokeWidth: lit || traced ? 2 : 1.25, fill: 'none', transition: 'stroke 0.6s ease' }} />
        </>
    )
}
