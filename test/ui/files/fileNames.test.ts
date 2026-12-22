import { describe, expect, test } from 'vitest'
import { circuitName, fileName } from '#src/ui/files/fileNames.ts'

describe('file names', () => {
    test('fileName slugs the circuit name', () => {
        expect(fileName('Single-cycle MIPS')).toBe('single-cycle-mips.json')
        expect(fileName('  ')).toBe('circuit.json')
    })

    test('circuitName drops the extension', () => {
        expect(circuitName('my datapath.JSON')).toBe('my datapath')
        expect(circuitName('.json')).toBe('Imported circuit')
    })
})
