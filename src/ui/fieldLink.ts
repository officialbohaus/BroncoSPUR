// Which field traces the canvas shows, and which tokens of the current instruction are
// lit (Decisions/UI, "Instruction tracing"). A token is named by its first field
// (`rs`, or `opcode` for the mnemonic, whose trace also includes `funct` on R-type),
// and each has its own hue, `--trace-<key>`. The pinned traces and the hovered one are
// computed together, so where two meet (rs and rt at the ALU) they go on as a
// combination, drawn in alternating stripes of their hues.
import type { CSSProperties } from 'react'
import { bits } from '#src/sim/bits.ts'
import type { Field, Token } from '#src/sim/tools/disassembler.ts'
import { FIELD_BITS, traceFields, type Traces } from './fieldTrace.ts'
import { useSim } from './SimContext.ts'

export const tokenKey = (t: Token): Field | undefined => t.fields?.[0]

/** A key's hue, as a CSS color. */
export const hue = (key: Field) => `var(--trace-${key})`

/** Stripe length along a combined wire, px. */
const STRIPE = 8

/**
 * Inline CSS variables for something drawn in one or more keys' hues: `--tc` is the
 * first hue; with several, `--tc-stripes` is a striped gradient (for borders) and
 * `--tc-ring` a ring split between them (for end markers).
 */
export function hueVars(keys: readonly Field[]): CSSProperties {
    if (keys.length === 0) return {}
    const vars: Record<string, string> = { '--tc': hue(keys[0]) }
    if (keys.length > 1) {
        vars['--tc-stripes'] = `repeating-linear-gradient(90deg, ${keys.map((k, i) =>
            `${hue(k)} ${i * 4}px ${(i + 1) * 4}px`).join(', ')})`
        const step = 100 / keys.length
        vars['--tc-ring'] = `conic-gradient(${keys.map((k, i) => `${hue(k)} ${i * step}% ${(i + 1) * step}%`).join(', ')})`
    }
    return vars as CSSProperties
}

/** Dash settings for each key's stroke, so the keys alternate along a combined wire. */
export const stripes = (keys: readonly Field[]) => keys.map((key, i) => ({
    key,
    color: hue(key),
    // The first is drawn solid underneath; each other key covers its own slot in the cycle.
    dash: i === 0 ? undefined : `${STRIPE} ${STRIPE * (keys.length - 1)}`,
    offset: -i * STRIPE,
}))

export type FieldLink = {
    /** The traces to draw (pinned and hovered together), or null if none. */
    shown: Traces | null
    /** Whether any of these keys is pinned: a pinned trace shows values along the way. */
    labelled(keys: readonly Field[]): boolean
    /** Whether a token should be lit: its trace is shown, or the hovered wire, port or Slice is on it. */
    lit(key: Field): boolean
    /** For each bit of the instruction word (index = bit number), the key of the shown trace it belongs to. */
    bitKeys: readonly (Field | undefined)[]
    /**
     * The registers named by lit register fields (rs, rt, rd), each with those fields'
     * keys: `$t0` → ['rs', 'rt'] for `add $t0, $t0, $t1` with both lit. The Registers
     * panel highlights them as the canvas does.
     */
    registers: ReadonlyMap<number, readonly Field[]>
}

export function useFieldLink(): FieldLink {
    const { sim, circuit, version, trace, fieldHover, fieldPins, hovered, hoveredPort, hoveredNode } = useSim()
    const tokens = trace.at(-1)?.tokens ?? []
    const fieldsOf = (key: Field) => tokens.find(t => tokenKey(t) === key)?.fields
    const groupsFor = (keys: readonly Field[]) => keys.flatMap(key => {
        const fields = fieldsOf(key)
        return fields ? [{ key, fields }] : []
    })
    const keys = fieldHover && !fieldPins.includes(fieldHover) ? [...fieldPins, fieldHover] : fieldPins
    const groups = groupsFor(keys)
    const shown = groups.length ? traceFields(circuit, sim, version, groups) : null
    const on = (t: Traces, key: Field) =>
        (hovered !== null && !!t.wires.get(hovered)?.includes(key))
        || (hoveredPort !== null && !!t.ports.get(hoveredPort)?.includes(key))
        || (hoveredNode !== null && !!t.slices.get(hoveredNode)?.includes(key))
    const bitKeys: (Field | undefined)[] = Array(32).fill(undefined)
    for (const g of groups) for (const f of g.fields) {
        const [hi, lo] = FIELD_BITS[f]
        for (let b = lo; b <= hi; b++) bitKeys[b] = g.key
    }
    const word = trace.at(-1)?.word ?? null
    const registers = new Map<number, Field[]>()
    const result: FieldLink = {
        shown,
        bitKeys,
        registers,
        labelled: ks => ks.some(k => fieldPins.includes(k)),
        lit: key => {
            if (groups.some(g => g.key === key)) return true
            if (hovered === null && hoveredPort === null && hoveredNode === null) return false
            if (shown && on(shown, key)) return true
            const own = groupsFor([key])
            return own.length > 0 && on(traceFields(circuit, sim, version, own), key)
        },
    }
    if (word !== null) for (const key of REGISTER_FIELDS) {
        if (!fieldsOf(key) || !result.lit(key)) continue
        const [hi, lo] = FIELD_BITS[key]
        const r = bits(word, hi, lo)
        registers.set(r, [...registers.get(r) ?? [], key])
    }
    return result
}

/** The fields that name a register, in KEY_ORDER. */
const REGISTER_FIELDS: readonly Field[] = ['rs', 'rt', 'rd']
