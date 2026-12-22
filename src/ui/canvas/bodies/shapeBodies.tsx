// The drawn outlines (Decisions/UI, "Schematic visuals"): a trapezoid mux drawn as a
// switch, the notched ALU, and a slanted slice. The memories are in memoryBodies.tsx and
// Control in controlBody.tsx; index.ts maps each type to its body.
import { ALU_OP } from '#src/sim/shared/aluOps.ts'
import type { BodyDef } from './types.ts'
import { NodeName } from './parts.tsx'
import { cx } from '../../shared/cx.ts'
import { NO_VALUE } from '../../shared/format.ts'

// ---------- shared ----------

/** The ALU's operations, in the order its op strip shows them, with the glyph for each. */
const OPS: { name: keyof typeof ALU_OP; glyph: string }[] = [
    { name: 'and', glyph: '&' },
    { name: 'or', glyph: '|' },
    { name: 'add', glyph: '+' },
    { name: 'sub', glyph: '−' },
    { name: 'slt', glyph: '<' },
]
/** An `op` input's operation name, or undefined for a code that isn't one. */
const opName = (op: number | undefined) => OPS.find(o => ALU_OP[o.name] === op)?.name

/** Bits of `value`, most significant first, as { index, bit }. */
const bitsOf = (value: number, width: number) =>
    Array.from({ length: width }, (_, k) => {
        const index = width - 1 - k
        return { index, bit: Math.floor(value / 2 ** index) % 2 }
    })

/** A Slice's params with their defaults filled in: input width, and the bit range `hi`..`lo`. */
const sliceParams = (p: Record<string, any>) => {
    const width = p.width ?? 32
    return { width, hi: p.hi ?? width - 1, lo: p.lo ?? 0 }
}

/** A mux's inputs are labelled by the `sel` value that picks them. */
const MUX_LABELS = { a: '0', b: '1' }


/** Mux2 as a trapezoid with a switch inside: a lever from the output to whichever input `sel` picks. */
export const muxBody: BodyDef = {
    size: { w: 56, h: 0 },
    labels: MUX_LABELS,
    className: 'body-shape body-shape-mux',
    Body({ name, hasValues, input, portY, box }) {
        // Without values the switch points nowhere: no lever, and no input is on.
        const sel = hasValues ? input('sel') ?? 0 : undefined
        const ys = [portY('a'), portY('b')]
        const out = portY('out')
        // Contacts just inside the input chips, the pivot just inside the output chip,
        // so the straight run from the output and the lever are never under a chip.
        const contact = box.padLeft + 6
        const pivot = box.width - box.padRight - 4
        return (
            <>
                <span className="body-shape-bg" aria-hidden="true" />
                <svg className="body-overlay" aria-hidden="true">
                    {/* A switch: a straight line in from the output port to a pivot, and a lever
                        from the pivot to whichever input `sel` picks. Each input ends in a contact. */}
                    {ys.map((y, i) => (
                        <g key={i}>
                            <line x1={0} y1={y} x2={contact} y2={y} className={i === sel ? 'body-path-on' : 'body-path-off'} />
                            <circle cx={contact} cy={y} r="2.5" className={i === sel ? 'body-contact-on' : 'body-contact'} />
                        </g>
                    ))}
                    <line x1={box.width} y1={out} x2={pivot - 14} y2={out} className={hasValues ? 'body-path-on' : 'body-path-off'} />
                    {sel !== undefined && <line x1={pivot - 14} y1={out} x2={contact} y2={ys[sel]} className="body-lever" />}
                    <circle cx={pivot - 14} cy={out} r="3" className={hasValues ? 'body-contact-on' : 'body-contact'} />
                </svg>
                <NodeName name={name} />
            </>
        )
    },
}

/** The ALU as the notched P&H outline, showing `a <op> b` and the strip of operations with the current one lit. */
export const aluBody: BodyDef = {
    size: { w: 96, h: 96 },
    className: 'body-shape body-shape-alu',
    Body({ name, hasValues, input }) {
        const current = OPS.find(o => o.name === opName(input('op')))
        return (
            <>
                <span className="body-shape-bg" aria-hidden="true" />
                <span className="body-stack body-center">
                    <span className="node-title">{name}</span>
                    {/* "?" without values too: NO_VALUE's dash would read as a minus here. */}
                    <span className="body-expr">a <span className="body-big">{current?.glyph ?? '?'}</span> b</span>
                    <span className="body-op-strip">
                        {OPS.map(o => <span key={o.name} className={o === current ? 'body-on-text' : undefined}>{o.glyph}</span>)}
                    </span>
                    <span className="body-muted">ALU · {current?.name ?? (hasValues ? 'unknown op' : NO_VALUE)}</span>
                </span>
            </>
        )
    },
}

