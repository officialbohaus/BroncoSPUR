import { describe, expect, test } from 'vitest'
import { checkCircuit, type Problem } from '#src/sim/checkCircuit.ts'
import type { Circuit, ComponentInstance, Wire } from '#src/sim/types.ts'
import { mips } from '#src/templates/mips.ts'
import { stub } from '#src/templates/stub.ts'

/** A circuit from `id: type` (or a whole component) and "from -> to" wires. */
const circuit = (components: Record<string, string | Omit<ComponentInstance, 'id'>>, wires: string[] = []): Circuit => ({
    version: 1,
    components: Object.entries(components).map(([id, c]) => typeof c === 'string' ? { id, type: c } : { id, ...c }),
    wires: wires.map(wire),
})
const wire = (text: string): Wire => {
    const [from, to] = text.split(' -> ')
    return { from, to }
}
const errors = (c: Circuit): Problem[] => checkCircuit(c).filter(p => p.severity === 'error')
/** What a problem says, without its message. */
const facts = ({ code, components, wires }: Problem) => ({ code, components, wires })
const narrow = { type: 'Constant', params: { width: 1 } }

test('the templates have no problems, not even warnings', () => {
    expect(checkCircuit(mips)).toEqual([])
    expect(checkCircuit(stub)).toEqual([])
})

test('every problem is listed, not only the first', () => {
    const c = circuit({ a: 'Flux', b: { type: 'Slice', params: { high: 3 } }, k: narrow, r: 'Register' }, ['k.out -> r.d', 'k.nope -> r.d'])
    expect(checkCircuit(c).map(p => p.code)).toEqual(['unknown-type', 'unknown-param', 'width-mismatch', 'missing-port'])
})

describe('components', () => {
    test('bad-id: an id with a "." or no id, and its wires are still checked', () => {
        expect(errors(circuit({ 'a.b': 'Register', r: 'Register' }, ['a.b.q -> r.d'])).map(facts))
            .toEqual([{ code: 'bad-id', components: ['a.b'], wires: [] }])
        expect(errors(circuit({ '': 'Register' })).map(p => p.code)).toEqual(['bad-id'])
    })

    test('duplicate-id: once per id, however many share it', () => {
        const c = circuit({ r: 'Register' }, ['r.q -> r.d', 'r.nope -> r.d'])
        c.components.push({ id: 'r', type: 'Adder' }, { id: 'r', type: 'Register' })
        expect(checkCircuit(c).map(facts)).toEqual([{ code: 'duplicate-id', components: ['r'], wires: [] }])
    })

    test('unknown-type, also for a name every object inherits', () => {
        expect(errors(circuit({ a: 'Flux' })).map(facts)).toEqual([{ code: 'unknown-type', components: ['a'], wires: [] }])
        expect(errors(circuit({ a: 'toString' })).map(p => p.code)).toEqual(['unknown-type'])
    })

    test('unknown-param: one for each', () => {
        const found = errors(circuit({ rs: { type: 'Slice', params: { high: 3, low: 0 } } }))
        expect(found.map(p => p.code)).toEqual(['unknown-param', 'unknown-param'])
        expect(found[0].message).toBe('"rs" (Slice) has no setting called "high". It takes width, hi, lo.')
    })

    test('bad-params: with the component\'s own reason', () => {
        const [problem] = errors(circuit({ s: { type: 'Slice', params: { hi: 40 } } }))
        expect(facts(problem)).toEqual({ code: 'bad-params', components: ['s'], wires: [] })
        expect(problem.message).toMatch(/got \[40:0\] of a 32-bit input/)
    })
})

