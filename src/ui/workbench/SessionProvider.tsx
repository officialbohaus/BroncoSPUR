import { useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Field } from '#src/sim/tools/disassembler.ts'
import { defaultFormat, nextFormat, type Format } from '../shared/format.ts'
import type { Session } from '#src/session/session.ts'
import {
    CanvasHoverContext, FormatsContext, HoverActionsContext, SessionContext, TracedFieldsContext,
    type HoverActions,
} from './SessionContext.ts'

/**
 * Provides a Session and the UI state shared around it (hover, pins, formats), each in
 * its own context (SessionContext.ts). `children` is passed through untouched, so a
 * hover re-renders only the readers of the context that changed, not the screen.
 */
export function SessionProvider({ session, children }: { session: Session; children: ReactNode }) {
    const [hovered, setHovered] = useState<string | null>(null)
    const [hoveredPort, setHoveredPort] = useState<string | null>(null)
    const [hoveredNode, setHoveredNode] = useState<string | null>(null)
    const [pinned, setPinned] = useState<string | null>(null)
    const [fieldHover, setFieldHover] = useState<Field | null>(null)
    const [fieldPins, setFieldPins] = useState<readonly Field[]>([])
    const [formats, setFormats] = useState<Record<string, Format>>({})

    // Reset and program loads move the Session's epoch on; the pins belonged to the old
    // run, so they go ("state from previous renders": set while rendering, not in an effect).
    const epoch = useSyncExternalStore(session.subscribe, () => session.epoch)
    const [seenEpoch, setSeenEpoch] = useState(epoch)
    if (epoch !== seenEpoch) {
        setSeenEpoch(epoch)
        setPinned(null)
        setFieldPins([])
    }

    const canvasHover = useMemo(() => ({ hovered, hoveredPort, hoveredNode, pinned }), [hovered, hoveredPort, hoveredNode, pinned])
    const tracedFields = useMemo(() => ({ fieldHover, fieldPins }), [fieldHover, fieldPins])
    const actions = useMemo<HoverActions>(() => ({
        setHovered, setHoveredPort, setHoveredNode, setPinned, setFieldHover,
        togglePin: f => setFieldPins(p => p.includes(f) ? p.filter(x => x !== f) : [...p, f]),
        clearPins: () => setFieldPins([]),
    }), [])
    const formatOf = useCallback((port: string, width: number) => formats[port] ?? defaultFormat(width), [formats])
    const cycleFormat = useCallback((port: string, width: number) =>
        setFormats(f => ({ ...f, [port]: nextFormat(f[port] ?? defaultFormat(width)) })), [])
    const formatsValue = useMemo(() => ({ formatOf, cycleFormat }), [formatOf, cycleFormat])

    return (
        <SessionContext value={session}>
            <HoverActionsContext value={actions}>
                <FormatsContext value={formatsValue}>
                    <TracedFieldsContext value={tracedFields}>
                        <CanvasHoverContext value={canvasHover}>
                            {children}
                        </CanvasHoverContext>
                    </TracedFieldsContext>
                </FormatsContext>
            </HoverActionsContext>
        </SessionContext>
    )
}
