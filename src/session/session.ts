import { checkCircuit, errorsIn, type Problem } from '#src/sim/checkCircuit.ts'
import type { Cycle } from '#src/sim/cycle.ts'
import { Simulator } from '#src/sim/simulator.ts'
import { changedSince } from './changes.ts'
import { sameBehaviour, type CircuitDocument } from './document.ts'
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
    /**
     * The current cycle: read values with `get` and `input`, and state with `inspect`. Null when
     * the circuit can't run: there are no values then, and Step, Back and Reset do nothing.
     */
    cycle: Cycle | null
    /**
     * Everything wrong with the circuit, warnings included. With an error in it, `cycle` is null.
     */
    problems: readonly Problem[]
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
     * Empty for a circuit without an InstrMem, and while there's no cycle.
     */
    records: readonly CycleRecord[]
    /** False at the end of the program, while `error` is showing, and when the circuit can't run. */
    canStep: boolean
    /** False at cycle 0, and once every cycle kept has been undone. */
    canBack: boolean
    /** The last action that threw (e.g. a Step onto a misaligned `lw`), until Back, loading a program, `dismissError()` or a Reset that works. */
    error: SessionError | null
}

/** The problem of a circuit that passes `checkCircuit` but throws as cycle 0 settles, e.g. on a misaligned address. */
const cannotStart = (e: unknown): Problem => ({
    severity: 'error', code: 'cannot-start', components: [], wires: [],
    message: `The circuit can’t start. ${e instanceof Error ? e.message : String(e)}`,
})

// Each cycle's record, worked out once: `records` lists every cycle's after every change.
const recordOf = perCycle(cycle => cycleRecord(cycle.circuit, cycle))

/**
 * One open circuit being simulated: its document (document.ts), its simulator, and the list of
 * cycles run so far, the current one last. Step adds a cycle, Back drops the last, and `edit`
 * replaces the document; everything the UI shows is worked out from the two. It knows nothing
 * about the screen: the UI reads it through the hooks in ui/workbench/SessionContext.ts, and
 * `subscribe` tells them when it changed.
 *
 * A circuit with errors opens too (Decisions/Circuit Document.md): its problems are listed, there
 * is no cycle, and only `edit` does anything.
 *
 * The actions are arrow-function fields, so they can be passed on directly (`onClick={session.back}`).
 */
export class Session {
    /** Goes up on Reset and on loading a program, so the UI can clear what belonged to the old run (pins). */
    epoch = 0

    private doc: CircuitDocument
    /** Null when the circuit has an error, so it can't be built. */
    private readonly sim: Simulator | null
    private problems: readonly Problem[]
    /** How many cycles Back can undo. */
    private readonly backLimit: number
    /** Cycle 0 with the program loaded, for Reset: the list drops its oldest cycles at the limit. Null when the circuit can't run. */
    private first: Cycle | null = null
    /** The cycles run so far, the current one last. Empty only when the circuit can't run. */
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
        this.problems = checkCircuit(document.circuit)
        this.sim = errorsIn(this.problems).length > 0 ? null : new Simulator(document.circuit)
        try {
            this.first = this.sim?.start(document.program?.words) ?? null
        } catch (e) {
            this.problems = [...this.problems, cannotStart(e)]
        }
        this.cycles = this.first ? [this.first] : []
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

    /** False at the end of the program, while an error is showing, and when the circuit can't run. */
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
        const { sim, now } = this
        if (!sim || !now) return
        const next = this.attempt('step', () => sim.step(now))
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
        const { sim, first, now } = this
        if (!sim || !first || !now) return
        const next = this.attempt('reset', () => sim.reset(first, now))
        if (next) this.restart(next)
    }

    /**
     * Changes the open circuit, e.g. `edit(move({ alu: { x: 160, y: 80 } }))` (edits.ts). The only
     * way the document changes. A new layout or name leaves the run as it is; a new program starts again
     * at cycle 0, with no earlier cycles and the error cleared.
     *
     * A circuit that can't run takes any program: one that can't be built doesn't check it, and one
     * that couldn't start tries again, listing a new `cannot-start` problem if it still can't.
     * @throws if the circuit is running and can't start with the program (see Simulator.start);
     * the document and the run are then unchanged
     */
    edit = (change: Edit): void => {
        const before = this.doc
        const after = change(before)
        if (after === before) return
        // Rebuilding the simulator is #7. Until then such an edit would leave it running the old circuit.
        if (after.circuit !== before.circuit && !sameBehaviour(after.circuit, before.circuit)) throw new Error('edit(): components and wires can’t be changed yet')
        if (after.program === before.program) {
            this.doc = after
            this.tell()
            return
        }
        if (this.sim) {
            // What kept the last program from starting may not apply to this one.
            const problems = this.problems.filter(p => p.code !== 'cannot-start')
            try {
                this.first = this.sim.start(after.program?.words)
            } catch (e) {
                // Only a circuit that's running has a run to protect by refusing the program.
                if (this.now) throw e
                problems.push(cannotStart(e))
            }
            this.problems = problems
        }
        this.doc = after
        this.restart(this.first)
    }

    /**
     * Sets a hand-set input (a SwitchBank signal) between clock edges (see Simulator.set).
     * The clock stays put: the new cycle takes the current one's place.
     */
    set = (id: string, key: string, value: number): void => {
        const { sim, now } = this
        if (!sim || !now) return
        const next = this.attempt('set', () => sim.set(now, id, key, value))
        if (next) this.moveTo([...this.cycles.slice(0, -1), next])
    }

    dismissError = (): void => {
        this.error = null
        this.notify()
    }

    /** The current cycle, or null when the circuit can't run. */
    private get now(): Cycle | null {
        return this.cycles.at(-1) ?? null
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
    private restart(cycle: Cycle | null): void {
        this.error = null
        this.epoch++
        this.moveTo(cycle ? [cycle] : [])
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
            problems: this.problems,
            version: this.version,
            changed: cycle ? changedSince(this.cycles.at(-2), cycle) : new Set(),
            records: this.cycles.map(recordOf).filter(r => r !== undefined),
            canStep: cycle !== null && !this.error && !atProgramEnd(this.doc.circuit, cycle),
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