describe('wires', () => {
    const one = (text: string) => errors(circuit({ a: 'Register', b: 'Register', k: narrow }, [text]))

    test('missing-port: a port or a component that is not there, or both ends at once', () => {
        expect(one('a.q -> b.x').map(facts)).toEqual([{ code: 'missing-port', components: [], wires: [wire('a.q -> b.x')] }])
        expect(one('ghost.q -> b.d')[0].message).toMatch(/no port "ghost.q"/)
        expect(one('nonsense -> b.x').map(p => p.message)).toEqual([expect.stringMatching(/no port "nonsense" or "b.x"/)])
    })

    test('wrong-direction: starting at an input, ending at an output, or backwards', () => {
        expect(one('a.d -> b.d').map(facts)).toEqual([{ code: 'wrong-direction', components: [], wires: [wire('a.d -> b.d')] }])
        expect(one('a.q -> b.q')[0].message).toMatch(/can't end at "b.q"/)
        expect(one('a.d -> b.q').map(p => p.message)).toEqual([expect.stringMatching(/runs backwards/)])
    })

    test('width-mismatch', () => {
        const [problem] = one('k.out -> a.d')
        expect(facts(problem)).toEqual({ code: 'width-mismatch', components: [], wires: [wire('k.out -> a.d')] })
        expect(problem.message).toMatch(/"k.out" is 1 bit wide, but "a.d" takes 32 bits/)
    })

    test('driven-twice: points at every wire into the input', () => {
        const into = ['a.q -> b.d', 'b.q -> b.d']
        expect(errors(circuit({ a: 'Register', b: 'Register' }, into)).map(facts))
            .toEqual([{ code: 'driven-twice', components: [], wires: into.map(wire) }])
    })
})

describe('knock-on problems are left out', () => {
    test('wires on a component that could not be read are not checked, and its neighbours are not called unconnected', () => {
        const c = circuit({ a: 'Flux', r: 'Register', s: 'Register' }, ['a.x -> r.d', 'a.y -> s.d', 's.q -> a.z'])
        expect(checkCircuit(c).map(p => p.code)).toEqual(['unknown-type'])
    })

    test('a misspelled width is not also a width mismatch', () => {
        const c = circuit({ k: { type: 'Constant', params: { widht: 1 } }, mux: 'Mux2' }, ['k.out -> mux.sel'])
        expect(errors(c).map(p => p.code)).toEqual(['unknown-param'])
    })

    test('an input whose wire is at fault is not also unconnected', () => {
        expect(checkCircuit(circuit({ k: narrow, r: 'Register' }, ['k.out -> r.d'])).map(p => p.code)).toEqual(['width-mismatch'])
        expect(checkCircuit(circuit({ k: 'Constant', r: 'Register' }, ['r.d -> k.out'])).map(p => p.code)).toEqual(['wrong-direction'])
    })
})

describe('loops', () => {
    test('name only what is in the loop, not what comes before or after', () => {
        const c = circuit({ k: 'Constant', x: 'Not', y: 'Adder', z: 'Not' }, ['k.out -> y.b', 'x.out -> y.a', 'y.sum -> x.a', 'y.sum -> z.a'])
        expect(errors(c).map(facts)).toEqual([{ code: 'loop', components: ['x', 'y'], wires: ['x.out -> y.a', 'y.sum -> x.a'].map(wire) }])
    })

    test('two separate loops are two problems, even when one feeds the other', () => {
        const c = circuit({ a: 'Adder', b: 'Adder' }, ['a.sum -> a.a', 'a.sum -> b.b', 'b.sum -> b.a'])
        expect(errors(c).map(facts)).toEqual([
            { code: 'loop', components: ['a'], wires: [wire('a.sum -> a.a')] },
            { code: 'loop', components: ['b'], wires: [wire('b.sum -> b.a')] },
        ])
    })

    test('loops that share a component are one', () => {
        const c = circuit({ m: 'Adder', p: 'Not', q: 'Not' }, ['m.sum -> p.a', 'p.out -> m.a', 'm.sum -> q.a', 'q.out -> m.b'])
        expect(errors(c).map(p => p.components)).toEqual([['m', 'p', 'q']])
    })

    test('a register breaks a loop', () => {
        expect(errors(circuit({ r: 'Register', n: 'Not' }, ['r.q -> n.a', 'n.out -> r.d']))).toEqual([])
    })
})

test('unconnected-input is a warning naming the port', () => {
    expect(checkCircuit(circuit({ k: 'Constant', add: 'Adder' }, ['k.out -> add.a']))).toEqual([{
        severity: 'warning', code: 'unconnected-input', components: ['add'], wires: [], port: 'add.b',
        message: 'Nothing is wired to "add.b", so it reads 0.',
    }])
})
