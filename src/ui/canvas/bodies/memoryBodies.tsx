// RegFile, InstrMem and DataMem show their
// contents inside the node, as divided pills like an output chip: register number or
// address on the left, the stored value on the right. Following the rule that a
// control signal is drawn inside what it controls:
//   - RegFile shows only the registers on its ports; InstrMem a few rows around the PC
//   - active data (used this cycle) is white, inactive gray, changed lime: a read
//     row is white only when the output it feeds is used (rt isn't for addi)
//   - an entry about to be written (regWrite / memWrite = 1) is amber and shows the
//     incoming value, `← 0x…`, which lands on the next clock edge
//   - DataMem's read is gated by memRead, so its read row is amber too
// Values that changed on the last clock edge flash lime, then settle to white or gray.
import { formatAddress, formatValue, NO_VALUE } from '../../shared/format.ts'
import { stateKey } from '#src/session/changes.ts'
import { disassemble, disassembleTokens, REG_NAMES } from '#src/sim/tools/disassembler.ts'
import { InstrTokens } from '../../tracing/InstrTokens.tsx'
import type { BodyDef, BodyProps, SizeContext } from './types.ts'
import { Rows, Title, Value, type Row } from './parts.tsx'
import { cx } from '../../shared/cx.ts'

const ROW_H = 17         // a row's height including its gap
const TITLE_H = 20

const hex = (v: number) => formatValue(v, 32, 'hex')
const shortAddr = formatAddress

// ---------- RegFile ----------
// Only the registers on its ports: one fixed row each for readReg1, readReg2 and
// writeReg, in that order, so the node never changes size. The write row is amber
// with the incoming value while regWrite is 1, and dimmed otherwise. The other
// registers are in the side panel.

const REG_PORTS = [
    { port: 'readReg1', tag: 'r1' },
    { port: 'readReg2', tag: 'r2' },
    { port: 'writeReg', tag: 'w' },
] as const

// a read row is active data when the output it feeds is used this cycle
const READ_OUTPUT: Record<string, string> = { readReg1: 'readData1', readReg2: 'readData2' }

/** The RegFile's three rows (r1, r2, w): which register each port names, its value, and how to mark it. */
function regRows({ id, hasValues, state, input, isActive }: Pick<BodyProps, 'id' | 'hasValues' | 'state' | 'input' | 'isActive'>) {
    const regs = (state as number[] | undefined) ?? []
    const regWrite = input('regWrite') === 1
    return REG_PORTS.map(({ port, tag }) => {
        const r = input(port)
        const isWrite = port === 'writeReg'
        return {
            tag, r,
            value: r === undefined ? undefined : regs[r],
            mark: isWrite ? (regWrite ? 'write' as const : 'idle' as const)
                : isActive(`${id}.${READ_OUTPUT[port]}`) ? 'read' as const : 'unused' as const,
            incoming: isWrite && regWrite ? input('writeData') : undefined,
            note: r === undefined ? (hasValues ? 'unconnected' : '') : `${REG_NAMES[r]}${isWrite && regWrite && r === 0 ? ' (ignored)' : ''}`,
        }
    })
}

/** RegFile: the registers on its read and write ports, the write row amber with its incoming value. */
export const regFileBody: BodyDef = {
    size: { w: 214, h: TITLE_H + REG_PORTS.length * ROW_H },
    Body({ id, name, hasValues, state, input, isChanged, isActive, version }) {
        return (
            <span className="body-stack">
                <Title title="Registers" name={name} />
                <span className="body-rows">
                    {regRows({ id, hasValues, state, input, isActive }).map(row => (
                        <span key={row.tag} className={cx('body-row', (row.mark === 'idle' || row.mark === 'unused') && 'body-row-idle')}>
                            <span className="body-tag">{row.tag}</span>
                            <span className={cx('body-cell', `body-cell-${row.mark}`)}>
                                <span className="body-cell-key">{row.r ?? '–'}</span>
                                <Value changed={row.r !== undefined && isChanged(stateKey(id, row.r))} version={version}>
                                    {row.value === undefined ? '—' : hex(row.value)}
                                </Value>
                            </span>
                            {row.incoming !== undefined && <span className="body-incoming">← {hex(row.incoming)}</span>}
                            <span className="body-note">{row.note}</span>
                        </span>
                    ))}
                </span>
            </span>
        )
    },
}

