import { describe, expect, test } from 'vitest'
import { describe as describePorts, library } from '#src/sim/library.ts'
import { portsOf, registry, visualFor, type Side, type Visual } from '#src/ui/canvas/registry.ts'

// The app never asks a port's side, so this lookup lives with the test that checks placement.
/** The side a port is drawn on. */
function sideOf(visual: Visual, port: string, params?: Record<string, any>): Side {
    for (const [side, names] of Object.entries(portsOf(visual, params)) as [Side, string[]][])
        if (names.includes(port)) return side
    throw new Error(`Port "${port}" isn't placed in the "${visual.title}" registry entry`)
}

describe('visual registry', () => {
    test('has an entry for every library type', () => {
        const missing = Object.keys(library).filter(t => !(t in registry))
        expect(missing).toEqual([])
    })

    test.each(Object.keys(library))('%s places exactly the ports describe() reports, once each', type => {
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
