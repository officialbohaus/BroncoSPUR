import { trunc } from "#src/sim/bits.ts"
import { component, width } from "#src/sim/component.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// The two-input gates (components/Logic/) differ only in their operation, so each is
// built here. Helper gates (see site/src/content/docs/Decisions/Abstraction Level.md) are
// small glue logic like `Branch AND Zero`, not a way to build datapaths from gates.

/**
 * A two-input gate. A narrower input is zero-extended, so the output is as wide as the
 * wider input, and the result is truncated to that width.
 * @param gate.name what the gate is called in its summary, e.g. `AND`
 * @param gate.out the operation, as the output's description shows it, e.g. `a & b`
 */
export const gate2 = ({ name, out, op, ...rest }: {
    name: string
    out: string
    op: (a: number, b: number) => number
} & Pick<ComponentDef, 'outputUses'>) => component({
    summary: `A bitwise ${name} of \`a\` and \`b\`. Helper logic for small glue such as \`Branch AND Zero\`, not for building datapaths out of gates.`,
    params: {
        width: width('Width of both inputs and the output, in bits.'),
        widthA: width("Width of `a` alone, when it differs from `b`'s.", { default: p => p.width, defaultText: 'width' }),
        widthB: width("Width of `b` alone, when it differs from `a`'s.", { default: p => p.width, defaultText: 'width' }),
    },
    build: ({ widthA, widthB }): ComponentDef => {
        const outWidth = Math.max(widthA, widthB)
        return {
            inputs: [
                { name: 'a', width: widthA, about: "The first input. Zero-extended if it's narrower than `b`." },
                { name: 'b', width: widthB, about: "The second input. Zero-extended if it's narrower than `a`." },
            ],
            outputs: [{ name: 'out', width: outWidth, about: `\`${out}\`, as wide as the wider input.` }],
            combInputs: ['a', 'b'],
            evaluate: ({ a, b }) => ({ out: trunc(op(a, b), outWidth) }),
            ...rest,
        }
    },
})
