// Which field traces the canvas shows, and which tokens of the current instruction are
// lit (Decisions/UI, "Instruction tracing"). A token is named by its first field
// (`rs`, or `opcode` for the mnemonic, whose trace also includes `funct` on R-type),
// and each has its own hue, `--trace-<key>`. The pinned traces and the hovered one are
// computed together, so where two meet (rs and rt at the ALU) they go on as a
// combination, drawn in alternating stripes of their hues. A trace combined with
// something untraced goes on with an `other` stripe, which has no hue: there the wire
// shows as it would untraced.
import type { CSSProperties } from 'react'
import { bits } from '#src/sim/bits.ts'
import type { Field, Token } from '#src/sim/tools/disassembler.ts'
import { FIELD_BITS, traceFields, type TraceKey, type Traces } from './fieldTrace.ts'
import { useCanvasHover, useCycle, useSession, useTracedFields } from '../session/SessionContext.ts'

/** The key a token's trace goes by: its first field (`rs`; `opcode` for the mnemonic), or undefined for punctuation. */
export const tokenKey = (t: Token): Field | undefined => t.fields?.[0]

/**
 * What a stripe can be drawn for: a trace key, or `selected`, a wire into or out of the
 * selected node, which joins the combination in the selection's lime.
 */
type StripeKey = TraceKey | 'selected'

/** A key's hue, as a CSS color. `other` (the untraced part of a value) has none. */
export const hue = (key: StripeKey) =>
    key === 'other' ? 'transparent' : key === 'selected' ? 'var(--lime)' : `var(--trace-${key})`

/** A traced wire's keys with the selection added, before `other` so the order stays fixed. */
export const withSelected = (keys: readonly TraceKey[]): StripeKey[] =>
    keys.includes('other') ? [...keys.filter(k => k !== 'other'), 'selected', 'other'] : [...keys, 'selected']

/** Stripe length along a combined wire, px. */
const STRIPE = 8

/**
 * Inline CSS variables for something drawn in one or more keys' hues: `--tc` is the
 * first hue; with several, `--tc-stripes` is a striped gradient (for borders) and
 * `--tc-ring` a ring split between them (for end markers).
 */
export function hueVars(keys: readonly TraceKey[]): CSSProperties {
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

/**
 * How to stroke a wire in these keys' hues, so they alternate along it. `base` is the
 * hue drawn solid underneath (the first key's), or undefined when `other` is among
 * them: its slots are left showing the wire as it would be untraced. Each overlay
 * covers its own key's slot in the cycle.
 */
export function stripes(keys: readonly StripeKey[]) {
    const n = keys.length
    const slots = keys.map((key, i) => ({
        key,
        color: hue(key),
        dash: n > 1 ? `${STRIPE} ${STRIPE * (n - 1)}` : undefined,
        offset: -i * STRIPE,
    }))
    const plain = keys.includes('other')
    return {
        base: plain ? undefined : hue(keys[0]),
        overlays: slots.filter((s, i) => s.key !== 'other' && (plain || i > 0)),
    }
}

/** What `useFieldLink()` gives: the traces to draw, and which tokens, bits and registers to light. */
type FieldLink = {
    /** The traces to draw (pinned and hovered together), or null if none. */
    shown: Traces | null
    /** Whether any of these keys is pinned: a pinned trace shows values along the way. */
    labelled(keys: readonly TraceKey[]): boolean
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

// The groups to trace: the pinned keys and the hovered one, each with its token's fields.
// Shared by useFieldTraces and useFieldLink so both trace exactly the same thing.
function useTraced() {
    const { circuit } = useSession()
    const { sim, version, records } = useCycle()
    const { fieldHover, fieldPins } = useTracedFields()
    const tokens = records.at(-1)?.tokens ?? []
    const fieldsOf = (key: Field) => tokens.find(t => tokenKey(t) === key)?.fields
    const groupsFor = (keys: readonly Field[]) => keys.flatMap(key => {
        const fields = fieldsOf(key)
        return fields ? [{ key, fields }] : []
    })
    const keys = fieldHover && !fieldPins.includes(fieldHover) ? [...fieldPins, fieldHover] : fieldPins
    const groups = groupsFor(keys)
    const shown = groups.length ? traceFields(circuit, sim, version, groups) : null
    return { circuit, sim, version, records, fieldPins, fieldsOf, groupsFor, groups, shown }
}

/**
 * Only the traces to draw (pinned and hovered together), or null if none: for the
 * nodes and the canvas, which don't light tokens. Unlike useFieldLink it doesn't
 * re-render its caller when the mouse moves over a wire, port or node.
 */
export function useFieldTraces(): Traces | null {
    return useTraced().shown
}

/**
 * The field traces for the current hover and pins, for the wires, the program strip
 * and the Registers panel. The pinned keys and the hovered one are traced together
 * (traceFields), so they combine where they meet. Cheap to call from every wire: the
 * traces are cached per sim version. Re-renders its caller on every hover, since
 * `lit` follows the wire, port and node under the mouse; use useFieldTraces where
 * only the traces are needed.
 */
export function useFieldLink(): FieldLink {
    const { circuit, sim, version, records, fieldPins, fieldsOf, groupsFor, groups, shown } = useTraced()
    const { hovered, hoveredPort, hoveredNode } = useCanvasHover()
    const on = (t: Traces, key: Field) =>
        (hovered !== null && !!t.wires.get(hovered)?.includes(key))
        || (hoveredPort !== null && !!t.ports.get(hoveredPort)?.includes(key))
        || (hoveredNode !== null && !!t.slices.get(hoveredNode)?.includes(key))
    const bitKeys: (Field | undefined)[] = Array(32).fill(undefined)
    for (const g of groups) for (const f of g.fields) {
        const [hi, lo] = FIELD_BITS[f]
        for (let b = lo; b <= hi; b++) bitKeys[b] = g.key
    }
    const word = records.at(-1)?.word ?? null
    const registers = new Map<number, Field[]>()
    const result: FieldLink = {
        shown,
        bitKeys,
        registers,
        labelled: ks => ks.some(k => k !== 'other' && fieldPins.includes(k)),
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
