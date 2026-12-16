// Its own module because CardStack and ProgramStrip's ClockStrip both use it, and a
// component file may export only components (react-refresh).
/** A cycle number as the strip shows it, three digits: `007`. */
export const cycleText = (cycle: number) => String(cycle).padStart(3, '0')
