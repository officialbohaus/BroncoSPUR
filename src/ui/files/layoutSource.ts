import type { ReadonlyCircuit } from '#src/sim/cycle.ts'
import type { ComponentPos, Layout } from '#src/sim/types.ts'
import type { Bends } from '#src/session/layout.ts'

/**
 * The `layout` block of a template as TypeScript source, for pasting into a template
 * file after arranging nodes on the canvas. Components keep the circuit's order,
 * positions are rounded to whole pixels, and a `rotation` already in the circuit's
 * layout is carried over. Columns are aligned like the hand-written templates.
 *
 * Wires with bend points get a `wires` block after `nodes`, in the circuit's wire order,
 * with points rounded to whole pixels; with none, there's no `wires` block.
 *
 * @param positions current top-left positions keyed by component id; components
 * missing from it keep their position from `circuit.layout`
 * @param bends current bend points keyed by the wire's `to` port; by default the
 * circuit layout's own
 */
export function layoutSource(
    circuit: ReadonlyCircuit & { readonly layout: Layout },
    positions: Record<string, { x: number; y: number }>,
    bends: Bends = circuit.layout.wires ?? {},
): string {
    const rows = circuit.components.map(({ id }) => {
        const old: ComponentPos | undefined = circuit.layout.nodes[id]
        const p = positions[id] ?? old
        if (!p) throw new Error(`No position for component "${id}"`)
        return { id, x: String(Math.round(p.x)), y: String(Math.round(p.y)), rotation: old?.rotation }
    })

    const w = (f: (r: typeof rows[number]) => string) => Math.max(...rows.map(r => f(r).length))
    const keyW = w(r => `${r.id}:`), idW = w(r => `'${r.id}',`), xW = w(r => `${r.x},`), yW = w(r => `${r.y},`)

    const lines = rows.map(r => {
        const head = `${`${r.id}:`.padEnd(keyW)} { id: ${`'${r.id}',`.padEnd(idW)} x: ${`${r.x},`.padEnd(xW)} y: `
        const tail = r.rotation === undefined ? r.y : `${`${r.y},`.padEnd(yW)} rotation: ${r.rotation}`
        return `            ${head}${tail} },`
    })

    const bent = circuit.wires.filter(w => bends[w.to]?.length).map(w => ({
        key: `'${w.to}':`,
        points: bends[w.to].map(p => `{ x: ${Math.round(p.x)}, y: ${Math.round(p.y)} }`).join(', '),
    }))
    const keyWidth = Math.max(0, ...bent.map(b => b.key.length))
    const wires = bent.length
        ? ['        wires: {', ...bent.map(b => `            ${b.key.padEnd(keyWidth)} [${b.points}],`), '        },']
        : []

    return ['    layout: {', '        nodes: {', ...lines, '        },', ...wires, '    },'].join('\n')
}
