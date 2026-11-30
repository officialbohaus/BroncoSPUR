/* eslint-disable react-refresh/only-export-components -- prototype: components and their table live together */
// PROTOTYPE (branch control-visuals): three ways for a component to show what its
// control input is doing. Rule from Brad: a control signal is visualized inside the
// component it controls. Variants (switch with ?variant= or the bottom bar):
//   A inline      the usual box, with the effect drawn inside it
//   B mechanical  mux as a lever switch, ALU as an op list, slice as a bit ribbon
//   C schematic   P&H outlines (trapezoid mux, notched ALU), effect drawn inside
// Not production code: no tests, sizes tuned by eye.
import type { ReactNode } from 'react'
import { ALU_OP } from '#src/sim/components/basic.ts'
import './controlVisuals.css'
import type { Variant } from './variant.ts'
import { dataMemC, instrMemC, regFileC } from './memoryBodies.tsx'
import { controlC } from './controlBody.tsx'

export type BodyProps = {
    id: string
    params: Record<string, any>
    /** The value on an input port (from its driver), or undefined if unconnected. */
    input(port: string): number | undefined
    /** Node height in px. */
    height: number
    /** y of a left- or right-side port, in px from the node's top, for lining drawings up with it. */
    portY(port: string): number
    /** x of a top- or bottom-side port, in px from the node's left. */
    portX(port: string): number
    /** The node's width and the padding the chips take on each side, for drawing between the chips. */
    box: { width: number; padLeft: number; padRight: number }
    /** Whether the body is collapsed (kept with the node's chip collapse state). */
    collapsed: boolean
    onToggle(): void
    /** A copy of the component's state (sim.inspect), e.g. the registers. */
    state: unknown
    /** Whether a change-tracking key ("id.port" or stateKey(id, i)) changed on the last clock edge. */
    isChanged(key: string): boolean
    /** Whether a port ("id.port") is active this cycle: a used input, or an output something uses. */
    isActive(port: string): boolean
    /** The sim version: a key that changes every step, to replay the "updated" flash. */
    version: number
}

type Size = { w: number; h: number }
export type SizeContext = Pick<BodyProps, 'id' | 'params' | 'collapsed' | 'state' | 'input'>

export type Proto = {
    /** Minimum size of the body, between the chips. A function when it depends on params or collapsing. */
    size: Size | ((ctx: SizeContext) => Size)
    /** Display names for port chips (e.g. a mux's a/b as 0/1). */
    labels?: Record<string, string>
    /** No port chips, just bare handles: for nodes whose body already shows what the chips would. */
    bareChips?: boolean
    /** Bare handles on these sides only. */
    bareSides?: ('left' | 'right' | 'top' | 'bottom')[]
    /** Port placement, instead of the registry's. */
    ports?: Partial<Record<'left' | 'right' | 'top' | 'bottom', string[]>>
    /** With bare handles: how far in from the node's box they sit, to land on a drawn shape's edge. */
    handleInset?: number | Partial<Record<'left' | 'right' | 'top' | 'bottom', number>>
    /** With bare handles: the node's padding beside the body, left and right. */
    padX?: number
    /** An exact node height, instead of the usual grid-rounded one. */
    fixedHeight?: number
    /** y of the left and right ports, instead of centred (keep it on the 16px grid). */
    portY?: number
    /** Whether the body starts collapsed (clicking toggles it from there). */
    startCollapsed?: boolean
    /** Extra class on the node, e.g. to swap its outline for a drawn shape. */
    className?: string
    Body(props: BodyProps): ReactNode
}

// ---------- shared ----------

const OPS: { name: keyof typeof ALU_OP; glyph: string }[] = [
    { name: 'and', glyph: '&' },
    { name: 'or', glyph: '|' },
    { name: 'add', glyph: '+' },
    { name: 'sub', glyph: '−' },
    { name: 'slt', glyph: '<' },
]
const opName = (op: number | undefined) => OPS.find(o => ALU_OP[o.name] === op)?.name

/** Bits of `value`, most significant first, as { index, bit }. */
const bitsOf = (value: number, width: number) =>
    Array.from({ length: width }, (_, k) => {
        const index = width - 1 - k
        return { index, bit: Math.floor(value / 2 ** index) % 2 }
    })

