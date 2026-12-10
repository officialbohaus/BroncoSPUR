// Edit mode's dot grid (Decisions/Live Edit.md, "Modes"): the dots are how you tell the
// modes apart at a glance, so they must stay visible at any zoom. React Flow scales a
// Background's gap and dot size with the zoom, which at the MIPS template's ~0.3 shrinks
// the dots below a pixel and packs them 5px apart. So both are chosen per zoom instead.

/** Snap grid, in canvas px. Every dot sits on a snap point. */
export const GRID = 16
/** The closest the dots get on screen, in px. */
const MIN_SPACING = 20
/** Dot diameter on screen, in px. */
const DOT = 2

/**
 * The Background `gap` and `size` (both canvas px) for `zoom`: dots `DOT` px wide on
 * screen, on every 1st, 2nd, 4th, … snap point, so they're never closer than `MIN_SPACING`.
 */
export function dotGrid(zoom: number): { gap: number; size: number } {
    let gap = GRID
    while (gap * zoom < MIN_SPACING) gap *= 2
    return { gap, size: DOT / zoom }
}
