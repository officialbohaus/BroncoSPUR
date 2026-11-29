import { Handle, Position, type NodeProps } from '@xyflow/react'
import { useState, type CSSProperties } from 'react'
import { formatStacked, type StackedValue } from './format.ts'
import { Icon } from './Icon.tsx'
import { isControlSource, type Side } from './registry.ts'
import { useSim } from './SimContext.ts'
import type { ComponentNode as ComponentNodeType } from './toFlow.ts'
import { measure } from './measure.ts'
import { ValueText } from './ValueText.tsx'

const POSITION: Record<Side, Position> = {
    left: Position.Left, right: Position.Right, top: Position.Top, bottom: Position.Bottom,
}

// Canvas px. Chip text is monospace, so a chip's size follows from its character count.
const PORT_GAP = { card: 24, pill: 20 }   // minimum distance between neighbouring ports
const PORT_SPACE = 6                      // minimum space between two neighbouring chips
const MIN = { card: { w: 168, h: 72 }, pill: { w: 88, h: 40 } }
const CHAR = 6.1          // advance of a 10px monospace character
const CHIP_PAD = 16       // horizontal padding and border inside a chip (index.css .port-chip-*)
const DIVIDER = 11        // the divider between name and value, with its spacing
const PEEK = 11           // a collapsed value's hatch (14px + divider) minus the handle-side padding it replaces
const OUT = 8             // how far a chip sticks out past the node's edge; its handle sits at the tip
const CHIP_H = 16         // a one-line chip; stacked values grow it
const CHIP_VPAD = 4       // vertical padding and border around a stacked value
const TEXT_GAP = 10       // between the chips and the title
const BARE = { card: { across: 18, along: 12 }, pill: { across: 16, along: 0 } }  // padding where a side has no chips

type Chip = { name: string; value?: StackedValue; width: number; height: number; port: string; bits: number; changed: boolean }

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
    const { sim, formatOf, cycleFormat, setHoveredPort, changed } = useSim()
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
    const tier = visual.tier
    const portsOn = (s: Side) => visual.ports[s] ?? []

    const chipFor = (name: string): Chip => {
        const port = `${id}.${name}`
        const bits = widths.get(name)
        const value = bits !== undefined && showValues && !collapsed.has(name)
            ? formatStacked(sim.get(port), bits, formatOf(port, bits)) : undefined
        const size = value ? measure(value) : { width: 0, height: 0 }
        return {
            name, value, port, bits: bits ?? 0, changed: changed.has(port),
            width: name.length * CHAR + CHIP_PAD
                + (value ? DIVIDER + size.width : bits !== undefined && showValues ? PEEK : 0),
            height: Math.max(CHIP_H, size.height + CHIP_VPAD),
        }
    }
    // Every input gets a chip naming the port it feeds. An output gets one too, unless
    // it's a pill's only output on that side with no value to show (a Constant's `out`).
    const needsChip = (name: string, s: Side) =>
        !widths.has(name) || tier === 'card' || showValues || portsOn(s).length > 1
    const chips = Object.fromEntries((['left', 'right', 'top', 'bottom'] as Side[])
        .map(s => [s, portsOn(s).filter(n => needsChip(n, s)).map(chipFor)])) as Record<Side, Chip[]>

    const across = (s: Side) => chips[s].length
        ? Math.max(...chips[s].map(c => c.width)) - OUT + TEXT_GAP : BARE[tier].across
    const tallest = (s: Side) => Math.max(0, ...chips[s].map(c => c.height))
    const along = (s: Side) => chips[s].length ? tallest(s) - OUT + 6 : BARE[tier].along
    const rowWidth = (s: Side) => chips[s].reduce((w, c) => w + c.width + 8, 8)
    // Ports sit at (i+1)/(n+1) of the height, so spread them out when stacked values make chips tall.
    const sideHeight = (s: Side) =>
        (portsOn(s).length + 1) * Math.max(PORT_GAP[tier], tallest(s) + PORT_SPACE)

    const height = Math.max(MIN[tier].h, sideHeight('left'), sideHeight('right'))
    const minWidth = Math.max(MIN[tier].w, rowWidth('top'), rowWidth('bottom'))
    const padding = `${along('top')}px ${across('right')}px ${along('bottom')}px ${across('left')}px`
    const summary = visual.summary?.(params ?? {})

    return (
        <div className={`node node-${tier}${selected ? ' node-selected' : ''}`} style={{ minWidth, height, padding }}>
            {(Object.entries(visual.ports) as [Side, string[]][]).flatMap(([side, names]) =>
                names.map((name, i) => {
                    const at = `${((i + 1) / (names.length + 1)) * 100}%`
                    const pos: CSSProperties = side === 'left' || side === 'right' ? { top: at } : { left: at }
                    const chip = chips[side].find(c => c.name === name)
                    // With a chip, the handle moves out to the chip's tip so wires meet the port, not the body.
                    const handlePos: CSSProperties = chip ? { ...pos, [side]: -OUT } : pos
                    return (
                        <div key={name}>
                            <Handle id={name} type={widths.has(name) ? 'source' : 'target'}
                                position={POSITION[side]} isConnectable={false} style={handlePos} />
                            {chip && <PortChip chip={chip} side={side} style={pos} onHover={setHoveredPort}
                                output={widths.has(name) && showValues} collapsed={collapsed.has(name)}
                                onToggle={() => toggle(name)} onCycle={() => cycleFormat(chip.port, chip.bits)} />}
                        </div>
                    )
                }),
            )}
            {tier === 'card' && visual.icon && <span className="node-icon"><Icon name={visual.icon} size="1.25rem" /></span>}
            <span className="node-text">
                <span className="node-title">{visual.title}{summary !== undefined && <span className="node-summary"> {summary}</span>}</span>
                <span className="node-id">{id}</span>
            </span>
        </div>
    )
}

type ChipProps = {
    chip: Chip; side: Side; style: CSSProperties
    output: boolean; collapsed: boolean
    onToggle(): void; onCycle(): void
    /** Called with the chip's port on mouse enter and null on leave, to highlight its wires. */
    onHover(port: string | null): void
}

function PortChip({ chip, side, style, output, collapsed, onToggle, onCycle, onHover }: ChipProps) {
    const stop = (f: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); f() }
    return (
        <span className={`port-chip port-chip-${side}${output ? ' port-chip-out' : ''}`} style={style}
            onMouseEnter={() => onHover(chip.port)} onMouseLeave={() => onHover(null)}>
            {output
                ? <button className="port-name nodrag nopan" onClick={stop(onToggle)}
                    title={collapsed ? `Show ${chip.port}` : `Hide ${chip.port}`}>{chip.name}</button>
                : <span className="port-name">{chip.name}</span>}
            {output && collapsed && (
                <button className={`port-value-peek nodrag nopan${chip.changed ? ' changed' : ''}`} onClick={stop(onToggle)}
                    title={`Show ${chip.port}`} aria-label={`Show ${chip.port}`} />
            )}
            {chip.value !== undefined && (
                <button className={`port-value nodrag nopan${chip.changed ? ' changed' : ''}`} onClick={stop(onCycle)} disabled={chip.bits === 1}
                    title={chip.bits > 1 ? 'Change format (hex → bin → dec)' : undefined}>
                    <ValueText value={chip.value} />
                </button>
            )}
        </span>
    )
}
