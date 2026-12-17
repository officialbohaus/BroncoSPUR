// The few posix path helpers the link code needs, written out so they run in the browser as
// well as in Node (node:path doesn't load in the browser).

export const dirname = (p) => p.includes('/') ? p.slice(0, p.lastIndexOf('/')) || '/' : '.'
export const basename = (p) => p.slice(p.lastIndexOf('/') + 1)

/** Resolves . and .. parts; keeps leading ..s that climb above the start. */
export function normalize(p) {
    const out = []
    for (const part of p.split('/')) {
        if (!part || part === '.') continue
        if (part === '..' && out.length && out[out.length - 1] !== '..') out.pop()
        else out.push(part)
    }
    return out.join('/') || '.'
}

export const join = (...parts) => normalize(parts.filter((p) => p && p !== '.').join('/'))

/** The path from folder `from` to `to`, both relative to the same root. */
export function relative(from, to) {
    const a = normalize(from).split('/').filter((p) => p !== '.')
    const b = normalize(to).split('/').filter((p) => p !== '.')
    let i = 0
    while (i < a.length && i < b.length && a[i] === b[i]) i++
    return [...Array(a.length - i).fill('..'), ...b.slice(i)].join('/')
}