// Slice C: a parallelogram (both ends cut on a slant, like a slice) with no port
// chips (the body shows the value; the input is plainly the instruction bus). The body
// is one SVG laid out in fixed px, so nothing can be clipped:
//   row 1  the field name
//   row 2  a strip of every input bit, spanning the body (one tick per bit, 1s
//          brighter, the sliced range in lime), or a plain line when there are no values
//   lens + leaders  a magnification drawing: an outline around the range on the
//          strip, and lines from its corners to...
//   row 3  a translucent box holding the sliced bits written out (zoomed in, you see
//          the bits instead of ticks), with the high and low bit indices either side
// Every slice of the same input width is the same size (room for a 16-bit field), and
// the node's width snaps to the grid with the body taking up the slack, so the margin
// beside the slanted ends is the same 12px on every slice.
// The node is 48px tall. Its ports sit at y = 32, on a grid line (the centre, 24, isn't
// one) and level with the value box: the bus comes in and the field goes out there.
const DIGIT = 6.6, NIBBLE = 2.5                      // expanded value (9.5px mono)
const INDEX_CHAR = 4.6, INDEX_GAP = 3                // end indices (7.5px mono)
const BYTE_GAP = 2.5, TICK_FILL = 0.8                // strip: gap between bytes, tick width / pitch
const NAME_BASELINE = 9, STRIP_Y = 13, STRIP_H = 4, BOX_Y = 25, BOX_H = 15, BOX_PAD = 3, BASELINE = 36
const BODY_H = 42
const SLICE_H = 48, SLICE_PORT_Y = 32, SLICE_PAD = 12, SLANT = 9
const SAME_SIZE_BITS = 16   // slices are sized to fit a field this wide, so they all match

/** Expanded digits from `hi` down to `lo`: each digit's x, and the total width. */
function digitRun(hi: number, lo: number) {
    const xs: number[] = []
    let x = 0
    for (let i = hi; i >= lo; i--) {
        xs.push(x)
        x += DIGIT + (i % 4 === 0 && i > lo ? NIBBLE : 0)
    }
    return { xs, w: x }
}

/** Width of the value row (box and the index labels outside it) for bits `hi`..`lo`. */
const valueRowWidth = (hi: number, lo: number) =>
    digitRun(hi, lo).w + 2 * BOX_PAD + (String(hi).length + String(lo).length) * INDEX_CHAR + 2 * INDEX_GAP

/** Rounds a node width up to two grid units (as ComponentNode does), returning the body's share. */
const bodyWidthFor = (content: number) => Math.ceil((content + 2 * SLICE_PAD) / 32) * 32 - 2 * SLICE_PAD

/** Every x position in a Slice's drawing (strip ticks, the range, the value box), from its params. */
function sliceLayout(params: Record<string, any>) {
    const { width, hi, lo } = sliceParams(params)
    const { xs: digitX, w: valueW } = digitRun(hi, lo)
    // the same for every slice of this input width (unless this field is wider)
    const sameBits = Math.min(width, SAME_SIZE_BITS)
    const W = bodyWidthFor(Math.max(valueRowWidth(sameBits - 1 + 10, 10), valueRowWidth(hi, lo)))
    // the strip spans the body
    const bytes = Math.ceil(width / 8)
    const pitch = (W - (bytes - 1) * BYTE_GAP) / width
    const tickX = (index: number) => {
        const k = width - 1 - index
        return k * pitch + Math.floor(k / 8) * BYTE_GAP
    }
    const tickW = pitch * TICK_FILL
    const hiW = String(hi).length * INDEX_CHAR + INDEX_GAP + BOX_PAD
    const loW = String(lo).length * INDEX_CHAR + INDEX_GAP + BOX_PAD
    // the range on the strip, and the value box centred under it (kept inside the body)
    const rangeL = tickX(hi), rangeR = tickX(lo) + tickW
    const valueX = Math.min(Math.max(hiW, (rangeL + rangeR) / 2 - valueW / 2), W - loW - valueW)
    return { width, hi, lo, W, tickX, tickW, rangeL, rangeR, valueX, valueW, digitX }
}

