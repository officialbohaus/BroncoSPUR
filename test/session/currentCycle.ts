import type { Cycle } from '#src/sim/cycle.ts'
import type { CycleView } from '#src/session/session.ts'

/** The view's cycle, for a test whose circuit runs. Throws when there is none, so the test fails here and says why. */
export function currentCycle({ cycle, problems }: CycleView): Cycle {
    if (!cycle) throw new Error(`The circuit can't run: ${problems.map(p => p.message).join('; ')}`)
    return cycle
}
