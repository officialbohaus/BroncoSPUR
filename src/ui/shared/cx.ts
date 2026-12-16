/**
 * A class list from parts, skipping the ones that are off: `cx('chip', active && 'chip-on')`.
 * Each part is one class or a few, written the way they appear in the CSS.
 */
export function cx(...parts: (string | false | null | undefined)[]): string {
    return parts.filter(Boolean).join(' ')
}
