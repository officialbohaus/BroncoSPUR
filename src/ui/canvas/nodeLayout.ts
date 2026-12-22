// A node's arithmetic, worked out before render (Code/Nodes and Port Chips): which
// ports get a chip and what each chip shows (chipsFor), then the node's size and every
// port's place on the grid (layoutNode). Pure: no React, no simulator. ComponentNode
// reads the cycle and React Flow, calls these two, and draws the result.
import type { Port } from '#src/sim/types.ts'
import { formatStacked, NO_VALUE, type Format, type StackedValue } from '../shared/format.ts'
import { measure } from '../shared/measure.ts'
import type { TraceKey } from '#src/session/fieldTrace.ts'
import type { BodyDef } from './bodies/index.ts'
import { gridCentre, portOffset, portPitch, snapSpan } from './portGrid.ts'
import { portsOf, type Side, type Visual } from './registry.ts'

// Canvas px. Chip text is monospace, so a chip's size follows from its character count.
const PORT_GAP = { card: 24, pill: 20 }   // minimum distance between neighbouring ports
const PORT_SPACE = 6                      // minimum space between two neighbouring chips
const MIN = { card: { w: 168, h: 64 }, pill: { w: 88, h: 32 } }
const CHAR = 6.1          // advance of a 10px monospace character
const CHIP_PAD = 16       // horizontal padding and border inside a chip (canvas.css .port-chip-*)
const DIVIDER = 11        // the divider between name and value, with its spacing
const PEEK = 11           // a collapsed value's hatch (14px + divider) minus the handle-side padding it replaces
/** How far a chip sticks out past the node's edge; its handle sits at the tip. */
export const OUT = 8
const CHIP_H = 16         // a one-line chip; stacked values grow it
const CHIP_VPAD = 4       // vertical padding and border around a stacked value
const TEXT_GAP = 10       // between the chips and the title
const ROW_GAP = 8         // between chips in a top or bottom row, and before the first one
const ROW_INSET = 6       // between a top or bottom row of chips and the body
const BARE = { card: { across: 18, along: 12 }, pill: { across: 16, along: 0 } }  // padding where a side has no chips

const SIDES: readonly Side[] = ['left', 'right', 'top', 'bottom']

/** Everything needed to size and draw one port chip, worked out before render. */
export type Chip = {
    /** an input driven by a control signal, drawn as the signal's amber entry point. */
    control: boolean
    /** Used this cycle: white when true, gray when false. */
    active: boolean
    /** The field traces (fieldLink.ts) this port is on, by key: drawn in their hues. */
    traced: readonly TraceKey[]
    /** An input chip: its value comes from the output driving it, and it sits before the name. */
    input: boolean
    /** Whether the chip has a value to show or fold away (a peek when collapsed). */
    hasValue: boolean
    /** Whether the value is folded away to a hatched peek. */
    collapsed: boolean
    /** The output port whose format and change state the chip shows: the port itself, or an input's driver. */
    source: string
    /** The port's name on this component, e.g. `sel`. */
    name: string
    label: string
    /** The value as drawn, or undefined when collapsed or there's nothing to show. */
    value?: StackedValue
    /** The chip's size in canvas px, worked out from its text. */
    width: number
    height: number
    /** The full port id, `componentId.name`. */
    port: string
    /** The width of the value in bits. */
    bits: number
    /** Whether the source's value changed on the last clock edge (drawn lime). */
    changed: boolean
}

/** The component a node draws: what toFlow puts in its data, and its drawn body if it has one. */
export type NodeSpec = {
    id: string
    params?: Record<string, any>
    visual: Visual
    inputs: Port[]
    outputs: Port[]
    body?: BodyDef
}

