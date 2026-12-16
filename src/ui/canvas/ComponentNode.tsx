import { Handle, Position, useStore, useUpdateNodeInternals, type NodeProps } from '@xyflow/react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { formatStacked, type StackedValue } from '../shared/format.ts'
import { Icon } from '../shared/Icon.tsx'
import { isControlSource, portsOf, type Side } from './registry.ts'
import { useCycle, useFormats, useHoverActions, useSession } from '../session/SessionContext.ts'
import type { ComponentNode as ComponentNodeType } from './toFlow.ts'
import { measure } from '../shared/measure.ts'
import { ValueText } from '../shared/ValueText.tsx'
import { gridCentre, portOffset, portPitch, snapSpan } from './portGrid.ts'
import { driverOf } from '../session/program.ts'
import { bodyFor } from './bodies/index.ts'
import { activity, isActivePort } from '../tracing/activeWires.ts'
import { hueVars, useFieldTraces } from '../tracing/fieldLink.ts'
import type { TraceKey } from '../tracing/fieldTrace.ts'
import { cx } from '../shared/cx.ts'

const POSITION: Record<Side, Position> = {
    left: Position.Left, right: Position.Right, top: Position.Top, bottom: Position.Bottom,
}

// Canvas px. Chip text is monospace, so a chip's size follows from its character count.
const PORT_GAP = { card: 24, pill: 20 }   // minimum distance between neighbouring ports
const PORT_SPACE = 6                      // minimum space between two neighbouring chips
const MIN = { card: { w: 168, h: 64 }, pill: { w: 88, h: 32 } }
const CHAR = 6.1          // advance of a 10px monospace character
const CHIP_PAD = 16       // horizontal padding and border inside a chip (canvas.css .port-chip-*)
const DIVIDER = 11        // the divider between name and value, with its spacing
const PEEK = 11           // a collapsed value's hatch (14px + divider) minus the handle-side padding it replaces
const OUT = 8             // how far a chip sticks out past the node's edge; its handle sits at the tip
const CHIP_H = 16         // a one-line chip; stacked values grow it
const CHIP_VPAD = 4       // vertical padding and border around a stacked value
const TEXT_GAP = 10       // between the chips and the title
const ROW_GAP = 8         // between chips in a top or bottom row, and before the first one
const ROW_INSET = 6       // between a top or bottom row of chips and the body
const BARE = { card: { across: 18, along: 12 }, pill: { across: 16, along: 0 } }  // padding where a side has no chips

// Key in `collapsed` for a drawn body's own collapse (never a port name, which can't contain '#').
const BODY = '#body'

