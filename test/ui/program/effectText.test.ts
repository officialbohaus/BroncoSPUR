import { describe, expect, test } from 'vitest'
import { formatEffect } from '#src/ui/program/effectText.ts'

describe('formatEffect', () => {
    test('values are signed decimal', () => {
        expect(formatEffect({ kind: 'reg', reg: 8, value: 0xFFFFFFFF })).toBe('$t0 ← -1')
        expect(formatEffect({ kind: 'mem', addr: 0x1C, value: 0xFFFFFFFE })).toBe('mem[0x1C] ← -2')
    })

    test('a write to $zero is discarded', () => {
        expect(formatEffect({ kind: 'reg', reg: 0, value: 6 })).toBe('$zero ← 6 (discarded)')
        expect(formatEffect({ kind: 'reg', reg: 0, value: 6, load: 4 })).toBe('$zero ← 6 (discarded)')
    })

    test('a load names the memory word it came from', () => {
        expect(formatEffect({ kind: 'reg', reg: 11, value: 8, load: 0 })).toBe('$t3 ← 8 (mem[0x0])')
    })

    test('a branch says whether it is taken, and where to', () => {
        expect(formatEffect({ kind: 'branch', taken: true, target: 0x18 })).toBe('taken → 0x18')
        expect(formatEffect({ kind: 'branch', taken: false, target: 0x14 })).toBe('not taken')
    })
})
