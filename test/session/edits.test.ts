import { describe, expect, test } from 'vitest'
import { mips } from '#src/templates/mips.ts'
import { stub } from '#src/templates/stub.ts'
import { demo, sumLoop } from '#src/templates/programs.ts'
import { documentOf, fileOf, nameOf, type CircuitDocument } from '#src/session/document.ts'
import { bend, loadProgram, move, rename, setLayout, type Edit } from '#src/session/edits.ts'
import { Session } from '#src/session/session.ts'
import { currentCycle } from './currentCycle.ts'

const document: CircuitDocument = documentOf(mips, demo)

/** `value` and everything in it frozen, so changing any of it throws. */
function frozen<T>(value: T): T {
    if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
        Object.freeze(value)
        Object.values(value).forEach(frozen)
    }
    return value
}

describe('a document', () => {
    test('goes back to the file it came from', () => {
        expect(fileOf(document)).toEqual(mips)
    })
})

describe('every edit', () => {
    const edits: [string, Edit][] = [
        ['move', move({ pc: { x: 1, y: 2 } })],
        ['bend', bend('alu.a', [{ x: 1, y: 2 }])],
        ['setLayout', setLayout({ nodes: {} })],
        ['loadProgram', loadProgram(sumLoop)],
        ['rename', rename('pc', 'counter')],
    ]
    test.each(edits)('%s leaves the document it was given as it was', (_, edit) => {
        const before = frozen(structuredClone(document))
        const after = edit(before)
        expect(after).not.toBe(before)
        expect(before).toEqual(document)
        // done again, there's nothing left to change
        expect(edit(after)).toBe(after)
    })

    test.each(edits.slice(0, 3))('%s keeps the circuit and program the same objects', (_, edit) => {
        const after = edit(document)
        expect(after.circuit).toBe(document.circuit)
        expect(after.program).toBe(document.program)
    })
})

describe('move', () => {
    test('rounds the position, and keeps the rotation, the bend points and the other components', () => {
        const start = documentOf({ ...stub, layout: { nodes: { ...stub.layout.nodes, pc: { id: 'pc', x: 0, y: 0, rotation: 90 } }, wires: { 'pc.d': [{ x: 5, y: 5 }] } } })
        const { layout } = move({ pc: { x: 32.6, y: 15.2 } })(start)
        expect(layout.nodes).toEqual({ ...stub.layout.nodes, pc: { id: 'pc', x: 33, y: 15, rotation: 90 } })
        expect(layout.wires).toBe(start.layout.wires)
    })

    test('places a component that had no position, and ignores one that is not in the circuit', () => {
        const start = documentOf({ ...stub, layout: { nodes: {} } })
        expect(move({ pc: { x: 1, y: 2 }, ghost: { x: 0, y: 0 } })(start).layout).toEqual({ nodes: { pc: { id: 'pc', x: 1, y: 2 } } })
        expect(move({ ghost: { x: 0, y: 0 } })(start)).toBe(start)
    })
})

describe('bend', () => {
    const start = documentOf({ ...stub, layout: { nodes: stub.layout.nodes } })

    test('replaces a wire’s points, rounded, and leaves no wires when the last are taken away', () => {
        const bent = bend('pc.d', [{ x: 4.6, y: 8.2 }, { x: 16, y: 16 }])(start)
        expect(bent.layout.wires).toEqual({ 'pc.d': [{ x: 5, y: 8 }, { x: 16, y: 16 }] })
        expect(bend('pc.d', [])(bent).layout).toEqual({ nodes: stub.layout.nodes })
    })

    test('ignores a wire that is not in the circuit, and taking points from a straight one', () => {
        expect(bend('ghost.in', [{ x: 0, y: 0 }])(start)).toBe(start)
        expect(bend('pc.d', [])(start)).toBe(start)
    })
})

describe('rename', () => {
    const named = (edit: Edit, from = document) => edit(from).circuit.components.find(c => c.id === 'pc')

    test('sets the name, trimmed, and changes nothing else', () => {
        const after = rename('pc', ' counter ')(document)
        expect(nameOf(after.circuit, 'pc')).toBe('counter')
        expect(after.circuit.components.filter(c => c.id !== 'pc')).toEqual(mips.components.filter(c => c.id !== 'pc'))
        expect(after.circuit.wires).toBe(document.circuit.wires)
        expect(after.layout).toBe(document.layout)
    })

    test('a blank name takes the name away, so the id shows again', () => {
        const after = rename('pc', '  ')(rename('pc', 'counter')(document))
        expect(named(d => d, after)).toEqual(mips.components.find(c => c.id === 'pc'))
        expect(nameOf(after.circuit, 'pc')).toBe('pc')
    })

    test('ignores a component that is not in the circuit, and a blank name for one with none', () => {
        expect(rename('ghost', 'x')(document)).toBe(document)
        expect(rename('pc', '')(document)).toBe(document)
    })
})

// Story #140. Its other scenarios are in test/ui/files/autosave.test.ts.
describe('One circuit document', () => {
    test('Renaming a component', () => {
        const s = new Session(documentOf(stub))
        for (let i = 0; i < 5; i++) s.step()
        const { view } = s
        expect(currentCycle(s.view).get('pc.q')).toBe(20)
        s.edit(rename('pc', 'counter'))
        expect(nameOf(s.document.circuit, 'pc')).toBe('counter')
        expect(s.document.circuit.wires).toBe(stub.wires)
        expect(s.view).toBe(view)
        expect(currentCycle(s.view).get('pc.q')).toBe(20)
        // the run goes on under the new name
        s.step()
        expect(currentCycle(s.view).number).toBe(6)
        s.back()
        expect(nameOf(s.document.circuit, 'pc')).toBe('counter')
    })

    test('A layout edit keeps the run', () => {
        const s = new Session(document)
        for (let i = 0; i < 5; i++) s.step()
        const view = s.view
        s.edit(move({ alu: { x: 320, y: 160 } }))
        expect(s.document.layout.nodes.alu).toMatchObject({ x: 320, y: 160 })
        // the very same view, so nothing that reads the cycle is redrawn
        expect(s.view).toBe(view)
        expect(currentCycle(s.view).number).toBe(5)
        s.back()
        expect(currentCycle(s.view).number).toBe(4)
        expect(s.document.layout.nodes.alu).toMatchObject({ x: 320, y: 160 })
    })
})

describe('Session.edit', () => {
    test('tells subscribers once, and not at all when nothing changed', () => {
        const s = new Session(document)
        let heard = 0
        s.subscribe(() => heard++)
        s.edit(move({ alu: { x: 320, y: 160 } }))
        s.edit(move({ alu: { x: 320, y: 160 } }))
        expect(heard).toBe(1)
    })

    test('a program the circuit cannot hold is refused, and the document and run stay as they were', () => {
        const s = new Session(documentOf(stub))
        s.step()
        const { document, view } = s
        expect(() => s.edit(loadProgram(demo))).toThrow(/no component that accepts a program/)
        expect(s.document).toBe(document)
        expect(s.view).toBe(view)
    })

    test('changing the components is refused until the simulator can be rebuilt (#7)', () => {
        const s = new Session(document)
        expect(() => s.edit(d => ({ ...d, circuit: { ...d.circuit, wires: [] } }))).toThrow(/can’t be changed yet/)
        const components = document.circuit.components.map(c => c.id === 'pc' ? { ...c, name: 'counter', params: { width: 8 } } : c)
        expect(() => s.edit(d => ({ ...d, circuit: { ...d.circuit, components } }))).toThrow(/can’t be changed yet/)
        expect(s.document).toBe(document)
    })
})
