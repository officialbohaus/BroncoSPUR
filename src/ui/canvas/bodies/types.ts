// What a drawn node body is: the props ComponentNode hands its `Body`, and the `BodyDef`
// that says how to size and place it. Each drawing is in shapeBodies.tsx,
// memoryBodies.tsx, controlBody.tsx or switchBody.tsx; index.ts maps types to them.
import type { ReactNode } from 'react'

/** What ComponentNode passes a drawing's `Body`, so it can draw the component's state lined up with its ports. */
export type BodyProps = {
    /** The component id, for its ports and state. */
    id: string
    /** What to call it on screen: its name, or its id when it has none. */
    name: string
    /** The component's params, from the circuit file. */
    params: Record<string, any>
    /** False when the circuit can't run: there's no state and no input has a value, so the body shows `NO_VALUE`. */
    hasValues: boolean
    /** The value on an input port (from its driver), or undefined if unconnected. */
    input(port: string): number | undefined
    /** Node height in px. */
    height: number
    /** y of a left- or right-side port, in px from the node's top, for lining drawings up with it. */
    portY(port: string): number
    /** x of a top- or bottom-side port, in px from the node's left. */
    portX(port: string): number
    /** The node's width and the padding the chips take on each side, for drawing between the chips. */
    box: { width: number; padLeft: number; padRight: number }
    /** Whether the body is collapsed (kept with the node's chip collapse state). */
    collapsed: boolean
    /** Collapses or expands the body. */
    onToggle(): void
    /** The component's state, read-only (`cycle.inspect`), e.g. the registers. */
    state: unknown
    /** Whether a change-tracking key ("id.port" or stateKey(id, i)) changed on the last clock edge. */
    isChanged(key: string): boolean
    /** Whether a port ("id.port") is active this cycle: a used input, or an output something uses. */
    isActive(port: string): boolean
    /** The Session's version: a key that changes every step, to replay the "updated" flash. */
    version: number
}

type Size = { w: number; h: number }
/** What a `BodyDef.size` function gets: enough to size the body before it renders. */
export type SizeContext = Pick<BodyProps, 'id' | 'params' | 'collapsed' | 'state' | 'input'>

/**
 * A drawn body for one component type: a `Body` that replaces the node's default title
 * and icon, its size, and optional overrides of how ComponentNode places ports and chips
 * around it. Registered in index.ts.
 */
export type BodyDef = {
    /** Minimum size of the body, between the chips. A function when it depends on params or collapsing. */
    size: Size | ((ctx: SizeContext) => Size)
    /** Display names for port chips (e.g. a mux's a/b as 0/1). */
    labels?: Record<string, string>
    /** No port chips, just bare handles: for nodes whose body already shows what the chips would. */
    bareChips?: boolean
    /** Bare handles on these sides only. */
    bareSides?: ('left' | 'right' | 'top' | 'bottom')[]
    /** Port placement, instead of the registry's. */
    ports?: Partial<Record<'left' | 'right' | 'top' | 'bottom', string[]>>
    /** With bare handles: how far in from the node's box they sit, to land on a drawn shape's edge. */
    handleInset?: number | Partial<Record<'left' | 'right' | 'top' | 'bottom', number>>
    /** With bare handles: the node's padding beside the body, left and right. */
    padX?: number
    /** An exact node height, instead of the usual grid-rounded one. */
    fixedHeight?: number
    /** y of the left and right ports, instead of centred (keep it on the 16px grid). */
    portY?: number
    /** Whether the body starts collapsed (clicking toggles it from there). */
    startCollapsed?: boolean
    /** Extra class on the node, e.g. to swap its outline for a drawn shape. */
    className?: string
    /** Draws the body, between the chips. */
    Body(props: BodyProps): ReactNode
}
