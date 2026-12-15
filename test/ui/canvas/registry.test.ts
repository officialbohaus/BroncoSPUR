import { describe, expect, test } from 'vitest'
import { describe as describePorts, libraryTypes } from '#src/sim/library.ts'
import { portsOf, registry, sideOf, visualFor } from '#src/ui/canvas/registry.ts'

describe('visual registry', () => {
    test('has an entry for every library type', () => {
        const missing = libraryTypes().filter(t => !(t in registry))
        expect(missing).toEqual([])
    })

    test.each(libraryTypes())('%s places exactly the ports describe() reports, once each', type => {
        const { inputs, outputs } = describePorts(type)
        const placed = Object.values(portsOf(visualFor(type))).flat()
        expect([...placed].sort()).toEqual([...inputs, ...outputs].map(p => p.name).sort())
    })

    test('a SwitchBank places one output per signal, from its params', () => {
        const params = { signals: { sel: 1, op: 4 } }
        const { outputs } = describePorts('SwitchBank', params)
        expect(Object.values(portsOf(registry.SwitchBank, params)).flat()).toEqual(outputs.map(p => p.name))
        expect(sideOf(registry.SwitchBank, 'op', params)).toBe('right')
    })

    test('sideOf finds a port and throws on one that is not placed', () => {
        expect(sideOf(registry.Mux2, 'sel')).toBe('top')
        expect(() => sideOf(registry.Mux2, 'nope')).toThrow()
    })

    test('visualFor throws on an unknown type', () => {
        expect(() => visualFor('Flux')).toThrow(/Flux/)
    })
})
