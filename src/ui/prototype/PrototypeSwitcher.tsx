// PROTOTYPE (branch control-visuals): the floating variant switcher. Dev builds only.
import { useEffect } from 'react'
import { setVariant, useVariant, VARIANT_NAMES, VARIANTS } from './variant.ts'

export function PrototypeSwitcher() {
    const variant = useVariant()
    const i = VARIANTS.indexOf(variant)
    const go = (d: number) => setVariant(VARIANTS[(i + d + VARIANTS.length) % VARIANTS.length])

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const t = e.target as HTMLElement
            if (t.closest('input, textarea, select, [contenteditable]')) return
            if (e.key === 'ArrowLeft') go(-1)
            if (e.key === 'ArrowRight') go(1)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    })

    if (!import.meta.env.DEV) return null
    return (
        <div className="pv-switcher" role="group" aria-label="Prototype variant">
            <button onClick={() => go(-1)} aria-label="Previous variant">←</button>
            <span><strong>{variant}</strong> ({VARIANT_NAMES[variant]})</span>
            <button onClick={() => go(1)} aria-label="Next variant">→</button>
        </div>
    )
}
