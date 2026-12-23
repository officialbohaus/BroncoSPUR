import { describe, expect, test } from 'vitest'
import { checkCircuit } from '#src/sim/checkCircuit.ts'
import { allowedText, defaultText, limitsText, map, paramProblem, table, width } from '#src/sim/component.ts'
import { library } from '#src/sim/library.ts'

/** What's wrong with one component's params, as `checkCircuit` lists it. */
const wrong = (type: string, params: Record<string, unknown>) =>
    checkCircuit({ version: 1, components: [{ id: 'x', type, params }], wires: [] }).filter(p => p.severity === 'error').map(p => p.message)

describe('a value outside its limits is listed as a problem', () => {
    test.each([0, -4, 2.5, 33, 'abc', null, NaN])('a register width of %s', value => {
        const shown = typeof value === 'number' ? String(value) : JSON.stringify(value)
        expect(wrong('Register', { width: value })).toEqual([`The params of "x" don't work. "width" must be a whole number from 1 to 32, not ${shown}.`])
    })

    test('every width param of every type', () => {
        const names = ['width', 'widthA', 'widthB', 'from', 'to']
        const tried = Object.keys(library).flatMap(type => Object.keys(library[type].params).filter(n => names.includes(n)).map(name => {
            expect(wrong(type, { [name]: 33 }), `${type}.${name}`).toHaveLength(1)
            return type
        }))
        expect(new Set(tried).size).toBeGreaterThan(10)
    })

    test.each([
        ['Slice', { hi: 32 }, /"hi" must be a whole number from 0 to 31/],
        ['Slice', { hi: 3, lo: 9 }, /need lo <= hi < width/],
        ['Slice', { width: 8, hi: 8 }, /need lo <= hi < width/],
        ['SignExtend', { from: 16, to: 8 }, /need from <= to/],
        ['RegFile', { init: { 32: 1 } }, /has an entry for "32", but each must be for a whole number from 0 to 31/],
        ['RegFile', { init: { 8: 'five' } }, /gives "8" the value "five", which must be a whole number/],
        ['RegFile', { init: { '': 1 } }, /has an entry for ""/],
        ['RegFile', { init: { ' ': 1 } }, /has an entry for " ", but each must be for/],
        ['RegFile', { init: { '0x8': 5 } }, /"init" has an entry for "0x8"; write it as "8"\.$/],
        ['RegFile', { init: { '08': 5 } }, /has an entry for "08"; write it as "8"\.$/],
        ['RegFile', { init: { '0x20': 5 } }, /has an entry for "0x20", but each must be for/],
        ['DataMem', { init: { '0x8': 5 } }, /has an entry for "0x8"; write it as "8"\.$/],
        ['DataMem', { init: { 6: 1 } }, /has an entry for "6".*in steps of 4/],
        ['DataMem', { init: { 0x1_0000_0000: 1 } }, /has an entry for "4294967296"/],
        ['DataMem', { init: [1] }, /must be an object/],
        ['SwitchBank', { signals: { sel: 0 } }, /gives "sel" the value 0, which must be a whole number from 1 to 32/],
        ['Constant', { value: 1.5 }, /"value" must be a whole number, not 1.5/],
        ['Control', { table: 'mips' }, /"table" must be an object/],
    ])('%s %o', (type, params, message) => {
        expect(wrong(type, params)).toEqual([expect.stringMatching(message)])
    })

    test('two wrong values are both named', () => {
        expect(wrong('Register', { width: 0, initial: 'x' })[0]).toMatch(/"width" must.*"initial" must/)
    })
})

describe('values that are allowed', () => {
    test.each([
        ['Register', { width: 1 }], ['Register', { width: 32, initial: -1 }], ['Register', { width: undefined }],
        ['Constant', { value: -4 }], ['Constant', { value: 300, width: 8 }],
        ['RegFile', { init: { 0: 5, 31: -1 } }], ['DataMem', { init: { 0xFFFF_FFFC: 1 } }],
        ['Slice', { width: 8 }], ['And', { widthA: 1 }], ['SwitchBank', { signals: {} }],
    ])('%s %o', (type, params) => {
        expect(wrong(type, params)).toEqual([])
    })
})

describe('defaults', () => {
    test('one can follow another param', () => {
        expect(library.Slice({ width: 8 }).outputs[0].width).toBe(8)
        expect(library.And({ width: 4, widthB: 6 }).inputs.map(p => p.width)).toEqual([4, 6])
        expect(defaultText(library.Slice.params.hi)).toBe('width - 1')
    })

    test('one worked out from a wrong value is not a second mistake', () => {
        expect(wrong('Slice', { width: 'abc' })).toEqual([expect.stringMatching(/"width" must be[^"]*"abc"\.$/)])
    })
})

test("a register's starting value drops the bits above its width", () => {
    expect(library.Register({ width: 8, initial: 300 }).initState!()).toBe(44)
    expect(library.Register({ initial: -4 }).initState!()).toBe(0xFFFF_FFFC)
})

test('what a param allows, in words', () => {
    expect(limitsText()).toBe('a whole number')
    expect(limitsText({ min: 0 })).toBe('a whole number, 0 or more')
    expect(limitsText({ max: 9 })).toBe('a whole number, 9 or less')
    expect(allowedText(width('W'))).toBe('A whole number from 1 to 32.')
    expect(allowedText(map('M', { default: {}, keys: { min: 0, max: 31 } }))).toBe('An object. Each value is a whole number. Each entry is for a whole number from 0 to 31.')
    expect(paramProblem('t', table('T', { default: {} }), {})).toBeNull()
})