const sliceParams = (p: Record<string, any>) => {
    const width = p.width ?? 32
    return { width, hi: p.hi ?? width - 1, lo: p.lo ?? 0 }
}

const MUX_LABELS = { a: '0', b: '1' }


function NodeId({ id }: { id: string }) {
    return <span className="pv-id">{id}</span>
}

// ---------- A: inline ----------

const muxA: Proto = {
    size: { w: 44, h: 0 },
    labels: MUX_LABELS,
    Body({ id, input, portY }) {
        const sel = input('sel') ?? 0
        const ys = [portY('a'), portY('b')]
        const out = portY('out')
        return (
            <>
                <svg className="pv-overlay" aria-hidden="true">
                    {ys.map((y, i) => (
                        <line key={i} x1="0%" y1={y} x2="42%" y2={y} className={i === sel ? 'pv-path-on' : 'pv-path-off'} />
                    ))}
                    <line x1="42%" y1={ys[sel]} x2="62%" y2={out} className="pv-path-on" />
                    <line x1="62%" y1={out} x2="100%" y2={out} className="pv-path-on" />
                </svg>
                <NodeId id={id} />
            </>
        )
    },
}

const aluA: Proto = {
    size: { w: 196, h: 46 },
    Body({ id, input }) {
        const current = opName(input('op'))
        return (
            <span className="pv-stack">
                <span className="node-title">ALU <span className="pv-muted">{id}</span></span>
                <span className="pv-op-row">
                    {OPS.map(o => (
                        <span key={o.name} className={`pv-op-box${o.name === current ? ' pv-on' : ''}`}>{o.name.toUpperCase()}</span>
                    ))}
                </span>
            </span>
        )
    },
}

const sliceA: Proto = {
    size: { w: 152, h: 44 },
    Body({ id, params, input }) {
        const { width, hi, lo } = sliceParams(params)
        const bits = bitsOf(input('in') ?? 0, width)
        const rows = width > 16 ? [bits.slice(0, width - 16), bits.slice(width - 16)] : [bits]
        return (
            <span className="pv-stack">
                <span className="pv-slice-title">[{hi}:{lo}] <span className="pv-muted">{id}</span></span>
                {rows.map((row, r) => (
                    <span key={r} className="pv-bit-row">
                        {row.map(({ index, bit }) => (
                            <span key={index} className={`pv-bit${index <= hi && index >= lo ? ' pv-bit-on' : ''}${index % 4 === 0 ? ' pv-nibble' : ''}`}>{bit}</span>
                        ))}
                    </span>
                ))}
            </span>
        )
    },
}

// ---------- B: mechanical ----------

const muxB: Proto = {
    size: { w: 52, h: 0 },
    labels: MUX_LABELS,
    Body({ id, input, portY }) {
        const sel = input('sel') ?? 0
        const ys = [portY('a'), portY('b')]
        const out = portY('out')
        return (
            <>
                <svg className="pv-overlay" aria-hidden="true">
                    {ys.map((y, i) => (
                        <g key={i}>
                            <line x1="0%" y1={y} x2="38%" y2={y} className={i === sel ? 'pv-wire-on' : 'pv-path-off'} />
                            <circle cx="38%" cy={y} r="3" className={i === sel ? 'pv-contact-on' : 'pv-contact'} />
                        </g>
                    ))}
                    <line x1="66%" y1={out} x2="38%" y2={ys[sel]} className="pv-lever" />
                    <circle cx="66%" cy={out} r="3.5" className="pv-contact-on" />
                    <line x1="66%" y1={out} x2="100%" y2={out} className="pv-wire-on" />
                </svg>
                <NodeId id={id} />
            </>
        )
    },
}

const aluB: Proto = {
    size: { w: 104, h: 112 },
    Body({ id, input }) {
        const current = opName(input('op'))
        return (
            <span className="pv-stack">
                <span className="node-title">ALU <span className="pv-muted">{id}</span></span>
                <span className="pv-op-list">
                    {OPS.map(o => (
                        <span key={o.name} className={`pv-op-item${o.name === current ? ' pv-on' : ''}`}>
                            <span className="pv-glyph">{o.glyph}</span>{o.name}
                        </span>
                    ))}
                </span>
            </span>
        )
    },
}

