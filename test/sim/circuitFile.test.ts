import { describe, expect, test } from 'vitest'
import { circuitJson, parseCircuit } from '#src/sim/tools/circuitFile.ts'
import { mips } from '#src/templates/mips.ts'
import { stub } from '#src/templates/stub.ts'
import type { CircuitFile } from '#src/sim/types.ts'

const tiny: CircuitFile = {
    version: 1,
    components: [{ id: 'four', type: 'Constant', params: { value: 4 } }, { id: 'pc', type: 'Register' }],
    wires: [{ from: 'four.out', to: 'pc.d' }],
    layout: { nodes: { four: { id: 'four', x: 0, y: 0 }, pc: { id: 'pc', x: 200, y: 0, rotation: 90 } } },
}

/** `tiny` as JSON with `change` applied to the parsed object first. */
const edited = (change: (o: any) => void) => {
    const o = JSON.parse(circuitJson(tiny))
    change(o)
    return JSON.stringify(o)
}

describe('circuitJson and parseCircuit', () => {
    test('round-trip every template unchanged', () => {
        for (const c of [stub, mips]) {
            const { version, components, wires, layout } = c
            expect(parseCircuit(circuitJson(c))).toEqual({ version, components, wires, layout })
        }
    })

    test('the file holds only version, components, wires and layout', () => {
        const extra = { ...tiny, name: 'nope' } as CircuitFile
        expect(Object.keys(JSON.parse(circuitJson(extra)))).toEqual(['version', 'components', 'wires', 'layout'])
    })

    test('rejects text that is not JSON, or not a circuit', () => {
        expect(() => parseCircuit('{nope')).toThrow(/valid JSON/)
        expect(() => parseCircuit('[]')).toThrow(/JSON object/)
        expect(() => parseCircuit('{}')).toThrow(/"version": 1/)
        expect(() => parseCircuit(edited(o => { o.components = 'x' }))).toThrow(/"components" should be a list/)
        expect(() => parseCircuit(edited(o => { delete o.wires }))).toThrow(/"wires" should be a list/)
        expect(() => parseCircuit(edited(o => { o.components[1] = { id: 'pc' } }))).toThrow(/Component 2/)
        expect(() => parseCircuit(edited(o => { o.components[1].params = 3 }))).toThrow(/"pc": "params"/)
        expect(() => parseCircuit(edited(o => { o.wires[0] = { from: 'four.out' } }))).toThrow(/Wire 1/)
    })

    test('says when a file is from a newer version', () => {
        expect(() => parseCircuit(edited(o => { o.version = 2 }))).toThrow(/version 2.*newer/)
    })

    test('rejects a circuit the Simulator cannot build, with its reason', () => {
        expect(() => parseCircuit(edited(o => { o.components[1].type = 'Flux' }))).toThrow(/can’t be simulated.*Flux/)
        expect(() => parseCircuit(edited(o => { o.wires[0].to = 'pc.nope' }))).toThrow(/can’t be simulated/)
    })

    test('lists every error of a circuit that has several, but no warnings', () => {
        // four is unknown, so its wire isn't checked; "spare" has an unconnected input, which is only a warning
        const text = edited(o => {
            o.components[0].type = 'Flux'
            o.components.push({ id: 'rs', type: 'Slice', params: { high: 3 } }, { id: 'spare', type: 'Register' })
        })
        expect(() => parseCircuit(text)).toThrow([
            'This circuit can’t be simulated. 2 problems:',
            '• "four" has an unknown type, "Flux".',
            '• "rs" (Slice) has no setting called "high". It takes width, hi, lo.',
        ].join('\n'))
    })

    test('accepts a circuit with only warnings', () => {
        expect(parseCircuit(edited(o => { o.wires = [] })).wires).toEqual([])
    })

    test('a missing layout is empty, and stray or mislabelled entries are tidied', () => {
        expect(parseCircuit(edited(o => { delete o.layout })).layout).toEqual({ nodes: {} })
        const tidied = parseCircuit(edited(o => {
            o.layout.nodes.ghost = { id: 'ghost', x: 1, y: 1 }
            o.layout.nodes.four.id = 'other'
        }))
        expect(tidied.layout.nodes).toEqual(tiny.layout.nodes)
    })

    test('rejects a bad position or rotation', () => {
        expect(() => parseCircuit(edited(o => { o.layout.nodes.pc.x = 'left' }))).toThrow(/"pc" needs a numeric/)
        expect(() => parseCircuit(edited(o => { o.layout.nodes.pc.rotation = 45 }))).toThrow(/rotation/)
        expect(() => parseCircuit(edited(o => { o.layout = [] }))).toThrow(/"layout"/)
    })

    test('keeps valid wire bend points and drops malformed ones', () => {
        const c = parseCircuit(edited(o => { o.layout.wires = { 'pc.d': [{ x: 1, y: 2 }], 'x.y': [{ x: 'a' }] } }))
        expect(c.layout.wires).toEqual({ 'pc.d': [{ x: 1, y: 2 }] })
    })
})
