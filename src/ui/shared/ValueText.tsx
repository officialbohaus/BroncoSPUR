import type { StackedValue } from './format.ts'

/** A value drawn as right-aligned lines, most significant first (sizes in canvas/canvas.css, `.value-*`). */
export function ValueText({ value }: { value: StackedValue }) {
    return (
        <span className={`value-text value-${value.size}`}>
            {value.lines.map((line, i) => <span key={i}>{line}</span>)}
        </span>
    )
}