const sliceB: Proto = {
    size: { w: 168, h: 46 },
    Body({ id, params, input }) {
        const { width, hi, lo } = sliceParams(params)
        const bits = bitsOf(input('in') ?? 0, width)
        const picked = bits.filter(b => b.index <= hi && b.index >= lo).map(b => b.bit).join('')
        return (
            <span className="pv-stack">
                <span className="pv-ribbon">
                    {bits.map(({ index, bit }) => (
                        <span key={index} title={`bit ${index} = ${bit}`}
                            className={`pv-tick${bit ? ' pv-tick-1' : ''}${index <= hi && index >= lo ? ' pv-tick-in' : ''}${index % 8 === 0 && index > 0 ? ' pv-byte' : ''}`} />
                    ))}
                </span>
                {/* one cell per bit, with the same widths and byte gaps as the ribbon, so the bracket lines up */}
                <span className="pv-bracket-row">
                    {bits.map(({ index }) => (
                        <span key={index} className={`pv-bracket-cell${index <= hi && index >= lo ? ' pv-in' : ''}${index === hi ? ' pv-first' : ''}${index === lo ? ' pv-last' : ''}${index % 8 === 0 && index > 0 ? ' pv-byte' : ''}`} />
                    ))}
                </span>
                <span className="pv-slice-title">[{hi}:{lo}] = <span className="pv-picked">{picked}</span> <span className="pv-muted">{id}</span></span>
            </span>
        )
    },
}

// ---------- C: schematic ----------

const muxC: Proto = {
    size: { w: 56, h: 0 },
    labels: MUX_LABELS,
    className: 'pv-shape pv-shape-mux',
    Body({ id, input, portY, box }) {
        const sel = input('sel') ?? 0
        const ys = [portY('a'), portY('b')]
        const out = portY('out')
        // Contacts just inside the input chips, the pivot just inside the output chip,
        // so the straight run from the output and the lever are never under a chip.
        const contact = box.padLeft + 6
        const pivot = box.width - box.padRight - 4
        return (
            <>
                <span className="pv-shape-bg" aria-hidden="true" />
                <svg className="pv-overlay" aria-hidden="true">
                    {/* A switch: a straight line in from the output port to a pivot, and a lever
                        from the pivot to whichever input `sel` picks. Each input ends in a contact. */}
                    {ys.map((y, i) => (
                        <g key={i}>
                            <line x1={0} y1={y} x2={contact} y2={y} className={i === sel ? 'pv-path-on' : 'pv-path-off'} />
                            <circle cx={contact} cy={y} r="2.5" className={i === sel ? 'pv-contact-on' : 'pv-contact'} />
                        </g>
                    ))}
                    <line x1={box.width} y1={out} x2={pivot - 14} y2={out} className="pv-path-on" />
                    <line x1={pivot - 14} y1={out} x2={contact} y2={ys[sel]} className="pv-lever" />
                    <circle cx={pivot - 14} cy={out} r="3" className="pv-contact-on" />
                </svg>
                <NodeId id={id} />
            </>
        )
    },
}

