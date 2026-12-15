import { describe, expect, test } from 'vitest'
import { defaultFormat, formatStacked, formatValue, formatWord, nextFormat, nextPanelFormat } from '#src/ui/shared/format.ts'

describe('defaultFormat', () => {
    test('binary for 5 bits or fewer, hex above', () => {
        expect(defaultFormat(1)).toBe('bin')
        expect(defaultFormat(5)).toBe('bin')
        expect(defaultFormat(6)).toBe('hex')
        expect(defaultFormat(32)).toBe('hex')
    })
})

describe('nextFormat', () => {
    test('cycles hex → bin → dec → hex', () => {
        expect(nextFormat('hex')).toBe('bin')
        expect(nextFormat('bin')).toBe('dec')
        expect(nextFormat('dec')).toBe('hex')
    })
})

describe('formatValue', () => {
    test('hex is zero-padded to the width and grouped in 4s with _', () => {
        expect(formatValue(0x00400008, 32, 'hex')).toBe('0x0040_0008')
        expect(formatValue(0xff, 16, 'hex')).toBe('0x00FF')
        expect(formatValue(2, 4, 'hex')).toBe('0x2')
    })

    test('binary is zero-padded and grouped in 4s from the right', () => {
        expect(formatValue(8, 5, 'bin')).toBe('0 1000')
        expect(formatValue(0b0110, 4, 'bin')).toBe('0110')
        expect(formatValue(8, 32, 'bin')).toBe('0000 0000 0000 0000 0000 0000 0000 1000')
    })

    test('decimal is signed for 16 and 32 bits, unsigned otherwise', () => {
        expect(formatValue(0xffffffff, 32, 'dec')).toBe('-1')
        expect(formatValue(0xfffc, 16, 'dec')).toBe('-4')
        expect(formatValue(31, 5, 'dec')).toBe('31')
        expect(formatValue(0xff, 8, 'dec')).toBe('255')
    })

    test('1-bit values look the same in every format', () => {
        for (const f of ['hex', 'bin', 'dec'] as const) expect(formatValue(1, 1, f)).toBe('1')
    })
})

describe('formatStacked', () => {
    test('32-bit hex splits into two 16-bit lines, prefix on the first', () => {
        expect(formatStacked(0x00400008, 32, 'hex')).toEqual({ lines: ['0x0040', '0008'], size: 'hex' })
    })

    test('hex of 16 bits or fewer stays one normal line', () => {
        expect(formatStacked(0xff, 16, 'hex')).toEqual({ lines: ['0x00FF'], size: 'normal' })
    })

    test('32-bit binary splits into one line per byte, grouped in 4s', () => {
        expect(formatStacked(0x10, 32, 'bin')).toEqual({
            lines: ['0000 0000', '0000 0000', '0000 0000', '0001 0000'], size: 'bin',
        })
    })

    test('a width that is not a whole number of bytes puts the remainder first', () => {
        expect(formatStacked(0b1_0000_0001, 10, 'bin').lines).toEqual(['01', '0000 0001'])
    })

    test('binary of 8 bits or fewer, decimal, and 1-bit values stay one normal line', () => {
        expect(formatStacked(6, 4, 'bin')).toEqual({ lines: ['0110'], size: 'normal' })
        expect(formatStacked(0xffffffff, 32, 'dec')).toEqual({ lines: ['-1'], size: 'normal' })
        expect(formatStacked(1, 1, 'hex')).toEqual({ lines: ['1'], size: 'normal' })
    })
})

describe('panel formats', () => {
    test('cycle hex + dec → hex → bin → dec → hex + dec', () => {
        expect(nextPanelFormat('hex+dec')).toBe('hex')
        expect(nextPanelFormat('hex')).toBe('bin')
        expect(nextPanelFormat('bin')).toBe('dec')
        expect(nextPanelFormat('dec')).toBe('hex+dec')
    })

    test('hex + dec gives signed decimal beside the hex', () => {
        expect(formatWord(0xFFFFFFFD, 'hex+dec')).toEqual({ main: '0xFFFF_FFFD', extra: '-3' })
        expect(formatWord(15, 'hex+dec')).toEqual({ main: '0x0000_000F', extra: '15' })
    })

    test('the other formats are one 32-bit value', () => {
        expect(formatWord(15, 'hex')).toEqual({ main: '0x0000_000F' })
        expect(formatWord(5, 'bin')).toEqual({ main: '0000 0000 0000 0000 0000 0000 0000 0101' })
        expect(formatWord(0xFFFFFFFF, 'dec')).toEqual({ main: '-1' })
    })
})
