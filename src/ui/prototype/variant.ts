// PROTOTYPE: component shapes (Q2–Q4 of the component rework). The variant switch's
// state (a URL search param), each type's role and silhouette, and short port values.
// Throw away with the variants once one is chosen.
import { useSyncExternalStore } from 'react'
import { formatStacked, type Format, type StackedValue } from '../format.ts'

const EVENT = 'prototype-variant'
const subscribe = (f: () => void) => {
    window.addEventListener('popstate', f)
    window.addEventListener(EVENT, f)
    return () => { window.removeEventListener('popstate', f); window.removeEventListener(EVENT, f) }
}

/** The current variant for `param`, or `fallback`. */
export function useVariant(param: string, fallback: string): string {
    return useSyncExternalStore(subscribe, () => new URLSearchParams(location.search).get(param) ?? fallback)
}

export function setVariant(param: string, key: string) {
    const url = new URL(location.href)
    url.searchParams.set(param, key)
    history.replaceState(null, '', url)
    window.dispatchEvent(new Event(EVENT))
}

export const SHAPE_VARIANTS = [
    { key: '0', name: 'Current cards' },
    { key: 'A', name: 'Outline: silhouettes drawn in their role colour' },
    { key: 'B', name: 'Solid: silhouettes filled with a role tint' },
    { key: 'C', name: 'Duotone: a role tint with a role-coloured edge' },
]

export const useShapeVariant = () => useVariant('shapes', '0')

/** What a component is for: kept state, combinational logic, or control. */
export type Role = 'state' | 'logic' | 'control'
/** Its outline, after the P&H figures. */
export type Silhouette = 'rect' | 'tall' | 'chevron' | 'stadium' | 'oval' | 'gate' | 'chip' | 'slice'

export type Shape = { role: Role; silhouette: Silhouette; /** Minimum node size, instead of the tier's. */ min?: { w: number; h: number } }

const gate: Shape = { role: 'logic', silhouette: 'gate', min: { w: 56, h: 48 } }

export const SHAPES: Record<string, Shape> = {
    Register: { role: 'state', silhouette: 'tall', min: { w: 32, h: 96 } },
    InstrMem: { role: 'state', silhouette: 'rect' },
    DataMem: { role: 'state', silhouette: 'rect' },
    RegFile: { role: 'state', silhouette: 'rect' },
    // A capsule, not an oval: its decode table runs nearly the full width.
    Control: { role: 'control', silhouette: 'stadium' },
    AluControl: { role: 'control', silhouette: 'oval', min: { w: 88, h: 48 } },
    Alu: { role: 'logic', silhouette: 'chevron' },
    Adder: { role: 'logic', silhouette: 'chevron', min: { w: 64, h: 64 } },
    Mux2: { role: 'logic', silhouette: 'stadium', min: { w: 40, h: 112 } },
    SignExtend: { role: 'logic', silhouette: 'oval', min: { w: 88, h: 48 } },
    ShiftLeft2: { role: 'logic', silhouette: 'oval', min: { w: 88, h: 48 } },
    Constant: { role: 'logic', silhouette: 'chip' },
    Slice: { role: 'logic', silhouette: 'slice' },
    And: gate, Or: gate, Xor: gate, Nand: gate, Nor: gate, Xnor: gate, Not: gate,
}

/**
 * Q4's short values: hex without leading zeros (`0x4`, not `0x0000_0004`), stacked on
 * two lines only past four digits (`0x8C0B` / `0000`). Other formats as before.
 */
export function shortStacked(value: number, width: number, format: Format): StackedValue {
    if (format !== 'hex' || width === 1) return formatStacked(value, width, format)
    const digits = (value >>> 0).toString(16).toUpperCase()
    if (digits.length <= 4) return { lines: [`0x${digits}`], size: 'normal' }
    return { lines: [`0x${digits.slice(0, -4)}`, digits.slice(-4)], size: 'hex' }
}
