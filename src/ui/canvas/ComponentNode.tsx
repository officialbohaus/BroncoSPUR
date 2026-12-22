import { Handle, Position, useStore, useUpdateNodeInternals, type NodeProps } from '@xyflow/react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Icon } from '../shared/Icon.tsx'
import { isControlSource, type Side } from './registry.ts'
import { useCycle, useFormats, useHoverActions, useCircuit } from '../workbench/SessionContext.ts'
import type { ComponentNode as ComponentNodeType } from './toFlow.ts'
import { ValueText } from '../shared/ValueText.tsx'
import { chipsFor, layoutNode, OUT, portsFor, type Chip } from './nodeLayout.ts'
import { nameOf } from '#src/session/document.ts'
import { componentOf, driverOf } from '#src/session/program.ts'
import { bodyFor } from './bodies/index.ts'
import { activity, isActivePort } from '../tracing/activeWires.ts'
import { hueVars, useFieldTraces } from '../tracing/fieldLink.ts'
import { cx } from '../shared/cx.ts'

const POSITION: Record<Side, Position> = {
    left: Position.Left, right: Position.Right, top: Position.Top, bottom: Position.Bottom,
}

// Key in `collapsed` for a drawn body's own collapse (never a port name, which can't contain '#').
const BODY = '#body'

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
    const circuit = useCircuit()
    // From the circuit, not from `data`, which is made once: a rename doesn't make new nodes.
    const name = nameOf(circuit, id)
    const { cycle, version, changed } = useCycle()
    const { setHoveredPort } = useHoverActions()
    const { formatOf, cycleFormat } = useFormats()
    const shown = useFieldTraces()
    // A type with a schematic drawing (bodies/) draws its own body.
    const bodyDef = bodyFor(type)
    const node = { ...data, body: bodyDef }
    // Active data (used this cycle) is white, inactive gray, changed lime.
    const act = cycle && activity(cycle)
    const isActive = (port: string) => act !== null && isActivePort(act, port)
    const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
    const toggle = (name: string) => setCollapsed(c => {
        const next = new Set(c)
        if (!next.delete(name)) next.add(name)
        return next
    })

    const chips = chipsFor(node, {
        driverOf: port => driverOf(circuit, port),
        isControl: port => {
            const comp = componentOf(circuit, port)
            return comp !== undefined && isControlSource(comp.type)
        },
        valueOf: port => cycle?.get(port),
        inputOf: port => cycle?.input(port),
        formatOf, isActive,
        tracedAt: port => shown?.ports.get(port) ?? [],
        changed,
    }, collapsed)

    // Control chips animate by what changed since the last step. Becoming used
    // or unused fades between dim and amber (a CSS transition, so the chip isn't
    // re-created); a new value while staying used pulses: a strong amber glow that settles.
    // The previous step's state is kept with the "state from previous renders" pattern.
    const controlNow = Object.fromEntries(Object.values(chips).flat()
        .filter(c => c.control).map(c => [c.port, `${c.active ? 1 : 0}:${cycle?.input(c.port)}`]))
    const controlKey = JSON.stringify(controlNow)
    const [controlTrack, setControlTrack] = useState({ version, now: controlKey, prev: controlKey })
    if (controlTrack.version !== version) setControlTrack({ version, now: controlKey, prev: controlTrack.now })
    const previous: Record<string, string> = JSON.parse(controlTrack.version === version ? controlTrack.prev : controlTrack.now)
    const pulses = (c: Chip) => {
        const before = previous[c.port], now = controlNow[c.port]
        return before !== undefined && before.startsWith('1:') && now.startsWith('1:') && before !== now
    }

    const input = (port: string) => cycle?.input(`${id}.${port}`)
    // BODY in `collapsed` means toggled away from the body's starting state.
    const bodyCollapsed = (bodyDef?.startCollapsed ?? false) !== collapsed.has(BODY)
    const bodySize = !bodyDef ? undefined
        : typeof bodyDef.size === 'function' ? bodyDef.size({ id, params: params ?? {}, collapsed: bodyCollapsed, state: cycle?.inspect(id), input }) : bodyDef.size
    // Content can make a node wider than minWidth, so top/bottom ports centre on the grid
    // line nearest the middle of its measured width.
    const measuredWidth = useStore(st => st.nodeLookup.get(id)?.measured?.width)
    const ports = portsFor(node)
    const layout = layoutNode({ form: visual.form, ports, body: bodyDef, bodySize, measuredWidth }, chips)
    const { height, minWidth, pad } = layout
    const portY = (name: string) => {
        const p = layout.at[name]
        return p && (p.side === 'left' || p.side === 'right') ? p.offset : height / 2
    }
    const portX = (name: string) => {
        const p = layout.at[name]
        return p && (p.side === 'top' || p.side === 'bottom') ? p.offset : layout.width / 2
    }

    // React Flow only re-measures a node's handles when the node resizes. Handles can
    // move without a resize (a chip collapsing, an inset handle), which would leave
    // wires ending at the old spot, so re-measure whenever any moves.
    // Not on mount: React Flow measures new nodes itself, and fitView waits on that.
    const updateNodeInternals = useUpdateNodeInternals()
    const lastHandleKey = useRef(layout.handleKey)
    useEffect(() => {
        if (lastHandleKey.current === layout.handleKey) return
        lastHandleKey.current = layout.handleKey
        updateNodeInternals(id)
    }, [layout.handleKey, id, updateNodeInternals])
    const endKeys = (name: string) => shown?.ends.get(`${id}.${name}`)
    const padding = `${pad.top}px ${pad.right}px ${pad.bottom}px ${pad.left}px`
    const summary = visual.summary?.(params ?? {})

    return (
        <div className={cx('node', `node-${visual.form}`, selected && 'node-selected', shown?.slices.has(id) && 'node-traced',
            bodyDef && 'body-node', bodyDef?.className)}
            style={{ minWidth, height, padding, ...hueVars(shown?.slices.get(id) ?? []) }}>
            {(Object.entries(ports) as [Side, string[]][]).flatMap(([side, names]) =>
                names.map(name => {
                    const at = layout.at[name].offset
                    const pos: CSSProperties = side === 'left' || side === 'right' ? { top: at } : { left: at }
                    const chip = chips[side].find(c => c.name === name)
                    // With a chip, the handle moves out to the chip's tip so wires meet the port, not the body.
                    const handlePos: CSSProperties = chip ? { ...pos, [side]: -OUT }
                        : layout.inset[side] ? { ...pos, [side]: layout.inset[side] } : pos
                    return (
                        <div key={name}>
                            {/* Where a field trace stops, the handle becomes its end marker. */}
                            <Handle id={name} type={data.outputs.some(o => o.name === name) ? 'source' : 'target'}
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
            {bodyDef ? <bodyDef.Body id={id} name={name} params={params ?? {}} input={input} height={height} portY={portY} portX={portX} isActive={isActive}
                box={{ width: layout.width, padLeft: pad.left, padRight: pad.right }}
                collapsed={bodyCollapsed} onToggle={() => toggle(BODY)}
                hasValues={cycle !== null} state={cycle?.inspect(id)} isChanged={key => changed.has(key)} version={version} /> : <>
                {visual.form === 'card' && visual.icon && <span className="node-icon"><Icon name={visual.icon} size="1.25rem" /></span>}
                <span className="node-text">
                    <span className="node-title">{name}</span>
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
