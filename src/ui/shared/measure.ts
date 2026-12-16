import type { StackedValue, ValueSize } from './format.ts'

// Font size per kind of value, in canvas px. Kept in sync with `.value-*` in canvas/canvas.css,
// which sets the same sizes; `measure` uses them to size nodes before they render.
const FONT: Record<ValueSize, number> = { normal: 10, hex: 8.5, bin: 7.5 }
const ADVANCE = 0.61       // monospace character width, in em
const LINE = 1.1           // line height, in em

/** The rendered size of a stacked value, in canvas px. */
export function measure({ lines, size }: StackedValue): { width: number; height: number } {
    const longest = Math.max(...lines.map(l => l.length))
    return { width: longest * FONT[size] * ADVANCE, height: lines.length * FONT[size] * LINE }
}
