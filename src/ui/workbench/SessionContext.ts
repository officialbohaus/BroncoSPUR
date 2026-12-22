import { createContext, useContext, useSyncExternalStore } from 'react'
import type { Field } from '#src/sim/tools/disassembler.ts'
import type { Format } from '../shared/format.ts'
import type { CycleView, Session } from '#src/session/session.ts'

// The UI's shared state, split by how often each part changes, so a reader re-renders
// only when something it reads changes: a hover no longer redraws every node.
// SessionProvider (SessionProvider.tsx) provides them all; Workbench (App.tsx) wraps the
// whole screen in it.
//
//   useSession()       the Session: actions and the circuit       never changes
//   useCycle()         the current cycle's view                   Step, Back, Reset, load, set
//   useCanvasHover()   the wire, port and node under the mouse    hover, pinning a value
//   useTracedFields()  which field traces are showing             token hover, pins
//   useHoverActions()  the setters for those two                  never changes
//   useFormats()       each driving port's display format         a format click

/** The wire, port and node under the mouse, and the pinned value. */
export type CanvasHover = {
    /** The wire under the mouse (an edge id): it shows its value. */
    hovered: string | null
    /** The port chip under the mouse ("id.port"): its wires are highlighted. */
    hoveredPort: string | null
    /** The node under the mouse: a traced Slice lights its token. */
    hoveredNode: string | null
    /** The wire whose value label is pinned (an edge id, i.e. its `to` port). */
    pinned: string | null
}

/**
 * Linking the instruction to the datapath (fieldLink.ts): the token under the mouse
 * and the pinned ones, each named by its first field (`rs`; `opcode` for the
 * mnemonic). Pins name fields, not tokens, so they stay across Step.
 */
export type TracedFields = {
    fieldHover: Field | null
    fieldPins: readonly Field[]
}

/** The setters for CanvasHover and TracedFields. The same object for the Session's life. */
export type HoverActions = {
    setHovered(id: string | null): void
    setHoveredPort(port: string | null): void
    setHoveredNode(id: string | null): void
    setPinned(id: string | null): void
    setFieldHover(field: Field | null): void
    /** Pins a field, or unpins it if it's pinned. */
    togglePin(field: Field): void
    clearPins(): void
}

/** Display formats, chosen per driving port and shared by every wire fanning out from it and by the Inspector. */
export type Formats = {
    formatOf(port: string, width: number): Format
    /** Moves a driving port on to its next format (hex → bin → dec). */
    cycleFormat(port: string, width: number): void
}

export const SessionContext = createContext<Session | null>(null)
export const CanvasHoverContext = createContext<CanvasHover | null>(null)
export const TracedFieldsContext = createContext<TracedFields | null>(null)
export const HoverActionsContext = createContext<HoverActions | null>(null)
export const FormatsContext = createContext<Formats | null>(null)

// Every hook throws outside SessionProvider rather than handing back a null to check.
function need<T>(value: T | null, hook: string): T {
    if (value === null) throw new Error(`${hook} outside <SessionProvider>`)
    return value
}

/** The Session: its actions (step, back, reset, load, set, dismissError) and its circuit. Never re-renders the caller. */
export const useSession = (): Session => need(useContext(SessionContext), 'useSession()')

/** The current cycle's view (cycle, version, changed, records, canStep, canBack, error). Re-renders the caller on every Session change. */
export function useCycle(): CycleView {
    const session = useSession()
    return useSyncExternalStore(session.subscribe, () => session.view)
}

/** The wire, port and node under the mouse, and the pinned value. Re-renders the caller on every hover. */
export const useCanvasHover = (): CanvasHover => need(useContext(CanvasHoverContext), 'useCanvasHover()')

/** Which field traces are showing. Re-renders the caller on token hover and on pinning. */
export const useTracedFields = (): TracedFields => need(useContext(TracedFieldsContext), 'useTracedFields()')

/** The hover and pin setters. Never re-renders the caller. */
export const useHoverActions = (): HoverActions => need(useContext(HoverActionsContext), 'useHoverActions()')

/** Display formats. Re-renders the caller when a format changes. */
export const useFormats = (): Formats => need(useContext(FormatsContext), 'useFormats()')
