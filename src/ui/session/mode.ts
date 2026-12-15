import { createContext, useContext } from 'react'

// Simulate and Edit modes (Decisions/Live Edit.md, "Modes"). Simulate is the default and
// locks the circuit, dragging included. Edit adds the library, the wire tool, and Undo and
// Redo; Step and Back stay in both.

/** Which mode the workbench is in. */
export type Mode = 'simulate' | 'edit'

export const ModeContext = createContext<Mode>('simulate')

/** The current mode. Outside a provider, Simulate. */
export function useMode(): Mode {
    return useContext(ModeContext)
}

/**
 * What a key press means. The clock (Back, Step) and the circuit (Undo, Redo) never share
 * a key: ⌘Z is never Back, and ← is never Undo.
 * - `back` / `step`: ← / →, in both modes.
 * - `undo` / `redo`: ⌘Z / ⇧⌘Z (or Ctrl), in Edit mode.
 * - `swallow`: ⌘Z / ⇧⌘Z in Simulate mode. Nothing happens, but the browser mustn't act
 *   on it either.
 * - `null`: not ours.
 */
export type KeyAction = 'back' | 'step' | 'undo' | 'redo' | 'swallow'

/** The parts of a KeyboardEvent that `keyAction` reads. */
export type KeyPress = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>

/** What `press` does in `mode`, or null if it's not one of ours. */
export function keyAction(press: KeyPress, mode: Mode): KeyAction | null {
    const command = press.metaKey || press.ctrlKey
    if (command && !press.altKey && press.key.toLowerCase() === 'z') {
        if (mode === 'simulate') return 'swallow'
        return press.shiftKey ? 'redo' : 'undo'
    }
    if (command || press.altKey || press.shiftKey) return null
    if (press.key === 'ArrowLeft') return 'back'
    if (press.key === 'ArrowRight') return 'step'
    return null
}

/** What the keyboard can move: the clock. Undo and Redo join it with the change log (#25). */
export type Clock = { step(): void; back(): void; canStep: boolean }

/**
 * Acts on `press` in `mode`: Step or Back on the clock, or nothing. Returns true when the
 * key was ours, so the caller can stop the browser acting on it too.
 */
export function pressKey(press: KeyPress, mode: Mode, clock: Clock): boolean {
    const action = keyAction(press, mode)
    if (action === 'step' && clock.canStep) clock.step()
    if (action === 'back') clock.back()
    // 'undo' and 'redo' wait for the change log (#25); 'swallow' is meant to do nothing.
    return action !== null
}

/**
 * True when a key press at `target` belongs to the element, not to the workbench: text
 * fields, selects and editable text keep their own arrows and ⌘Z.
 */
export function ownsKeys(target: EventTarget | null): boolean {
    // Duck-typed, not `instanceof Element`, so it also runs outside a DOM (the tests).
    const closest = (target as Partial<Element> | null)?.closest
    if (typeof closest !== 'function') return false
    return closest.call(target, 'input, textarea, select, [contenteditable=""], [contenteditable="true"]') !== null
}
