// Finding the component files (Decisions/Component Registration): one component per
// file under src/sim/components/<Category>/<Type>.ts. The file name is the type name,
// and the folders under components/ are the category, joined with hyphens
// (Logic/Gates/And.ts is in Logic-Gates).
import { readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/** One component file as found on disk. */
export type ComponentFile = {
    /** The type name: the file name without `.ts`. */
    type: string
    /** The category: its folders under components/, joined with hyphens. */
    category: string
    /** Path from components/, with forward slashes: `Wiring/Slice.ts`. */
    path: string
    /** Absolute path. */
    abs: string
}

/** The category for files that weren't given one. Listed last in the reference. */
export const UNCATEGORIZED = 'Uncategorized'

/** A type or folder name: PascalCase letters and digits. */
export const PASCAL = /^[A-Z][A-Za-z0-9]*$/

/** The generated index, the only file allowed directly in components/. */
const INDEX = 'index.ts'

/** Category name → its folder path (`Logic-Gates` → `Logic/Gates`). */
export const categoryPath = (category: string) => category.split('-').join('/')

/**
 * Every component file under `dir`, sorted by type name, and every way the folder
 * breaks the naming rules. A file that breaks them is still listed if it can be,
 * so one mistake doesn't hide the rest.
 */
export function scanComponents(dir: string): { files: ComponentFile[]; problems: string[] } {
    const files: ComponentFile[] = []
    const problems: string[] = []
    const walk = (folder: string, folders: string[]) => {
        for (const name of readdirSync(folder).sort()) {
            const abs = join(folder, name)
            const path = relative(dir, abs).split(sep).join('/')
            if (statSync(abs).isDirectory()) {
                if (!PASCAL.test(name))
                    problems.push(`components/${path}/: folder names must be PascalCase letters and digits, with no hyphens (a hyphen joins nested categories)`)
                walk(abs, [...folders, name])
                continue
            }
            if (folders.length === 0) {
                if (name !== INDEX && !name.startsWith('.'))
                    problems.push(`components/${path}: every component goes in a category folder (or ${UNCATEGORIZED}/); helpers that aren't components go in src/sim/shared/`)
                continue
            }
            if (!name.endsWith('.ts')) {
                if (!name.startsWith('.')) problems.push(`components/${path}: only component .ts files belong in components/`)
                continue
            }
            const type = name.slice(0, -3)
            if (!PASCAL.test(type)) problems.push(`components/${path}: the file name is the type name, so it must be PascalCase (e.g. ShiftLeft2.ts)`)
            files.push({ type, category: folders.join('-'), path, abs })
        }
    }
    walk(dir, [])
    const byType = new Map<string, ComponentFile[]>()
    for (const f of files) byType.set(f.type, [...byType.get(f.type) ?? [], f])
    for (const [type, same] of byType)
        if (same.length > 1) problems.push(`Type "${type}" is defined more than once: ${same.map(f => `components/${f.path}`).join(', ')}. Type names must be unique across all categories.`)
    files.sort((a, b) => a.type.localeCompare(b.type))
    return { files, problems }
}

/** Every category that has a folder, including empty ones, sorted. */
export function existingCategories(dir: string): string[] {
    const out: string[] = []
    const walk = (folder: string, folders: string[]) => {
        for (const name of readdirSync(folder).sort()) {
            const abs = join(folder, name)
            if (!statSync(abs).isDirectory()) continue
            out.push([...folders, name].join('-'))
            walk(abs, [...folders, name])
        }
    }
    walk(dir, [])
    return out
}

/**
 * Categories in reference order: alphabetical, so a parent comes right before its
 * children (`Logic`, `Logic-Gates`), with Uncategorized last.
 */
export function sortCategories(categories: Iterable<string>): string[] {
    const key = (c: string) => c.split('-')
    return [...new Set(categories)].sort((a, b) => {
        if (a === UNCATEGORIZED || b === UNCATEGORIZED) return a === b ? 0 : a === UNCATEGORIZED ? 1 : -1
        const ka = key(a), kb = key(b)
        for (let i = 0; i < Math.min(ka.length, kb.length); i++) {
            const c = ka[i].localeCompare(kb[i])
            if (c) return c
        }
        return ka.length - kb.length
    })
}