/** Everything needed to size and draw one port chip, worked out before render. */
type Chip = {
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
    /** The output port whose value, format and change state the chip shows. */
    source: string
    /** The port's name on this component, e.g. `sel`. */
    name: string
    /** The text on the chip: the name, a drawing's label for it, or a control signal's name. */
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

/**
 * One component on the canvas: a full card for major units, a compact pill for the rest.
 * Each port is a named handle (id = port name) on the side and in the order the visual
 * registry gives, drawn as a chip that sticks out of the box's edge, with the handle at
 * its tip. Output chips also show the port's current value after a divider: clicking
 * the name collapses or expands the value, and clicking the value cycles its format.
 * Values that changed on the last clock edge are lime.
 * Hovering a chip highlights its wires: every wire an output drives, or an input's one wire.
 */
export function ComponentNode({ data, selected }: NodeProps<ComponentNodeType>) {
    const { visual, id, params, type } = data
    const { circuit } = useSession()
    const { sim, version, changed } = useCycle()
    const { setHoveredPort } = useHoverActions()
    const { formatOf, cycleFormat } = useFormats()
    const shown = useFieldTraces()
    // A type with a schematic drawing (bodies/) draws its own body.
    const bodyDef = bodyFor(type)
    // Input chips get a value too, mirrored (value | name) and collapsed by default.
    // Active data (used this cycle) is white, inactive gray, changed lime.
    const act = activity(circuit, sim, version)
    const isActive = (port: string) => isActivePort(act, port)
    const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
    const toggle = (name: string) => setCollapsed(c => {
        const next = new Set(c)
        if (!next.delete(name)) next.add(name)
        return next
    })

    // Outputs show values, except where the value is already on screen:
    // a Constant's title, and control outputs' amber wire labels.
    const showValues = visual.showValues !== false && !isControlSource(type)
    const widths = new Map(data.outputs.map(p => [p.name, p.width]))
    const form = visual.form
    // A drawing may move ports to other sides (Control's outputs along the bottom).
    const ports = bodyDef?.ports ?? portsOf(visual, params)
    const portsOn = (s: Side) => ports[s] ?? []

    const inputWidths = new Map(data.inputs.map(p => [p.name, p.width]))
    const controlSource = (port: string) => {
        const comp = circuit.components.find(c => c.id === port.split('.')[0])
        return comp !== undefined && isControlSource(comp.type)
    }
    // Inputs are collapsed unless toggled open (`>name` in `collapsed`); outputs the other way round.
    const chipFor = (name: string): Chip => {
        const port = `${id}.${name}`
        const isInput = !widths.has(name)
        const bits = isInput ? inputWidths.get(name) : widths.get(name)
        const source = isInput ? driverOf(circuit, port) : port
        // An input driven by a control signal is the broken control wire's entry
        // point: an amber chip naming the signal, its value always shown.
        const control = isInput && source !== undefined && controlSource(source)
        const hasValue = isInput ? source !== undefined : showValues
        const isCollapsed = control ? false : isInput ? !collapsed.has(`>${name}`) : collapsed.has(name)
        const value = hasValue && !isCollapsed && bits !== undefined && source !== undefined
            ? formatStacked(sim.get(source), bits, formatOf(source, bits)) : undefined
        const size = value ? measure(value) : { width: 0, height: 0 }
        const label = control ? source!.split('.')[1] : bodyDef?.labels?.[name] ?? name
        return {
            input: isInput, control, hasValue, collapsed: isCollapsed, source: source ?? port,
            // A control chip is lit only while used and nonzero: a 0 control
            // signal (even a multi-bit one like ALUOp) reads as "off", so it stays dim.
            active: isActive(port) && !(control && sim.get(source!) === 0),
            traced: shown?.ports.get(port) ?? [],
            name, label, value, port, bits: bits ?? 0, changed: source !== undefined && changed.has(source),
            width: label.length * CHAR + CHIP_PAD + (value ? DIVIDER + size.width : hasValue ? PEEK : 0),
            height: Math.max(CHIP_H, size.height + CHIP_VPAD),
        }
    }
    // Every input gets a chip naming the port it feeds. An output gets one too, unless
    // it's a pill's only output on that side with no value to show (a Constant's `out`).
    const needsChip = (name: string, s: Side) => !bodyDef?.bareChips && !bodyDef?.bareSides?.includes(s) &&
        (!widths.has(name) || form === 'card' || showValues || portsOn(s).length > 1)
    const chips = Object.fromEntries((['left', 'right', 'top', 'bottom'] as Side[])
        .map(s => [s, portsOn(s).filter(n => needsChip(n, s)).map(chipFor)])) as Record<Side, Chip[]>

    // Control chips animate by what changed since the last step. Becoming used
    // or unused fades between dim and amber (a CSS transition, so the chip isn't
    // re-created); a new value while staying used pulses: a strong amber glow that settles.
    // The previous step's state is kept with the "state from previous renders" pattern.
    const controlNow = Object.fromEntries(Object.values(chips).flat()
        .filter(c => c.control).map(c => [c.port, `${c.active ? 1 : 0}:${sim.get(c.source)}`]))
    const controlKey = JSON.stringify(controlNow)
    const [controlTrack, setControlTrack] = useState({ version, now: controlKey, prev: controlKey })
    if (controlTrack.version !== version) setControlTrack({ version, now: controlKey, prev: controlTrack.now })
    const previous: Record<string, string> = JSON.parse(controlTrack.version === version ? controlTrack.prev : controlTrack.now)
    const pulses = (c: Chip) => {
        const before = previous[c.port], now = controlNow[c.port]
        return before !== undefined && before.startsWith('1:') && now.startsWith('1:') && before !== now
    }

    const across = (s: Side) => chips[s].length
        ? Math.max(...chips[s].map(c => c.width)) - OUT + TEXT_GAP : bodyDef?.padX ?? BARE[form].across
    const tallest = (s: Side) => Math.max(0, ...chips[s].map(c => c.height))
    const along = (s: Side) => chips[s].length ? tallest(s) - OUT + ROW_INSET : BARE[form].along
    const rowWidth = (s: Side) => chips[s].reduce((w, c) => w + c.width + ROW_GAP, ROW_GAP)
    // Ports sit on the canvas grid (portGrid.ts): a pitch of whole grid units, centred on
    // the side. Stacked values make chips taller, so the pitch grows with them.
    const pitch = (s: Side) => s === 'left' || s === 'right'
        ? portPitch(portsOn(s).length, Math.max(PORT_GAP[form], tallest(s) + PORT_SPACE))
        : portPitch(portsOn(s).length, Math.max(PORT_GAP[form], ...chips[s].map(c => c.width + ROW_GAP)))
    const sideHeight = (s: Side) => portsOn(s).length * pitch(s)
    const sideWidth = (s: Side) => portsOn(s).length * pitch(s)

    const input = (port: string) => {
        const src = driverOf(circuit, `${id}.${port}`)
        return src === undefined ? undefined : sim.get(src)
    }
    // BODY in `collapsed` means toggled away from the body's starting state.
    const bodyCollapsed = (bodyDef?.startCollapsed ?? false) !== collapsed.has(BODY)
    const bodySize = !bodyDef ? undefined
        : typeof bodyDef.size === 'function' ? bodyDef.size({ id, params: params ?? {}, collapsed: bodyCollapsed, state: sim.inspect(id), input }) : bodyDef.size
    // Both round to two grid units, so the centre lines the ports are spaced around are on the grid.
    const height = bodyDef?.fixedHeight ?? snapSpan(Math.max(MIN[form].h, sideHeight('left'), sideHeight('right'),
        bodySize ? along('top') + along('bottom') + bodySize.h : 0))
    const minWidth = snapSpan(Math.max(MIN[form].w, rowWidth('top'), rowWidth('bottom'), sideWidth('top'), sideWidth('bottom'),
        bodySize ? across('left') + across('right') + bodySize.w : 0))
    // Content can make a node wider than minWidth, so top/bottom ports centre on the grid
    // line nearest the middle of its measured width.
    const measuredWidth = useStore(st => st.nodeLookup.get(id)?.measured?.width)
    const portAt = (side: Side, i: number) => {
        const n = portsOn(side).length
        return side === 'left' || side === 'right'
            ? (bodyDef?.portY ?? height / 2) + portOffset(i, n, pitch(side))
            : gridCentre(measuredWidth ?? minWidth) + portOffset(i, n, pitch(side))
    }
    const portY = (name: string) => {
        for (const side of ['left', 'right'] as Side[]) {
            const i = portsOn(side).indexOf(name)
            if (i >= 0) return portAt(side, i)
        }
        return height / 2
    }
    const portX = (name: string) => {
        for (const side of ['top', 'bottom'] as Side[]) {
            const i = portsOn(side).indexOf(name)
            if (i >= 0) return portAt(side, i)
        }
        return (measuredWidth ?? minWidth) / 2
    }
    const insetOn = (side: Side) => {
        const inset = bodyDef?.handleInset
        return typeof inset === 'number' ? inset : inset?.[side] ?? 0
    }
    // React Flow only re-measures a node's handles when the node resizes. Handles can
    // move without a resize (a chip collapsing, an inset handle),
    // which would leave wires ending at the old spot, so re-measure whenever any moves.
    const handleLayout = (['left', 'right', 'top', 'bottom'] as Side[]).map(side =>
        portsOn(side).map((name, i) => {
            const chip = chips[side].some(c => c.name === name)
            return `${name}:${portAt(side, i)}:${chip ? 'chip' : insetOn(side)}`
        }).join(',')).join('|')
    // Not on mount: React Flow measures new nodes itself, and fitView waits on that.
    const updateNodeInternals = useUpdateNodeInternals()
    const lastHandleLayout = useRef(handleLayout)
    useEffect(() => {
        if (lastHandleLayout.current === handleLayout) return
        lastHandleLayout.current = handleLayout
        updateNodeInternals(id)
    }, [handleLayout, id, updateNodeInternals])
    const endKeys = (name: string) => shown?.ends.get(`${id}.${name}`)
    const padding = `${along('top')}px ${across('right')}px ${along('bottom')}px ${across('left')}px`
    const summary = visual.summary?.(params ?? {})

    return (
        <div className={cx('node', `node-${form}`, selected && 'node-selected', shown?.slices.has(id) && 'node-traced',
            bodyDef && 'body-node', bodyDef?.className)}
            style={{ minWidth, height, padding, ...hueVars(shown?.slices.get(id) ?? []) }}>
            {(Object.entries(ports) as [Side, string[]][]).flatMap(([side, names]) =>
                names.map((name, i) => {
                    const at = portAt(side, i)
                    const pos: CSSProperties = side === 'left' || side === 'right' ? { top: at } : { left: at }
                    const chip = chips[side].find(c => c.name === name)
                    // With a chip, the handle moves out to the chip's tip so wires meet the port, not the body.
                    const handlePos: CSSProperties = chip ? { ...pos, [side]: -OUT }
                        : insetOn(side) ? { ...pos, [side]: insetOn(side) } : pos
                    return (
                        <div key={name}>
                            {/* Where a field trace stops, the handle becomes its end marker. */}
                            <Handle id={name} type={widths.has(name) ? 'source' : 'target'}
                                className={endKeys(name) ? cx('trace-end', endKeys(name)!.length > 1 && 'trace-multi') : undefined}
                                position={POSITION[side]} isConnectable={false} style={{ ...handlePos, ...hueVars(endKeys(name) ?? []) }} />
                            {/* keyed by version when changed, so the "updated" flash replays every step */}
                            {chip && <PortChip key={chip.control ? (pulses(chip) ? `pulse${version}` : 'chip') : chip.changed ? `flash${version}` : 'chip'}
                                chip={chip} pulse={chip.control && pulses(chip)} side={side} style={pos} onHover={setHoveredPort}
                                onToggle={() => toggle(chip.input ? `>${name}` : name)}
                                onCycle={() => cycleFormat(chip.source, chip.bits)} />}
                        </div>
                    )
                }),
            )}
            {bodyDef ? <bodyDef.Body id={id} params={params ?? {}} input={input} height={height} portY={portY} portX={portX} isActive={isActive}
                box={{ width: measuredWidth ?? minWidth, padLeft: across('left'), padRight: across('right') }}
                collapsed={bodyCollapsed} onToggle={() => toggle(BODY)}
                state={sim.inspect(id)} isChanged={key => changed.has(key)} version={version} /> : <>
                {form === 'card' && visual.icon && <span className="node-icon"><Icon name={visual.icon} size="1.25rem" /></span>}
                <span className="node-text">
                    <span className="node-title">{id}</span>
                    <span className="node-id">{visual.title}{summary !== undefined && <span className="node-summary"> {summary}</span>}</span>
                </span>
            </>}
        </div>
    )
}

/** Props for a PortChip. */
type ChipProps = {
    chip: Chip; side: Side; style: CSSProperties
    /** a control chip whose value changed while staying in use. */
    pulse?: boolean
    onToggle(): void; onCycle(): void
    /** Called with the chip's port on mouse enter and null on leave, to highlight its wires. */
    onHover(port: string | null): void
}

/**
 * A port chip. An output reads `name | value`; an input mirrors it, `value | name`, so
 * the value always sits next to the wire. Clicking the name folds the value away to a
 * hatched peek (inputs start folded); clicking the value cycles its format, shared with
 * the output that drives it.
 */
function PortChip({ chip, side, style, pulse, onToggle, onCycle, onHover }: ChipProps) {
    const stop = (f: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); f() }
    const { hasValue, collapsed } = chip
    const name = hasValue && !chip.control
        ? <button key="name" className="port-name nodrag nopan" onClick={stop(onToggle)}
            title={collapsed ? `Show ${chip.source}` : `Hide ${chip.source}`}>{chip.label}</button>
        : <span key="name" className="port-name" title={chip.control ? `${chip.source} → ${chip.port}: a control signal, hover to trace` : chip.port}>{chip.label}</span>
    const peek = hasValue && collapsed && (
        <button key="peek" className={cx('port-value-peek nodrag nopan', chip.input && 'port-value-in', chip.changed && 'changed')}
            onClick={stop(onToggle)} title={`Show ${chip.source}`} aria-label={`Show ${chip.source}`} />
    )
    const value = chip.value !== undefined && (
        <button key="value" className={cx('port-value nodrag nopan', chip.input && 'port-value-in', chip.changed && !chip.control && 'changed')}
            onClick={stop(onCycle)} disabled={chip.bits === 1 || chip.control}
            title={chip.bits > 1 ? 'Change format (hex → bin → dec)' : undefined}>
            <ValueText value={chip.value} />
        </button>
    )
    return (
        <span className={cx(
            'port-chip', `port-chip-${side}`,
            !chip.input && hasValue && 'port-chip-out',
            chip.active ? 'body-chip-on' : 'body-chip-off',
            chip.traced.length > 0 && 'body-chip-trace',
            chip.traced.length > 1 && 'trace-multi',
            chip.changed && !chip.control && 'body-flash',
            chip.control && 'body-chip-control',
            pulse && 'body-pulse',
        )}
            style={{ ...style, ...hueVars(chip.traced) }}
            onMouseEnter={() => onHover(chip.port)} onMouseLeave={() => onHover(null)}>
            {chip.input ? [peek, value, name] : [name, peek, value]}
        </span>
    )
}
