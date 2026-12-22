import type { Cycle } from '#src/sim/cycle.ts'
import { Simulator } from '#src/sim/simulator.ts'
import { changedSince } from './changes.ts'
import type { CircuitDocument } from './document.ts'
import type { Edit } from './edits.ts'
import { atProgramEnd } from './program.ts'
import { cycleRecord, type CycleRecord } from './cycleRecord.ts'
import { perCycle } from './perCycle.ts'

/** An action that threw, and why. The action is kept so the message can't advise the very thing that failed. */
export type SessionError = { action: 'step' | 'set' | 'reset'; message: string }

/**
 * What the current cycle looks like: everything the UI's `useCycle()` gives. A new object
 * after every change to the run, so a reader can tell that something changed; the same object until then.
 * An edit to the layout doesn't change it.
 */
export type CycleView = {
    /** The current cycle: read values with `get` and `input`, and state with `inspect`. */
    cycle: Cycle
    /**
     * Goes up whenever the current cycle is replaced: Step, Back, Reset, set and loading a program, so a reader
     * can tell a new cycle from the same one.
     */
    version: number
    /**
     * What changed on the last clock edge: output ports ("id.port"),
     * and registers and memory words (`stateKey(id, index)`, e.g. "regs[8]").
     */
    changed: ReadonlySet<string>
    /**
     * One cycle record per cycle kept, the current cycle last (cycleRecord.ts): the current record
     * feeds the program strip's focus, and past records tell which registers were written.
     * Empty for a circuit without an InstrMem.
     */
    records: readonly CycleRecord[]
    /** False at the end of the program, and while `error` is showing. */
    canStep: boolean
    /** False at cycle 0, and once every cycle kept has been undone. */
    canBack: boolean
    /** The last action that threw (e.g. a Step onto a misaligned `lw`), until Back, loading a program, `dismissError()` or a Reset that works. */
    error: SessionError | null
}

// Each cycle's record, worked out once: `records` lists every cycle's after every change.
const recordOf = perCycle(cycle => cycleRecord(cycle.circuit, cycle))

/**
 * One open circuit being simulated: its document (document.ts), its simulator, and the list of
 * cycles run so far, the current one last. Step adds a cycle, Back drops the last, and `edit`
 * replaces the document; everything the UI shows is worked out from the two. It knows nothing
 * about the screen: the UI reads it through the hooks in ui/workbench/SessionContext.ts, and
 * `subscribe` tells them when it changed.
 *
 * The actions are arrow-function fields, so they can be passed on directly (`onClick={session.back}`).
 */
export class Session {
    /** Goes up on Reset and on loading a program, so the UI can clear what belonged to the old run (pins). */
    epoch = 0

    private doc: CircuitDocument
    private readonly sim: Simulator
    /** How many cycles Back can undo. */
    private readonly backLimit: number
    /** Cycle 0 with the program loaded, for Reset: the list drops its oldest cycles at the limit. */
    private first: Cycle
    /** The cycles run so far, the current one last. Never empty. */
    private cycles: readonly Cycle[]
    private version = 0
    private error: SessionError | null = null
    private current: CycleView
    private readonly listeners = new Set<() => void>()

    /**
     * @param document the circuit to open; its program, if any, is loaded at cycle 0
     * @param backLimit how many cycles Back can undo; older ones are forgotten
     */
    constructor(document: CircuitDocument, backLimit = 1000) {
        this.doc = document
        this.backLimit = backLimit
        this.sim = new Simulator(document.circuit)
        this.first = this.sim.start(document.program?.words)
        this.cycles = [this.first]
        this.current = this.makeView()
    }

    /** The open circuit as it is now: the same object until the next edit that changes something. */
    get document(): CircuitDocument {
        return this.doc
    }

    /** The current cycle's view: the same object until the next change. */
    get view(): CycleView {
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

    /** One clock edge. On an error the Session stays on this cycle and the error is set. */
    step = (): void => {
        const next = this.attempt('step', () => this.sim.step(this.now))
        // The new cycle plus the `backLimit` before it. Cut after adding: slice(-0) would keep them all.
        if (next) this.moveTo([...this.cycles, next].slice(-(this.backLimit + 1)))
    }

    /** Undoes the last clock edge, if there's an earlier cycle to go back to. Clears the error. */
    back = (): void => {
        if (this.cycles.length < 2) return
        this.error = null
        this.moveTo(this.cycles.slice(0, -1))
    }

    /**
     * Back to cycle 0 with the program still loaded; changes and the error are cleared. If cycle 0
     * can't settle with the switches as they are, the Session stays on this cycle and the error is set.
     */
    reset = (): void => {
        const next = this.attempt('reset', () => this.sim.reset(this.first, this.now))
        if (next) this.restart(next)
    }

    /**
     * Changes the open circuit, e.g. `edit(move({ alu: { x: 160, y: 80 } }))` (edits.ts). The only
     * way the document changes. A new layout leaves the run as it is; a new program starts again
     * at cycle 0, with no earlier cycles and the error cleared.
     * @throws if the circuit can't hold the program (see Simulator.start); the document is then unchanged
     */
    edit = (change: Edit): void => {
        const before = this.doc
        const after = change(before)
        if (after === before) return
        // Rebuilding the simulator is #7. Until then such an edit would leave it running the old circuit.
        if (after.circuit !== before.circuit) throw new Error('edit(): components and wires can’t be changed yet')
        if (after.program === before.program) {
            this.doc = after
            this.tell()
            return
        }
        this.first = this.sim.start(after.program?.words)
        this.doc = after
        this.restart(this.first)
    }

    /**
     * Sets a hand-set input (a SwitchBank signal) between clock edges (see Simulator.set).
     * The clock stays put: the new cycle takes the current one's place.
     */
    set = (id: string, key: string, value: number): void => {
        const next = this.attempt('set', () => this.sim.set(this.now, id, key, value))
        if (next) this.moveTo([...this.cycles.slice(0, -1), next])
    }

    dismissError = (): void => {
        this.error = null
        this.notify()
    }

    /** The current cycle. */
    private get now(): Cycle {
        return this.cycles[this.cycles.length - 1]
    }

    // Makes a new cycle; if that throws, keeps the action and its message as the error and returns undefined.
    private attempt(action: SessionError['action'], make: () => Cycle): Cycle | undefined {
        try {
            return make()
        } catch (e) {
            this.error = { action, message: e instanceof Error ? e.message : String(e) }
            this.notify()
            return undefined
        }
    }

    // Starts again from this cycle 0, after a reset or a new program.
    private restart(cycle: Cycle): void {
        this.error = null
        this.epoch++
        this.moveTo([cycle])
    }

    private moveTo(cycles: readonly Cycle[]): void {
        this.cycles = cycles
        this.version++
        this.notify()
    }

    private makeView(): CycleView {
        const cycle = this.now
        return {
            cycle,
            version: this.version,
            changed: changedSince(this.cycles.at(-2), cycle),
            records: this.cycles.map(recordOf).filter(r => r !== undefined),
            canStep: !this.error && !atProgramEnd(this.doc.circuit, cycle),
            canBack: this.cycles.length > 1,
            error: this.error,
        }
    }

    // A new view, then every listener told.
    private notify(): void {
        this.current = this.makeView()
        this.tell()
    }

    private tell(): void {
        for (const l of this.listeners) l()
    }
}
