// The toolbar of starlight-codeblocks features: a menu per group (features.mjs), each feature
// with a link to its documentation. Clicking one calls onFeature with it.
import { GROUPS } from './features.mjs'

export const el = (tag, props = {}, ...children) => {
    const e = Object.assign(document.createElement(tag), props)
    e.append(...children)
    return e
}

/** Fills container with the feature menus. */
export function buildToolbar(container, onFeature) {
    container.append(...GROUPS.map((g) => el('details', {},
        el('summary', { textContent: g.name }),
        el('div', { className: 'menu' }, ...g.features.map((f) => {
            const b = el('button', { type: 'button', title: f.about }, f.name, el('small', { textContent: f.about }))
            b.addEventListener('click', () => { b.closest('details').open = false; onFeature(f) })
            return el('div', { className: 'feature' }, b,
                el('a', { href: f.docs, target: '_blank', rel: 'noopener', title: `${f.name} documentation`, textContent: '?' }))
        })),
    )))
    // One menu open at a time, closed by a click elsewhere.
    const menus = [...container.querySelectorAll('details')]
    for (const d of menus) d.addEventListener('toggle', () => {
        if (d.open) for (const o of menus) if (o !== d) o.open = false
    })
    document.addEventListener('click', (e) => {
        for (const d of menus) if (d.open && !d.contains(e.target)) d.open = false
    })
}
