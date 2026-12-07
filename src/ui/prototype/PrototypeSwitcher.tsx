// PROTOTYPE: a floating bar for flipping between UI variants (the prototype skill's
// switcher). The variant is a URL search param, so it's shareable and survives reload.
// Dev builds only. Throw away with the variants once one is chosen.
import { useEffect } from 'react'
import { setVariant } from './variant.ts'

export function PrototypeSwitcher({ param, variants, current }: {
    param: string
    variants: { key: string; name: string }[]
    current: string
}) {
    const i = Math.max(0, variants.findIndex(v => v.key === current))
    const go = (d: number) => setVariant(param, variants[(i + d + variants.length) % variants.length].key)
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
        <div className="proto-switcher" role="group" aria-label="Prototype variants">
            <button onClick={() => go(-1)} title="Previous variant (←)">‹</button>
            <span><strong>{variants[i].key}</strong> {variants[i].name}<em> · {param}</em></span>
            <button onClick={() => go(1)} title="Next variant (→)">›</button>
        </div>
    )
}
