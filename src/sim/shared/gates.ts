import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// The two-input gates (components/Logic/) differ only in their operation, so each is
// built here. Helper gates (see site/src/content/docs/Decisions/Abstraction Level.md) are
// small glue logic like `Branch AND Zero`, not a way to build datapaths from gates.

/** A two-input gate's params: `width` for both inputs, or `widthA` / `widthB` to size them separately (0 means "use `width`"). */
type GateParams = { width?: number, widthA?: number, widthB?: number }

/**
 * A two-input gate factory for `op`. A narrower input is zero-extended, so the output
 * is as wide as the wider input, and the result is truncated to that width.
 * @param rest what this gate says about itself besides its operation, e.g. `outputUses`
 */
export const gate2 = (op: (a: number, b: number) => number, rest: Pick<ComponentDef, 'outputUses'> = {}) =>
    ({ width = 32, widthA = 0, widthB = 0 }: GateParams = {}): ComponentDef => {
        const wA = widthA > 0 ? widthA : width
        const wB = widthB > 0 ? widthB : width
        const outWidth = Math.max(wA, wB)
        return {
            inputs: [{ name: 'a', width: wA }, { name: 'b', width: wB }],
            outputs: [{ name: 'out', width: outWidth }],
            combInputs: ['a', 'b'],
            evaluate: ({ a, b }) => ({ out: trunc(op(a, b), outWidth) }),
            ...rest,
        }
    }
