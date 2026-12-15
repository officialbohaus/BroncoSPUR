import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { describe } from '#src/sim/library.ts'
import { Simulator } from '#src/sim/simulator.ts'
import type { CircuitFile } from '#src/sim/types.ts'
import { changedPorts, popSnapshot, pushSnapshot, stateEntries, type Snapshot } from './changes.ts'
import { defaultFormat, nextFormat, type Format } from '../shared/format.ts'
import { atProgramEnd } from './program.ts'
import { cycleRecord, type CycleRecord } from './cycleRecord.ts'
import type { Field } from '#src/sim/tools/disassembler.ts'

// The Simulator is mutable and lives outside React. Every action bumps `version`,
// which is part of the context value, so everything that reads the sim re-renders.

/**
 * What `useSim()` gives every component: the simulator, the actions that drive it, and
 * the UI state several components share (hover, pins, formats, change highlighting).
 * Read sim values from `sim` during render; change the sim only through the actions
 * here, so `version` (and every cache keyed by it) moves on.
 */
export type SimView = {
    /** The simulator. Read with `get` and `inspect`; don't call its mutating methods directly. */
    sim: Simulator
    /** The circuit being simulated, as loaded (components, wires and layout). */
    circuit: CircuitFile
    /** Goes up on every action that changes the sim. Caches of per-cycle analyses are keyed by it. */
    version: number
    /** False at the end of the program, and while `error` is showing. */
    canStep: boolean
    /** One clock edge. On an error the sim stays on this cycle and `error` is set. */
    step(): void
    /** Undoes the last clock edge, if the sim's history allows (`sim.canBack`). Clears `error`. */
    back(): void
    /** Back to cycle 0 with the program still loaded; pins, changes and the error are cleared. */
    reset(): void
    /** Loads a program (see Simulator.load): cycle 0, empty history, pins and changes cleared. */
    load(words: number[]): void
    /**
     * Sets a hand-set input (a SwitchBank signal) between clock edges (see Simulator.set).
     * The cycle stays put; the current cycle's snapshot and cycle record are redone.
     */
    set(id: string, key: string, value: number): void

    /** The message from the last action that threw (e.g. a misaligned `lw`); cleared by Back, Reset and load. */
    error: string | null
    dismissError(): void

    /** The wire whose value tooltip is pinned (an edge id, i.e. its `to` port). */
    pinned: string | null
    setPinned(id: string | null): void
    /** The wire under the mouse (an edge id): it shows its value. */
    hovered: string | null
    setHovered(id: string | null): void
    /** The port chip under the mouse ("id.port"): its wires are highlighted. */
    hoveredPort: string | null
    setHoveredPort(port: string | null): void
    /** The node under the mouse: a traced Slice lights its token. */
    hoveredNode: string | null
    setHoveredNode(id: string | null): void

    /**
     * Linking the instruction to the datapath (fieldLink.ts): the token under the mouse
     * and the pinned ones, each named by its first field (`rs`; `opcode` for the
     * mnemonic). Pins name fields, not tokens, so they stay across Step.
     */
    fieldHover: Field | null
    setFieldHover(field: Field | null): void
    fieldPins: readonly Field[]
    /** Pins a field, or unpins it if it's pinned. */
    togglePin(field: Field): void
    clearPins(): void

    /**
     * What changed on the last clock edge, drawn in lime: output ports ("id.port"),
     * and registers and memory words (`stateKey(id, index)`, e.g. "regs[8]").
     */
    changed: ReadonlySet<string>

    /**
     * One cycle record per cycle so far, the current cycle last (cycleRecord.ts): the current record
     * feeds the program strip's focus, and past records tell which registers were written.
     * Empty for a circuit without an InstrMem.
     */
    records: readonly CycleRecord[]

    /** Display format for a driving port; shared by every wire fanning out from it and by the Inspector. */
    formatOf(port: string, width: number): Format
    /** Moves a driving port on to its next format (hex → bin → dec). */
    cycleFormat(port: string, width: number): void
}

/** Provides the `SimView` from `useSimulator()`; `Workbench` (App.tsx) wraps the whole screen in it. */
export const SimContext = createContext<SimView | null>(null)

/** The current `SimView`. Re-renders the caller on every sim action. Throws outside `<SimContext>`. */
export function useSim(): SimView {
    const v = useContext(SimContext)
    if (!v) throw new Error('useSim() outside <SimContext>')
    return v
}

