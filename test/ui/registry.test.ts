import { describe, expect, test } from 'vitest'
import { describe as describePorts, libraryTypes } from '#src/sim/library.ts'
import { registry, sideOf, visualFor } from '#src/ui/registry.ts'

describe('visual registry', () => {
    test('has an entry for every library type', () => {
        const missing = libraryTypes().filter(t => !(t in registry))
        expect(missing).toEqual([])
    })

    test.each(libraryTypes())('%s places exactly the ports describe() reports, once each', type => {
        const { inputs, outputs } = describePorts(type)
        const placed = Object.values(visualFor(type).ports).flat()
        expect([...placed].sort()).toEqual([...inputs, ...outputs].map(p => p.name).sort())
    })

    test('sideOf finds a port and throws on one that is not placed', () => {
        expect(sideOf(registry.Mux2, 'sel')).toBe('top')
        expect(() => sideOf(registry.Mux2, 'nope')).toThrow()
    })

    test('visualFor throws on an unknown type', () => {
        expect(() => visualFor('Flux')).toThrow(/Flux/)
    })
})
