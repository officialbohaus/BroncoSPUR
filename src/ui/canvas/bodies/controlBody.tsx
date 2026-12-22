// The Control node as a microcode word. Its outputs
// move to the bottom edge, in P&H Figure 4.18's column order, and the body shows the
// current row of the decode table as a strip of digits, each cell directly above the
// port it drives, with the signal's name running up from it. So the strip reads like
// the textbook table: `0 1 1 1 1 0 0 00` for lw. Following the control rule, a digit is
// amber when it's nonzero and used this cycle, dim otherwise; a don't-care shows X.
import { CONTROL_SIGNALS, MIPS_CONTROL, type ControlRow } from '#src/sim/shared/decodeTables.ts'
import type { BodyDef } from './types.ts'
import { cx } from '../../shared/cx.ts'
import { NO_VALUE } from '../../shared/format.ts'

/** The instruction class each opcode stands for, shown in the header. */
const MNEMONIC: Record<number, string> = { 0x00: 'R-type', 0x23: 'lw', 0x2B: 'sw', 0x04: 'beq', 0x08: 'addi' }
const CELL = 32   // the bottom port pitch (portGrid: 8 ports, at least 24px apart)

/** A control signal's width in bits: ALUOp is 2, the rest 1. */
const width = (signal: string) => signal === 'ALUOp' ? 2 : 1

/** Control as a microcode word: the decode table's current row, one cell above each output port. */
export const controlBody: BodyDef = {
    size: { w: 320, h: 104 },
    ports: { left: ['opcode'], bottom: [...CONTROL_SIGNALS] },
    bareSides: ['bottom'],
    className: 'body-control',
    Body({ id, name, params, hasValues, input, portX, isActive }) {
        const opcode = input('opcode')
        const table = (params.table as Record<number, ControlRow> | undefined) ?? MIPS_CONTROL
        const row = opcode === undefined ? undefined : table[opcode]
        return (
            <>
                <span className="body-control-head">
                    <span className="node-title">{name} <span className="body-muted">Control</span></span>
                    <span className="body-control-op">
                        {opcode === undefined ? (hasValues ? 'unconnected' : NO_VALUE)
                            : <>{MNEMONIC[opcode] ?? 'unknown'} <span className="body-muted">{opcode.toString(2).padStart(6, '0')}</span></>}
                    </span>
                </span>
                {CONTROL_SIGNALS.map((signal, i) => {
                    const raw = row ? row[signal] : 0
                    const value = raw ?? 0
                    const lit = value !== 0 && isActive(`${id}.${signal}`)
                    const digits = !hasValues ? NO_VALUE : raw === null ? 'X'.repeat(width(signal)) : value.toString(2).padStart(width(signal), '0')
                    return (
                        <span key={signal} className={cx('body-control-col', lit && 'body-lit', raw === null && 'body-dc',
                            i === 0 && 'body-first', i === CONTROL_SIGNALS.length - 1 && 'body-last')}
                            style={{ left: portX(signal) - CELL / 2, width: CELL }}
                            title={`${signal} = ${raw === null && hasValues ? 'X (don’t care, simulated as 0)' : digits}`}>
                            <span className="body-control-name">{signal}</span>
                            <span className="body-control-digit">{digits}</span>
                        </span>
                    )
                })}
            </>
        )
    },
}
