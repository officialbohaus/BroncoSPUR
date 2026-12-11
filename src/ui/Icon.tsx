import type { ReactNode } from 'react'

// Line icons in the mockup's style (24×24, 1.7px stroke, currentColor).
// Back and Step are ⏮ ⏭ and Undo and Redo are curved arrows, so the clock and the
// circuit never look alike (Decisions/Live Edit.md, "Modes").
const paths = {
    alu: <><path d="M4 3h5l2.5 4L14 3h6l-4 18h-5L9 16l-2 5H3l4-9Z" /><path d="M8 8h8" /></>,
    back: <><path d="m17 5-9 7 9 7Z" /><path d="M5 5v14" /></>,
    chevron: <path d="m8 10 4 4 4-4" />,
    cpu: <><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4" /><rect x="10" y="10" width="4" height="4" /></>,
    download: <><path d="M12 4v11" /><path d="m7 10 5 5 5-5" /><path d="M5 20h14" /></>,
    file: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5" /></>,
    library: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M17.5 14v7M14 17.5h7" /></>,
    memory: <><path d="M5 4h14v16H5z" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
    register: <><rect x="4" y="7" width="16" height="10" rx="1" /><path d="M8 7V4m4 3V4m4 3V4M8 17v3m4-3v3m4-3v3" /></>,
    regfile: <><rect x="4" y="3" width="16" height="18" rx="1" /><path d="M4 8h16M4 13h16M4 18h16" /></>,
    redo: <><path d="m15 14 4-4-4-4" /><path d="M19 10h-8a5 5 0 0 0-5 5v1" /></>,
    reset: <><path d="M4 8V3m0 5h5" /><path d="M5.5 16a8 8 0 1 0 .5-9" /></>,
    step: <><path d="m7 5 9 7-9 7Z" /><path d="M19 5v14" /></>,
    undo: <><path d="m9 14-4-4 4-4" /><path d="M5 10h8a5 5 0 0 1 5 5v1" /></>,
    upload: <><path d="M12 15V4" /><path d="m7 9 5-5 5 5" /><path d="M5 20h14" /></>,
    wire: <><circle cx="5" cy="18" r="2" /><circle cx="19" cy="6" r="2" /><path d="M7 18h5V6h5" /></>,
} satisfies Record<string, ReactNode>

/** The icons available: `alu`, `back`, `chevron`, `cpu`, `download`, `file`, `library`, `memory`, `redo`, `register`, `regfile`, `reset`, `step`, `undo`, `upload`, `wire`. */
export type IconName = keyof typeof paths

/**
 * A line icon in the current text color. Decorative (`aria-hidden`), so give the
 * button or label around it its own text.
 * @param size CSS width and height, `1rem` by default so it scales with the text
 */
export function Icon({ name, size = '1rem' }: { name: IconName; size?: string }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {paths[name]}
        </svg>
    )
}