/**
 * Creates the simulator for `circuit` once, and returns the `SimView` that drives it.
 * Keeps the per-cycle histories (change snapshots and cycle records, pushed on Step and
 * popped on Back) and the shared UI state. To start over with another circuit, remount
 * the caller (App keys `Workbench` by template): the circuit is only read on the first render.
 * @param program words to load at start, if any (see Simulator.load)
 */
export function useSimulator(circuit: CircuitFile, program?: number[]): SimView {
    const [sim] = useState(() => {
        const s = new Simulator(circuit)
        if (program) s.load(program)
        return s
    })
    const outputs = useMemo(() => circuit.components.flatMap(c =>
        describe(c.type, c.params).outputs.map(p => `${c.id}.${p.name}`)), [circuit])
    const snapshot = useCallback((): Snapshot => new Map([
        ...outputs.map(p => [p, sim.get(p)] as [string, number]),
        ...circuit.components.flatMap(c => stateEntries(c.id, sim.inspect(c.id))),
    ]), [circuit, outputs, sim])
    const [history, setHistory] = useState<Snapshot[]>(() => [snapshot()])
    const changed = useMemo(() => changedPorts(history), [history])
    const row = useCallback((): CycleRecord[] => {
        const r = cycleRecord(circuit, sim)
        return r ? [r] : []
    }, [circuit, sim])
    const [records, setRecords] = useState<CycleRecord[]>(row)
    const [version, setVersion] = useState(0)
    const [pinned, setPinned] = useState<string | null>(null)
    const [hovered, setHovered] = useState<string | null>(null)
    const [hoveredPort, setHoveredPort] = useState<string | null>(null)
    const [hoveredNode, setHoveredNode] = useState<string | null>(null)
    const [fieldHover, setFieldHover] = useState<Field | null>(null)
    const [fieldPins, setFieldPins] = useState<readonly Field[]>([])
    const [formats, setFormats] = useState<Record<string, Format>>({})
    const [error, setError] = useState<string | null>(null)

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

    // Starts again from cycle 0, after reset() or load().
    const restart = useCallback(() => {
        setHistory([snapshot()])
        setRecords(row())
        setPinned(null)
        setFieldPins([])
        setError(null)
        bump()
    }, [snapshot, row, bump])

    return useMemo<SimView>(() => ({
        sim, circuit, version,
        canStep: !error && !atProgramEnd(circuit, sim),
        step: () => {
            // step() is all or nothing, so after an error the sim is still on this cycle
            try {
                sim.step()
            } catch (e) {
                setError(e instanceof Error ? e.message : String(e))
                return
            }
            const snap = snapshot()
            setHistory(h => pushSnapshot(h, snap, sim.HISTORY_SIZE))
            const r = row()
            setRecords(t => r.length ? pushSnapshot(t, r[0], sim.HISTORY_SIZE) : t)
            bump()
        },
        back: () => {
            if (!sim.canBack) return
            sim.back()
            setHistory(h => popSnapshot(h))
            setRecords(t => popSnapshot(t))
            setError(null)
            bump()
        },
        reset: () => {
            sim.reset()
            restart()
        },
        load: (words: number[]) => {
            sim.load(words)
            restart()
        },
        set: (id: string, key: string, value: number) => {
            try {
                sim.set(id, key, value)
            } catch (e) {
                setError(e instanceof Error ? e.message : String(e))
                return
            }
            const snap = snapshot()
            setHistory(h => [...h.slice(0, -1), snap])
            const r = row()
            setRecords(t => r.length ? [...t.slice(0, -1), r[0]] : t)
            bump()
        },
        error,
        dismissError: () => setError(null),
        pinned, setPinned, hovered, setHovered, hoveredPort, setHoveredPort, hoveredNode, setHoveredNode,
        fieldHover, setFieldHover, fieldPins,
        togglePin: (f: Field) => setFieldPins(p => p.includes(f) ? p.filter(x => x !== f) : [...p, f]),
        clearPins: () => setFieldPins([]),
        changed, records, formatOf, cycleFormat,
    }), [sim, circuit, version, bump, snapshot, row, restart, error, pinned, hovered, hoveredPort, hoveredNode,
        fieldHover, fieldPins, changed, records, formatOf, cycleFormat])
}
