/* eslint-disable react-refresh/only-export-components -- prototype: components and their table live together */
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
import { formatAddress, formatValue } from '../format.ts'
import { stateKey } from '../changes.ts'
import { disassemble, disassembleTokens, REG_NAMES } from '#src/sim/tools/disassembler.ts'
import { InstrTokens } from '../InstrTokens.tsx'
import type { BodyProps, Proto, SizeContext } from './controlVisuals.tsx'

const ROW_H = 17         // a row's height including its gap
const TITLE_H = 20

const hex = (v: number) => formatValue(v, 32, 'hex')
const shortAddr = formatAddress

/** One entry shown in a memory's body: a register or an address, and its value. */
type Row = {
    key: number
    label: string
    value: number
    /** read this cycle (neutral), read under a control signal (amber), or about to be written (amber) */
    mark?: 'read' | 'read-ctl' | 'write' | 'idle'
    incoming?: number
    note?: string
    title?: string
}

/** A cell's value. When it changed on the last step it flashes lime, keyed by version so the flash replays. */
function Value({ changed, version, children }: { changed: boolean; version: number; children: React.ReactNode }) {
    return <span key={changed ? `flash${version}` : 'v'} className={`pv-cell-value${changed ? ' pv-flash' : ''}`}>{children}</span>
}

/** A memory body's heading: the id, then the type name, muted. */
function Title({ title, id }: { title: string; id: string }) {
    return <span className="node-title">{id} <span className="pv-muted">{title}</span></span>
}

/** Rows as divided cells (key | value), with an incoming value or a note after each; `empty` when there are none. */
function Rows({ id, rows, isChanged, version, empty }: { id: string; rows: Row[]; isChanged: BodyProps['isChanged']; version: number; empty?: string }) {
    if (rows.length === 0) return <span className="pv-muted">{empty}</span>
    return (
        <span className="pv-rows">
            {rows.map(r => (
                <span key={r.key} className="pv-row" title={r.title}>
                    <span className={`pv-cell${r.mark ? ` pv-cell-${r.mark}` : ''}`}>
                        <span className="pv-cell-key">{r.label}</span>
                        <Value changed={isChanged(stateKey(id, r.key))} version={version}>{hex(r.value)}</Value>
                    </span>
                    {r.incoming !== undefined && <span className="pv-incoming">← {hex(r.incoming)}</span>}
                    {r.note && <span className="pv-note">{r.note}</span>}
                </span>
            ))}
        </span>
    )
}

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
function regRows({ id, state, input, isActive }: Pick<BodyProps, 'id' | 'state' | 'input' | 'isActive'>) {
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
            note: r === undefined ? 'unconnected' : `${REG_NAMES[r]}${isWrite && regWrite && r === 0 ? ' (ignored)' : ''}`,
        }
    })
}

/** RegFile: the registers on its read and write ports, the write row amber with its incoming value. */
export const regFileC: Proto = {
    size: { w: 214, h: TITLE_H + REG_PORTS.length * ROW_H },
    Body({ id, state, input, isChanged, isActive, version }) {
        return (
            <span className="pv-stack">
                <Title title="Registers" id={id} />
                <span className="pv-rows">
                    {regRows({ id, state, input, isActive }).map(row => (
                        <span key={row.tag} className={`pv-row${row.mark === 'idle' || row.mark === 'unused' ? ' pv-row-idle' : ''}`}>
                            <span className="pv-tag">{row.tag}</span>
                            <span className={`pv-cell pv-cell-${row.mark}`}>
                                <span className="pv-cell-key">{row.r ?? '–'}</span>
                                <Value changed={row.r !== undefined && isChanged(stateKey(id, row.r))} version={version}>
                                    {row.value === undefined ? '—' : hex(row.value)}
                                </Value>
                            </span>
                            {row.incoming !== undefined && <span className="pv-incoming">← {hex(row.incoming)}</span>}
                            <span className="pv-note">{row.note}</span>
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
export const instrMemC: Proto = {
    size: { w: 236, h: TITLE_H + (2 * DRUM_REACH + 1) * ROW_H },
    Body({ id, state, input, isChanged, version }) {
        const mem = (state as Map<number, number> | undefined) ?? new Map<number, number>()
        const pc = input('addr') ?? 0
        const slots = Array.from({ length: 2 * DRUM_REACH + 1 }, (_, i) => pc + 4 * (i - DRUM_REACH))
        return (
            <span className="pv-stack">
                <Title title="Instruction memory" id={id} />
                <span className="pv-drum" style={{ height: (2 * DRUM_REACH + 1) * ROW_H }}>
                    {slots.map((a, i) => {
                        const d = Math.abs(i - DRUM_REACH)
                        const word = mem.get(a)
                        const style = {
                            top: i * ROW_H,
                            opacity: DRUM_OPACITY[d],
                            transform: `scaleY(${DRUM_SCALE[d]})`,
                        }
                        if (a < 0) return <span key={`none${i}`} className="pv-row pv-drum-row" style={style} />
                        return (
                            <span key={a} className="pv-row pv-drum-row" style={style} title={word === undefined ? undefined : hex(word)}>
                                <span className={`pv-cell${d === 0 ? ' pv-cell-read' : ''}`}>
                                    <span className="pv-cell-key">{shortAddr(a)}</span>
                                    <Value changed={isChanged(stateKey(id, a))} version={version}>
                                        {word === undefined ? '—' : hex(word)}
                                    </Value>
                                </span>
                                <span className="pv-note">{word === undefined ? (d === 0 ? 'end of program' : '')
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
export const dataMemC: Proto = {
    size: ctx => ({ w: 196, h: TITLE_H + Math.max(1, dataRows(ctx).length) * ROW_H }),
    Body({ id, state, input, isChanged, version }) {
        return (
            <span className="pv-stack">
                <Title title="Data memory" id={id} />
                <Rows id={id} rows={dataRows({ state, input })} isChanged={isChanged} version={version} empty="empty" />
            </span>
        )
    },
}
