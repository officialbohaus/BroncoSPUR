import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { describe } from '#src/sim/library.ts'
import { Simulator } from '#src/sim/simulator.ts'
import type { CircuitFile } from '#src/sim/types.ts'
import { changedPorts, popSnapshot, pushSnapshot, type Snapshot } from './changes.ts'
import { defaultFormat, nextFormat, type Format } from './format.ts'
import { atProgramEnd } from './program.ts'

// The Simulator is mutable and lives outside React. Every action bumps `version`,
// which is part of the context value, so everything that reads the sim re-renders.

export type SimView = {
    sim: Simulator
    circuit: CircuitFile
    version: number
    canStep: boolean
    step(): void
    back(): void
    reset(): void

    /** The wire whose value tooltip is pinned (an edge id, i.e. its `to` port). */
    pinned: string | null
    setPinned(id: string | null): void
    hovered: string | null
    setHovered(id: string | null): void
    /** The port chip under the mouse ("id.port"): its wires are highlighted. */
    hoveredPort: string | null
    setHoveredPort(port: string | null): void

    /** Output ports ("id.port") whose value changed on the last clock edge: drawn in lime. */
    changed: ReadonlySet<string>

    /** Display format for a driving port; shared by every wire fanning out from it and by the Inspector. */
    formatOf(port: string, width: number): Format
    cycleFormat(port: string, width: number): void
}

export const SimContext = createContext<SimView | null>(null)

export function useSim(): SimView {
    const v = useContext(SimContext)
    if (!v) throw new Error('useSim() outside <SimContext>')
    return v
}

export function useSimulator(circuit: CircuitFile): SimView {
    const [sim] = useState(() => new Simulator(circuit))
    const outputs = useMemo(() => circuit.components.flatMap(c =>
        describe(c.type, c.params).outputs.map(p => `${c.id}.${p.name}`)), [circuit])
    const snapshot = useCallback((): Snapshot => new Map(outputs.map(p => [p, sim.get(p)])), [outputs, sim])
    const [history, setHistory] = useState<Snapshot[]>(() => [snapshot()])
    const changed = useMemo(() => changedPorts(history), [history])
    const [version, setVersion] = useState(0)
    const [pinned, setPinned] = useState<string | null>(null)
    const [hovered, setHovered] = useState<string | null>(null)
    const [hoveredPort, setHoveredPort] = useState<string | null>(null)
    const [formats, setFormats] = useState<Record<string, Format>>({})

    const bump = useCallback(() => setVersion(v => v + 1), [])

    const formatOf = useCallback(
        (port: string, width: number) => formats[port] ?? defaultFormat(width),
        [formats],
    )
    const cycleFormat = useCallback(
        (port: string, width: number) =>
            setFormats(f => ({ ...f, [port]: nextFormat(f[port] ?? defaultFormat(width)) })),
        [],
    )

    return useMemo<SimView>(() => ({
        sim, circuit, version,
        canStep: !atProgramEnd(circuit, sim),
        step: () => {
            sim.step()
            const snap = snapshot()
            setHistory(h => pushSnapshot(h, snap, sim.HISTORY_SIZE))
            bump()
        },
        back: () => {
            if (!sim.canBack) return
            sim.back()
            setHistory(popSnapshot)
            bump()
        },
        reset: () => {
            sim.reset()
            setHistory([snapshot()])
            setPinned(null)
            bump()
        },
        pinned, setPinned, hovered, setHovered, hoveredPort, setHoveredPort,
        changed, formatOf, cycleFormat,
    }), [sim, circuit, version, bump, snapshot, pinned, hovered, hoveredPort, changed, formatOf, cycleFormat])
}
