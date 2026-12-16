import { describe } from '#src/sim/library.ts'
import { Simulator } from '#src/sim/simulator.ts'
import type { CircuitFile } from '#src/sim/types.ts'
import { changedPorts, popCapped, pushCapped, stateEntries, type Snapshot } from './changes.ts'
import { atProgramEnd } from './program.ts'
import { cycleRecord, type CycleRecord } from './cycleRecord.ts'

/**
 * What the current cycle looks like: everything `useCycle()` gives. A new object after
 * every change to the Session, so React re-renders its readers; the same object until then.
 */
export type CycleView = {
    /** The simulator. Read with `get` and `inspect`; change it only through the Session. */
    sim: Simulator
    /** Goes up on every clock edge and every `set`. Caches of per-cycle analyses are keyed by it. */
    version: number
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
    /** False at the end of the program, and while `error` is showing. */
    canStep: boolean
    /** The message from the last action that threw (e.g. a misaligned `lw`); cleared by Back, Reset and load. */
    error: string | null
}

/**
 * One circuit being simulated: the simulator and the per-cycle histories kept beside it,
 * a change snapshot and a cycle record per cycle, pushed on Step and popped on Back.
 * Plain TypeScript with no React: `useSession()` and `useCycle()` (SessionContext.ts)
 * read it, and `subscribe` tells them when it changed. Change the sim only through the
 * actions here, so `version` (and every cache keyed by it) moves on.
 *
 * The actions are arrow-function fields, so they can be passed on directly (`onClick={session.back}`).
 */
export class Session {
    readonly sim: Simulator
    /** The circuit as loaded (components, wires and layout). Fixed for the Session's life. */
    readonly circuit: CircuitFile
    /** Goes up on Reset and on loading a program, so the UI can clear what belonged to the old run (pins). */
    epoch = 0

    private readonly outputs: string[]
    private snapshots: Snapshot[]
    private records: CycleRecord[]
    private version = 0
    private error: string | null = null
    private current: CycleView
    private readonly listeners = new Set<() => void>()

    /** @param program words to load at start, if any (see Simulator.load) */
    constructor(circuit: CircuitFile, program?: number[]) {
        this.circuit = circuit
        this.sim = new Simulator(circuit)
        if (program) this.sim.load(program)
        this.outputs = circuit.components.flatMap(c => describe(c.type, c.params).outputs.map(p => `${c.id}.${p.name}`))
        this.snapshots = [this.snapshot()]
        const r = this.record()
        this.records = r ? [r] : []
        this.current = this.view()
    }

    /** The current cycle's view: the same object until the next change. */
    get cycle(): CycleView {
        return this.current
    }

    /** False at the end of the program, and while an error is showing. */
    get canStep(): boolean {
        return this.current.canStep
    }

    /** Calls `listener` after every change; returns the function that stops it. */
    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }

    /** One clock edge. On an error the sim stays on this cycle and the error is set. */
    step = (): void => {
        // step() is all or nothing, so after an error the sim is still on this cycle
        if (!this.attempt(() => this.sim.step())) return
        this.snapshots = pushCapped(this.snapshots, this.snapshot(), this.sim.HISTORY_SIZE)
        const r = this.record()
        if (r) this.records = pushCapped(this.records, r, this.sim.HISTORY_SIZE)
        this.version++
        this.notify()
    }

    /** Undoes the last clock edge, if the sim's history allows (`sim.canBack`). Clears the error. */
    back = (): void => {
        if (!this.sim.canBack) return
        this.sim.back()
        this.snapshots = popCapped(this.snapshots)
        this.records = popCapped(this.records)
        this.error = null
        this.version++
        this.notify()
    }

    /** Back to cycle 0 with the program still loaded; changes and the error are cleared. */
    reset = (): void => {
        this.sim.reset()
        this.restart()
    }

    /** Loads a program (see Simulator.load): cycle 0, empty history, changes and the error cleared. */
    load = (words: number[]): void => {
        this.sim.load(words)
        this.restart()
    }

    /**
     * Sets a hand-set input (a SwitchBank signal) between clock edges (see Simulator.set).
     * The cycle stays put; the current cycle's snapshot and cycle record are redone.
     */
    set = (id: string, key: string, value: number): void => {
        if (!this.attempt(() => this.sim.set(id, key, value))) return
        this.snapshots = [...this.snapshots.slice(0, -1), this.snapshot()]
        const r = this.record()
        if (r) this.records = [...this.records.slice(0, -1), r]
        this.version++
        this.notify()
    }

    dismissError = (): void => {
        this.error = null
        this.notify()
    }

    // Runs a sim action; if it throws, keeps its message as the error and says it failed.
    private attempt(action: () => void): boolean {
        try {
            action()
            return true
        } catch (e) {
            this.error = e instanceof Error ? e.message : String(e)
            this.notify()
            return false
        }
    }

    // Starts again from cycle 0, after reset() or load().
    private restart(): void {
        this.snapshots = [this.snapshot()]
        const r = this.record()
        this.records = r ? [r] : []
        this.error = null
        this.epoch++
        this.version++
        this.notify()
    }

    private snapshot(): Snapshot {
        return new Map([
            ...this.outputs.map(p => [p, this.sim.get(p)] as [string, number]),
            ...this.circuit.components.flatMap(c => stateEntries(c.id, this.sim.inspect(c.id))),
        ])
    }

    private record(): CycleRecord | undefined {
        return cycleRecord(this.circuit, this.sim)
    }

    private view(): CycleView {
        return {
            sim: this.sim,
            version: this.version,
            changed: changedPorts(this.snapshots),
            records: this.records,
            canStep: !this.error && !atProgramEnd(this.circuit, this.sim),
            error: this.error,
        }
    }

    // A new view, then every listener told.
    private notify(): void {
        this.current = this.view()
        for (const l of this.listeners) l()
    }
}