const aluC: Proto = {
    size: { w: 96, h: 96 },
    className: 'pv-shape pv-shape-alu',
    Body({ id, input }) {
        const current = OPS.find(o => o.name === opName(input('op')))
        return (
            <>
                <span className="pv-shape-bg" aria-hidden="true" />
                <span className="pv-stack pv-center">
                    <span className="pv-expr">a <span className="pv-big">{current?.glyph ?? '?'}</span> b</span>
                    <span className="pv-op-strip">
                        {OPS.map(o => <span key={o.name} className={o === current ? 'pv-on-text' : undefined}>{o.glyph}</span>)}
                    </span>
                    <span className="pv-muted">{current?.name ?? 'unknown op'} · {id}</span>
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
//          brighter, the sliced range in lime), like variant B's ribbon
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

const sliceC: Proto = {
    // The body shows the value and the input is plainly the instruction bus, so port
    // chips would only repeat them.
    bareChips: true,
    padX: SLICE_PAD,
    fixedHeight: SLICE_H,
    portY: SLICE_PORT_Y,
    // on the slanted ends at y = 32: the left end runs from x = 9 (top) to 0 (bottom),
    // the right end from the full width (top) to 9 in (bottom)
    handleInset: { left: SLANT * (1 - SLICE_PORT_Y / SLICE_H), right: SLANT * (SLICE_PORT_Y / SLICE_H) },
    className: 'pv-shape pv-shape-slice',
    size: ({ params }) => ({ w: sliceLayout(params).W, h: BODY_H }),
    Body({ id, params, input, isActive, isChanged, version }) {
        const L = sliceLayout(params)
        // the value is active data when something uses this slice's output
        // white when used, gray when not; a changed value flashes lime first
        const changedNow = isChanged(`${id}.out`)
        const state = `${isActive(`${id}.out`) ? 'pv-s-on' : 'pv-s-off'}${changedNow ? ' pv-flash' : ''}`
        const bits = bitsOf(input('in') ?? 0, L.width)
        const inRange = (i: number) => i <= L.hi && i >= L.lo
        const picked = bits.filter(b => inRange(b.index))
        const lens = { l: L.rangeL - 1, r: L.rangeR + 1, t: STRIP_Y - 1, b: STRIP_Y + STRIP_H + 1 }
        const box = { l: L.valueX - BOX_PAD, r: L.valueX + L.valueW + BOX_PAD }
        return (
            <>
                <span className="pv-shape-bg" aria-hidden="true" />
                <svg key={changedNow ? `flash${version}` : 'svg'} className={`pv-slice-svg ${state}`} width={L.W} height={BODY_H} viewBox={`0 0 ${L.W} ${BODY_H}`}
                    role="img" aria-label={`${id} = bits ${L.hi} to ${L.lo} = ${picked.map(b => b.bit).join('')}`}>
                    <title>{`${id} = bits [${L.hi}:${L.lo}] of the instruction`}</title>
                    <text x={0} y={NAME_BASELINE} className="pv-s-name">{id}</text>
                    {bits.map(({ index, bit }) => (
                        <rect key={index} x={L.tickX(index)} y={STRIP_Y} width={L.tickW} height={STRIP_H}
                            className={`pv-s-tick${bit ? ' pv-s-1' : ''}${inRange(index) ? ' pv-s-in' : ''}`} />
                    ))}
                    {/* The lens on the strip, the leaders and the magnified box. The outline is one
                        closed path with mitred joins, so no line ends show where a leader meets a
                        corner; the lens's bottom and the box's top are drawn separately and end
                        inside those joins. The box is square-cornered. */}
                    <rect x={box.l} y={BOX_Y} width={box.r - box.l} height={BOX_H} className="pv-s-box" />
                    <path className="pv-s-funnel" d={`M ${lens.l} ${lens.t} H ${lens.r} V ${lens.b} L ${box.r} ${BOX_Y}
                        V ${BOX_Y + BOX_H} H ${box.l} V ${BOX_Y} L ${lens.l} ${lens.b} Z`} />
                    <path className="pv-s-funnel" d={`M ${lens.l} ${lens.b} H ${lens.r} M ${box.l} ${BOX_Y} H ${box.r}`} />
                    <text x={L.valueX - BOX_PAD - INDEX_GAP} y={BASELINE} textAnchor="end" className="pv-s-index">{L.hi}</text>
                    {picked.map((b, k) => (
                        <text key={b.index} x={L.valueX + L.digitX[k] + DIGIT / 2} y={BASELINE} textAnchor="middle" className="pv-s-digit">{b.bit}</text>
                    ))}
                    <text x={L.valueX + L.valueW + BOX_PAD + INDEX_GAP} y={BASELINE} className="pv-s-index">{L.lo}</text>
                </svg>
            </>
        )
    },
}

const TABLE: Record<Exclude<Variant, '0'>, Record<string, Proto>> = {
    A: { Mux2: muxA, Alu: aluA, Slice: sliceA },
    B: { Mux2: muxB, Alu: aluB, Slice: sliceB },
    C: { Mux2: muxC, Alu: aluC, Slice: sliceC, RegFile: regFileC, InstrMem: instrMemC, DataMem: dataMemC, Control: controlC },
}

/** The prototype drawing for a component type in a variant, if there is one. */
export const protoFor = (variant: Variant, type: string): Proto | undefined =>
    variant === '0' ? undefined : TABLE[variant][type]
