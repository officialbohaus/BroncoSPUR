import { toSigned } from '#src/sim/bits.ts'

// Value display rules from site/src/content/docs/Decisions/UI.md ("Wire values").

/** Shown in place of a value when there is none, because the circuit can't run. */
export const NO_VALUE = '–'

/** How a value is shown on the canvas and in the Inspector. Chosen per driving port (`useFormats().formatOf`). */
export type Format = 'hex' | 'bin' | 'dec'

const CYCLE: Format[] = ['hex', 'bin', 'dec']

/** Binary for narrow fields (rs/rt/rd, shamt), hex for everything wider. */
export const defaultFormat = (width: number): Format => (width <= 5 ? 'bin' : 'hex')

/** hex → binary → decimal → hex */
export const nextFormat = (f: Format): Format => CYCLE[(CYCLE.indexOf(f) + 1) % CYCLE.length]

// Splits `s` into groups of `n` counted from the right: group('1000001', 4) → ['100', '0001']
const group = (s: string, n: number): string[] => {
    const out: string[] = []
    for (let end = s.length; end > 0; end -= n) out.unshift(s.slice(Math.max(0, end - n), end))
    return out
}

/**
 * Formats an unsigned, width-truncated value.
 * - hex: zero-padded, 4-digit groups joined by `_` (`0x0040_0008`)
 * - bin: zero-padded, 4-bit groups joined by spaces (`0 1000`)
 * - dec: signed for 16- and 32-bit values, unsigned otherwise
 * 1-bit values are always a bare `0`/`1`.
 */
export function formatValue(value: number, width: number, format: Format): string {
    if (width === 1) return String(value)
    switch (format) {
        case 'hex':
            return '0x' + group(value.toString(16).toUpperCase().padStart(Math.ceil(width / 4), '0'), 4).join('_')
        case 'bin':
            return group(value.toString(2).padStart(width, '0'), 4).join(' ')
        case 'dec':
            return String(width === 16 || width === 32 ? toSigned(value, width) : value)
    }
}

/** How a stacked value is drawn: `normal` is one full-size line; `hex` and `bin` are smaller, multi-line. */
export type ValueSize = 'normal' | 'hex' | 'bin'
/** A formatted value split onto lines (most significant first), and the size to draw it at. */
export type StackedValue = { lines: string[]; size: ValueSize }

/**
 * Like `formatValue`, but split onto lines so a chip stays roughly the same size
 * across formats. Lines are meant to be right-aligned, most significant first.
 * - hex wider than 16 bits: one line per 16 bits (`0x0000` / `0010`)
 * - binary wider than 8 bits: one line per byte (`0000 0000` ×4 for 32 bits)
 * - everything else (decimal, 1-bit, narrow values): one normal line
 */
export function formatStacked(value: number, width: number, format: Format): StackedValue {
    if (format === 'hex' && width > 16) {
        const digits = group(value.toString(16).toUpperCase().padStart(Math.ceil(width / 4), '0'), 4)
        return { lines: digits.map((g, i) => (i === 0 ? '0x' + g : g)), size: 'hex' }
    }
    if (format === 'bin' && width > 8) {
        const bytes = group(value.toString(2).padStart(width, '0'), 8)
        return { lines: bytes.map(b => group(b, 4).join(' ')), size: 'bin' }
    }
    return { lines: [formatValue(value, width, format)], size: 'normal' }
}

/**
 * The Registers and Data memory sections each have one format toggle
 * (Decisions/UI, "Left panel"). The default shows hex plus signed decimal.
 */
export type PanelFormat = 'hex+dec' | Format

const PANEL_CYCLE: PanelFormat[] = ['hex+dec', 'hex', 'bin', 'dec']

/** hex + dec → hex → binary → decimal → hex + dec */
export const nextPanelFormat = (f: PanelFormat): PanelFormat =>
    PANEL_CYCLE[(PANEL_CYCLE.indexOf(f) + 1) % PANEL_CYCLE.length]

/** The format toggle's button text for each panel format. */
export const panelFormatLabel: Record<PanelFormat, string> = { 'hex+dec': 'hex · dec', hex: 'hex', bin: 'bin', dec: 'dec' }

/** A 32-bit word in a panel format: the main text, plus signed decimal beside it for `hex+dec`. */
export function formatWord(value: number, format: PanelFormat): { main: string; extra?: string } {
    if (format === 'hex+dec') return { main: formatValue(value, 32, 'hex'), extra: formatValue(value, 32, 'dec') }
    return { main: formatValue(value, 32, format) }
}

/**
 * A memory address in short hex (`0x04`, at least two digits), so it reads as different
 * from the full 32-bit words stored there (`0x0000_0008`).
 */
export const formatAddress = (a: number) => `0x${(a >>> 0).toString(16).toUpperCase().padStart(2, '0')}`

/** A register's number in two-digit hex, as it appears in an instruction field: `$t0` → `0x08`. */
export const formatRegNumber = (r: number) => `0x${r.toString(16).toUpperCase().padStart(2, '0')}`
