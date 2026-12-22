// What the Registers panel lists (Decisions/UI, "Left panel"): every Register component
// in the circuit (the PC), always in full, then the register file. Of the register
// file's registers, it lists in full the special ones, any whose value differs from its
// starting value, and any that has been written. The rest are hidden: listed compactly
// by name. Clicking a name overrides that either way (`Overrides`).
import { tryDescribe } from '#src/sim/checkCircuit.ts'
import type { ReadonlyCircuit } from '#src/sim/cycle.ts'
import type { CycleRecord } from '#src/session/cycleRecord.ts'

/** The circuit's Register components (e.g. the PC), in circuit order, with their widths. One that can't be read is left out. */
export const circuitRegisters = (circuit: ReadonlyCircuit): { id: string; width: number }[] =>
    circuit.components.filter(c => c.type === 'Register')
        .flatMap(c => {
            const ports = tryDescribe(c)
            return ports ? [{ id: c.id, width: ports.outputs[0].width }] : []
        })

/** $zero, $gp, $sp, $fp and $ra: always listed, whatever they hold. */
export const SPECIAL_REGISTERS: readonly number[] = [0, 28, 29, 30, 31]

/**
 * The registers written so far: every register write in the cycle records except the
 * current one's, which hasn't happened yet. Includes writes that left the value as it was.
 */
export const writtenRegisters = (rows: readonly CycleRecord[]): ReadonlySet<number> =>
    new Set(rows.slice(0, -1).flatMap(r => r.effect?.kind === 'reg' ? [r.effect.reg] : []))

/** Registers the user has clicked to show or hide, overriding the automatic choice. */
export type Overrides = ReadonlyMap<number, 'shown' | 'hidden'>

/** A register's starting value (the RegFile's `init` param; missing ones start at 0), unsigned. */
export const startValue = (init: Readonly<Record<number, number>>, r: number) => (init[r] ?? 0) >>> 0

/** Whether a register would be listed in full without an override. */
const shownByDefault = (r: number, value: number, init: Readonly<Record<number, number>>, written: ReadonlySet<number>) =>
    SPECIAL_REGISTERS.includes(r) || value >>> 0 !== startValue(init, r) || written.has(r)

/**
 * Splits the registers into those listed in full and the hidden ones, both in register order.
 * @param values the register file's contents
 * @param init its starting values (the RegFile's `init` param)
 */
export function splitRegisters(values: readonly number[], init: Readonly<Record<number, number>>,
    written: ReadonlySet<number>, overrides: Overrides = new Map()) {
    const listed: number[] = [], hidden: number[] = []
    values.forEach((v, r) => {
        const o = overrides.get(r)
        const show = o ? o === 'shown' : shownByDefault(r, v, init, written)
        ;(show ? listed : hidden).push(r)
    })
    return { listed, hidden }
}

/**
 * How a hidden register's name is drawn: `changed` (lime, glowing) if it changed on the
 * last clock edge, `set` (white) if it holds a nonzero value other than its starting
 * value, `plain` (gray) otherwise.
 */
export function hiddenLook(value: number, start: number, changed: boolean): 'changed' | 'set' | 'plain' {
    if (changed) return 'changed'
    return value >>> 0 !== 0 && value >>> 0 !== start ? 'set' : 'plain'
}
