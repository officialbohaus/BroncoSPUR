import {
    Blocks, ChevronDown, Cpu, Download, File, MemoryStick, Microchip, Redo2, RotateCcw, Route, Rows4,
    SkipBack, SkipForward, Undo2, Upload, type LucideIcon,
} from 'lucide-react'

// Icons come from Lucide (ISC license, see THIRD_PARTY_NOTICES.md); a new icon is one
// import and one line here. Back and Step are ⏮ ⏭ and Undo and Redo are curved arrows,
// so the clock and the circuit never look alike (Decisions/Live Edit.md, "Modes").
const lucide = {
    back: SkipBack,
    chevron: ChevronDown,
    cpu: Cpu,
    download: Download,
    file: File,
    library: Blocks,
    memory: MemoryStick,
    redo: Redo2,
    register: Microchip,
    regfile: Rows4,
    reset: RotateCcw,
    step: SkipForward,
    undo: Undo2,
    upload: Upload,
    wire: Route,
} satisfies Record<string, LucideIcon>

// Drawn by hand, in Lucide's style: Lucide has no ALU, so this is the textbook (P&H)
// outline, facing the way the ALU node does (a and b in on the left, the result out right).
const custom = {
    alu: <path d="M5 3l14 6v6L5 21v-7l3-2-3-2Z" />,
}

/** The icons available: `alu`, `back`, `chevron`, `cpu`, `download`, `file`, `library`, `memory`, `redo`, `register`, `regfile`, `reset`, `step`, `undo`, `upload`, `wire`. */
export type IconName = keyof typeof lucide | keyof typeof custom

// Our icons are drawn a little lighter than Lucide's default 2px.
const STROKE = 1.7

/**
 * A line icon in the current text color. Decorative (`aria-hidden`), so give the
 * button or label around it its own text.
 * @param size CSS width and height, `1rem` by default so it scales with the text
 */
export function Icon({ name, size = '1rem' }: { name: IconName; size?: string }) {
    if (name in lucide) {
        const Lucide = lucide[name as keyof typeof lucide]
        return <Lucide size={size} strokeWidth={STROKE} aria-hidden="true" />
    }
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {custom[name as keyof typeof custom]}
        </svg>
    )
}