/** Slice as a parallelogram showing every input bit, with the sliced range magnified (see the comment above). */
export const sliceBody: BodyDef = {
    // The body shows the value and the input is plainly the instruction bus, so port
    // chips would only repeat them.
    bareChips: true,
    padX: SLICE_PAD,
    fixedHeight: SLICE_H,
    portY: SLICE_PORT_Y,
    // on the slanted ends at y = 32: the left end runs from x = 9 (top) to 0 (bottom),
    // the right end from the full width (top) to 9 in (bottom)
    handleInset: { left: SLANT * (1 - SLICE_PORT_Y / SLICE_H), right: SLANT * (SLICE_PORT_Y / SLICE_H) },
    className: 'body-shape body-shape-slice',
    size: ({ params }) => ({ w: sliceLayout(params).W, h: BODY_H }),
    Body({ id, name, params, hasValues, input, isActive, isChanged, version }) {
        const L = sliceLayout(params)
        // the value is active data when something uses this slice's output
        // white when used, gray when not; a changed value flashes lime first
        const changedNow = isChanged(`${id}.out`)
        const state = cx(isActive(`${id}.out`) ? 'body-s-on' : 'body-s-off', changedNow && 'body-flash')
        const bits = bitsOf(input('in') ?? 0, L.width)
        const inRange = (i: number) => i <= L.hi && i >= L.lo
        const picked = bits.filter(b => inRange(b.index))
        const lens = { l: L.rangeL - 1, r: L.rangeR + 1, t: STRIP_Y - 1, b: STRIP_Y + STRIP_H + 1 }
        const box = { l: L.valueX - BOX_PAD, r: L.valueX + L.valueW + BOX_PAD }
        return (
            <>
                <span className="body-shape-bg" aria-hidden="true" />
                <svg key={changedNow ? `flash${version}` : 'svg'} className={cx('body-slice-svg', state)} width={L.W} height={BODY_H} viewBox={`0 0 ${L.W} ${BODY_H}`}
                    role="img" aria-label={`${name} = bits ${L.hi} to ${L.lo} = ${hasValues ? picked.map(b => b.bit).join('') : NO_VALUE}`}>
                    <title>{`${name} = bits [${L.hi}:${L.lo}] of the instruction`}</title>
                    <text x={0} y={NAME_BASELINE} className="body-s-name">{name}</text>
                    {/* Without values, a line in place of the ticks: dark ticks would read as zeros. */}
                    {hasValues ? bits.map(({ index, bit }) => (
                        <rect key={index} x={L.tickX(index)} y={STRIP_Y} width={L.tickW} height={STRIP_H}
                            className={cx('body-s-tick', bit === 1 && 'body-s-1', inRange(index) && 'body-s-in')} />
                    )) : <line x1={0} y1={STRIP_Y + STRIP_H / 2} x2={L.W} y2={STRIP_Y + STRIP_H / 2} className="body-s-line" />}
                    {/* The lens on the strip, the leaders and the magnified box. The outline is one
                        closed path with mitred joins, so no line ends show where a leader meets a
                        corner; the lens's bottom and the box's top are drawn separately and end
                        inside those joins. The box is square-cornered. */}
                    <rect x={box.l} y={BOX_Y} width={box.r - box.l} height={BOX_H} className="body-s-box" />
                    <path className="body-s-funnel" d={`M ${lens.l} ${lens.t} H ${lens.r} V ${lens.b} L ${box.r} ${BOX_Y}
                        V ${BOX_Y + BOX_H} H ${box.l} V ${BOX_Y} L ${lens.l} ${lens.b} Z`} />
                    <path className="body-s-funnel" d={`M ${lens.l} ${lens.b} H ${lens.r} M ${box.l} ${BOX_Y} H ${box.r}`} />
                    <text x={L.valueX - BOX_PAD - INDEX_GAP} y={BASELINE} textAnchor="end" className="body-s-index">{L.hi}</text>
                    {picked.map((b, k) => (
                        <text key={b.index} x={L.valueX + L.digitX[k] + DIGIT / 2} y={BASELINE} textAnchor="middle" className="body-s-digit">{hasValues ? b.bit : NO_VALUE}</text>
                    ))}
                    <text x={L.valueX + L.valueW + BOX_PAD + INDEX_GAP} y={BASELINE} className="body-s-index">{L.lo}</text>
                </svg>
            </>
        )
    },
}