// ---------- InstrMem ----------
// A drum: the instruction at the PC in the middle, two before and two after, shrinking
// and fading with distance as if printed on a cylinder turning past a window. Rows are
// keyed by address and positioned absolutely, so when the PC moves they roll into
// place (CSS transitions). Addresses outside the program show as blank slots.

const DRUM_REACH = 2   // rows shown on each side of the PC
const DRUM_SCALE = [1, 0.82, 0.55]
const DRUM_OPACITY = [1, 0.55, 0.22]

/** InstrMem: a drum of instructions around the PC, the current one's tokens linked to the datapath. */
export const instrMemBody: BodyDef = {
    size: { w: 236, h: TITLE_H + (2 * DRUM_REACH + 1) * ROW_H },
    Body({ id, name, hasValues, state, input, isChanged, version }) {
        const mem = (state as Map<number, number> | undefined) ?? new Map<number, number>()
        const pc = input('addr') ?? 0
        const slots = Array.from({ length: 2 * DRUM_REACH + 1 }, (_, i) => pc + 4 * (i - DRUM_REACH))
        return (
            <span className="body-stack">
                <Title title="Instruction memory" name={name} />
                <span className="body-drum" style={{ height: (2 * DRUM_REACH + 1) * ROW_H }}>
                    {slots.map((a, i) => {
                        const d = Math.abs(i - DRUM_REACH)
                        const word = mem.get(a)
                        const style = {
                            top: i * ROW_H,
                            opacity: DRUM_OPACITY[d],
                            transform: `scaleY(${DRUM_SCALE[d]})`,
                        }
                        if (a < 0) return <span key={`none${i}`} className="body-row body-drum-row" style={style} />
                        return (
                            <span key={a} className="body-row body-drum-row" style={style} title={word === undefined ? undefined : hex(word)}>
                                <span className={cx('body-cell', d === 0 && 'body-cell-read')}>
                                    <span className="body-cell-key">{hasValues ? shortAddr(a) : NO_VALUE}</span>
                                    <Value changed={isChanged(stateKey(id, a))} version={version}>
                                        {word === undefined ? '—' : hex(word)}
                                    </Value>
                                </span>
                                <span className="body-note">{word === undefined ? (d === 0 && hasValues ? 'end of program' : '')
                                    : d === 0 ? <InstrTokens tokens={disassembleTokens(word)} /> : disassemble(word)}</span>
                            </span>
                        )
                    })}
                </span>
            </span>
        )
    },
}

// ---------- DataMem ----------
// Words that were preloaded or written, plus the address being read or written now.

/** DataMem's rows: every stored word, plus the address read or written this cycle, marked. */
function dataRows({ state, input }: Pick<SizeContext, 'state' | 'input'>): Row[] {
    const mem = (state as Map<number, number> | undefined) ?? new Map<number, number>()
    const addr = input('addr') ?? 0
    const reading = input('memRead') === 1 && addr % 4 === 0
    const writing = input('memWrite') === 1 && addr % 4 === 0
    const addrs = new Set(mem.keys())
    if (reading || writing) addrs.add(addr)
    return [...addrs].sort((a, b) => a - b).map(a => ({
        key: a, label: shortAddr(a), value: mem.get(a) ?? 0,
        mark: a === addr && writing ? 'write' as const : a === addr && reading ? 'read-ctl' as const : undefined,
        incoming: a === addr && writing ? input('writeData') : undefined,
    }))
}

/** DataMem: its stored words, the one being read or written marked amber. Grows with the number of words. */
export const dataMemBody: BodyDef = {
    size: ctx => ({ w: 196, h: TITLE_H + Math.max(1, dataRows(ctx).length) * ROW_H }),
    Body({ id, name, hasValues, state, input, isChanged, version }) {
        return (
            <span className="body-stack">
                <Title title="Data memory" name={name} />
                <Rows id={id} rows={dataRows({ state, input })} isChanged={isChanged} version={version} empty={hasValues ? 'empty' : NO_VALUE} />
            </span>
        )
    },
}