/** What chipsFor reads about the current cycle, as functions, so it needs no simulator. */
export type ChipReads = {
    /** The output port driving an input port, or undefined if it's unconnected. */
    driverOf(port: string): string | undefined
    /** Whether an output port is a control signal, so its wires are drawn broken and amber. */
    isControl(port: string): boolean
    /** The value on an output port, or undefined when the circuit can't run. */
    valueOf(port: string): number | undefined
    /** The value on an input port, or undefined if it's unconnected or the circuit can't run. */
    inputOf(port: string): number | undefined
    formatOf(port: string, width: number): Format
    /** Used this cycle (src/session/activity.ts). */
    isActive(port: string): boolean
    /** The field traces a port is on. */
    tracedAt(port: string): readonly TraceKey[]
    /** What changed on the last clock edge. */
    changed: ReadonlySet<string>
}

/** The node's ports by side: a drawn body may move them (Control's outputs along the bottom). */
export const portsFor = (node: NodeSpec): Partial<Record<Side, string[]>> => node.body?.ports ?? portsOf(node.visual, node.params)

/**
 * The port chips on each side. Every input gets one naming the port it feeds, its value
 * folded away unless `>name` is in `collapsed`. An output gets one too, its value shown
 * unless `name` is in `collapsed`, except a pill's only output on a side with no value
 * to show (a Constant's `out`). An input driven by a control signal is the broken
 * control wire's entry point: an amber chip naming the signal, its value always shown.
 */
export function chipsFor(node: NodeSpec, reads: ChipReads, collapsed: ReadonlySet<string>): Record<Side, Chip[]> {
    const { id, visual, body } = node
    // Outputs show values, except where the value is already on screen:
    // a Constant's title, and control outputs' amber wire labels.
    const showsValue = (name: string) => visual.showValues !== false && !reads.isControl(`${id}.${name}`)
    const widths = new Map(node.outputs.map(p => [p.name, p.width]))
    const inputWidths = new Map(node.inputs.map(p => [p.name, p.width]))
    const ports = portsFor(node)
    const portsOn = (s: Side) => ports[s] ?? []

    const chipFor = (name: string): Chip => {
        const port = `${id}.${name}`
        const isInput = !widths.has(name)
        const bits = isInput ? inputWidths.get(name) : widths.get(name)
        const source = isInput ? reads.driverOf(port) : port
        const control = isInput && source !== undefined && reads.isControl(source)
        const current = isInput ? reads.inputOf(port) : reads.valueOf(port)
        const hasValue = isInput ? source !== undefined : showsValue(name)
        const isCollapsed = control ? false : isInput ? !collapsed.has(`>${name}`) : collapsed.has(name)
        const value = hasValue && !isCollapsed && bits !== undefined && source !== undefined
            // A wired port has a value unless the circuit can't run.
            ? current === undefined ? { lines: [NO_VALUE], size: 'normal' as const }
                : formatStacked(current, bits, reads.formatOf(source, bits))
            : undefined
        const size = value ? measure(value) : { width: 0, height: 0 }
        const label = control ? source!.slice(source!.indexOf('.') + 1) : body?.labels?.[name] ?? name
        return {
            input: isInput, control, hasValue, collapsed: isCollapsed, source: source ?? port,
            // A control chip is lit only while used and nonzero: a 0 control
            // signal (even a multi-bit one like ALUOp) reads as "off", so it stays dim.
            active: reads.isActive(port) && !(control && current === 0),
            traced: reads.tracedAt(port),
            name, label, value, port, bits: bits ?? 0, changed: source !== undefined && reads.changed.has(source),
            width: label.length * CHAR + CHIP_PAD + (value ? DIVIDER + size.width : hasValue ? PEEK : 0),
            height: Math.max(CHIP_H, size.height + CHIP_VPAD),
        }
    }
    const needsChip = (name: string, s: Side) => !body?.bareChips && !body?.bareSides?.includes(s) &&
        (!widths.has(name) || visual.form === 'card' || showsValue(name) || portsOn(s).length > 1)
    return Object.fromEntries(SIDES.map(s => [s, portsOn(s).filter(n => needsChip(n, s)).map(chipFor)])) as Record<Side, Chip[]>
}

