// Port placement on the canvas grid. Nodes snap to a 16px grid, and if every port also
// sits on a grid line relative to its node, two ports either line up exactly (a straight
// wire) or are at least one grid step apart (a deliberate bend), never a few pixels off,
// which the router draws as a tiny jog.
//
// Ports on a side are spaced by a pitch of whole grid units and centred on the side's
// centre line. A node's height is a multiple of two grid units, so that centre line is
// itself on the grid. With an even number of ports the offsets are half-pitches, so the
// pitch is then an even number of grid units.

export const GRID = 16   // matches the canvas background dots and snapGrid

/** The spacing between ports on a side with `n` ports, at least `need` px. */
export function portPitch(n: number, need: number): number {
    const units = Math.max(1, Math.ceil(need / GRID))
    return GRID * (n % 2 === 0 && units % 2 === 1 ? units + 1 : units)
}

/** Offset of port `i` of `n` from the side's centre line. */
export const portOffset = (i: number, n: number, pitch: number) => (i - (n - 1) / 2) * pitch

/** Rounds a length up to a multiple of two grid units, so its centre is on the grid. */
export const snapSpan = (length: number) => Math.ceil(length / (2 * GRID)) * 2 * GRID

/** The grid line nearest the middle of a length (for a width the layout doesn't control). */
export const gridCentre = (length: number) => Math.round(length / 2 / GRID) * GRID
