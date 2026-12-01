// PROTOTYPE (branch control-visuals): which control-visuals variant is showing.
// Read from `?variant=` so a variant is shareable and survives reload. C (schematic) is
// the default, and the only one in production builds; dev builds can switch.
import { useSyncExternalStore } from 'react'

export const VARIANTS = ['0', 'A', 'B', 'C'] as const
export type Variant = typeof VARIANTS[number]

export const VARIANT_NAMES: Record<Variant, string> = {
    '0': 'current',
    A: 'inline',
    B: 'mechanical',
    C: 'schematic',
}

const DEFAULT: Variant = 'C'
const EVENT = 'prototype-variant'

function read(): Variant {
    if (!import.meta.env.DEV) return DEFAULT
    const v = new URLSearchParams(location.search).get('variant')
    return (VARIANTS as readonly string[]).includes(v ?? '') ? v as Variant : DEFAULT
}

export function setVariant(v: Variant) {
    const url = new URL(location.href)
    url.searchParams.set('variant', v)
    history.replaceState(null, '', url)
    window.dispatchEvent(new Event(EVENT))
}

const subscribe = (f: () => void) => {
    window.addEventListener(EVENT, f)
    return () => window.removeEventListener(EVENT, f)
}

export const useVariant = (): Variant => useSyncExternalStore(subscribe, read, () => DEFAULT)
