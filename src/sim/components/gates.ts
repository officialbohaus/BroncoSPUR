import { trunc } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// Helper gates (see docs/BroncoSPUR/Decisions/Abstraction Level.md): small glue
// logic like `Branch AND Zero`, not a way to build datapaths from gates.
//
// Two-input gates take `width` for both inputs, or `widthA` / `widthB` to size
// them separately. A narrower input is zero-extended, so the output is as wide
// as the wider input.

type GateParams = { width?: number, widthA?: number, widthB?: number }

const gate2 = (op: (a: number, b: number) => number) =>
    ({ width = 32, widthA = 0, widthB = 0 }: GateParams = {}): ComponentDef => {
        const wA = widthA > 0 ? widthA : width
        const wB = widthB > 0 ? widthB : width
        const outWidth = Math.max(wA, wB)
        return {
            inputs: [{ name: 'a', width: wA }, { name: 'b', width: wB }],
            outputs: [{ name: 'out', width: outWidth }],
            combInputs: ['a', 'b'],
            evaluate: ({ a, b }) => ({ out: trunc(op(a, b), outWidth) }),
        }
    }

export const and = gate2((a, b) => a & b)
export const or = gate2((a, b) => a | b)
export const xor = gate2((a, b) => a ^ b)
export const nand = gate2((a, b) => ~(a & b))
export const nor = gate2((a, b) => ~(a | b))
export const xnor = gate2((a, b) => ~(a ^ b))

export const not = ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'a', width }],
    outputs: [{ name: 'out', width }],
    combInputs: ['a'],
    evaluate: ({ a }) => ({ out: trunc(~a, width) }),
})