/** What layoutNode needs besides the chips. */
export type NodeShape = {
    form: Visual['form']
    ports: Partial<Record<Side, string[]>>
    body?: BodyDef
    /** The drawn body's size for this render (BodyDef.size, worked out by the caller). */
    bodySize?: { w: number; h: number }
    /** The width React Flow measured, once it has: content can make a node wider than minWidth. */
    measuredWidth?: number
}

/** Where everything goes on one node, in canvas px. */
export type NodeLayout = {
    minWidth: number
    height: number
    /** The width ports are placed against: the measured one, or minWidth before measuring. */
    width: number
    /** Room for the chips on each side, around the body or title. */
    pad: Record<Side, number>
    /** Each port's side and its offset along that side (from the top, or from the left). */
    at: Record<string, { side: Side; offset: number }>
    /** How far in from its side a chipless handle sits (BodyDef.handleInset). */
    inset: Record<Side, number>
    /**
     * Every handle's position in one string. React Flow re-measures handles only when a
     * node resizes, so ComponentNode asks it to whenever this changes (a chip folding).
     */
    handleKey: string
}

/**
 * The node's size and padding, and every port's place. Ports sit on the canvas grid
 * (portGrid.ts): a pitch of whole grid units, centred on the side. Stacked values make
 * chips taller, so the pitch grows with them.
 */
export function layoutNode(shape: NodeShape, chips: Record<Side, Chip[]>): NodeLayout {
    const { form, body, bodySize } = shape
    const portsOn = (s: Side) => shape.ports[s] ?? []
    const across = (s: Side) => chips[s].length
        ? Math.max(...chips[s].map(c => c.width)) - OUT + TEXT_GAP : body?.padX ?? BARE[form].across
    const tallest = (s: Side) => Math.max(0, ...chips[s].map(c => c.height))
    const along = (s: Side) => chips[s].length ? tallest(s) - OUT + ROW_INSET : BARE[form].along
    const rowWidth = (s: Side) => chips[s].reduce((w, c) => w + c.width + ROW_GAP, ROW_GAP)
    const pitch = (s: Side) => s === 'left' || s === 'right'
        ? portPitch(portsOn(s).length, Math.max(PORT_GAP[form], tallest(s) + PORT_SPACE))
        : portPitch(portsOn(s).length, Math.max(PORT_GAP[form], ...chips[s].map(c => c.width + ROW_GAP)))
    const span = (s: Side) => portsOn(s).length * pitch(s)

    // Both round to two grid units, so the centre lines the ports are spaced around are on the grid.
    const height = body?.fixedHeight ?? snapSpan(Math.max(MIN[form].h, span('left'), span('right'),
        bodySize ? along('top') + along('bottom') + bodySize.h : 0))
    const minWidth = snapSpan(Math.max(MIN[form].w, rowWidth('top'), rowWidth('bottom'), span('top'), span('bottom'),
        bodySize ? across('left') + across('right') + bodySize.w : 0))
    const width = shape.measuredWidth ?? minWidth

    const inset = Object.fromEntries(SIDES.map(s => {
        const i = body?.handleInset
        return [s, typeof i === 'number' ? i : i?.[s] ?? 0]
    })) as Record<Side, number>
    const at: NodeLayout['at'] = {}
    for (const side of SIDES) portsOn(side).forEach((name, i) => {
        const centre = side === 'left' || side === 'right' ? body?.portY ?? height / 2 : gridCentre(width)
        at[name] = { side, offset: centre + portOffset(i, portsOn(side).length, pitch(side)) }
    })
    const handleKey = SIDES.map(side => portsOn(side).map(name =>
        `${name}:${at[name].offset}:${chips[side].some(c => c.name === name) ? 'chip' : inset[side]}`).join(',')).join('|')

    return {
        minWidth, height, width, at, inset, handleKey,
        pad: { top: along('top'), right: across('right'), bottom: along('bottom'), left: across('left') },
    }
}
