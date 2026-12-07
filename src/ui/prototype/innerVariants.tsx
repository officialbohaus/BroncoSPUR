/* eslint-disable react-refresh/only-export-components -- prototype: bodies and their table live together */
// PROTOTYPE: internal layouts for RegFile, InstrMem, DataMem and ALU (?inner=0|A|B).
// The question: how to use the space inside these components, which today hold their
// ports in outer columns, apart from the rows they belong to, and repeat values the
// chips already show.
//   A  Aligned chips: chips stay outside, but each port sits on the row its data
//      belongs to, and the body stops repeating chip values.
//   B  Pins, values inside: no side chips. Small labelled pins, and every value shown
//      once, in the body, on its pin's row.
// Rows sit on the 16px grid (ports must), so wires into them run straight.
// Throw away with the variants once one is chosen.
import type { ReactNode } from 'react'
import { ALU_OP } from '#src/sim/components/basic.ts'
import { disassemble, disassembleTokens, REG_NAMES } from '#src/sim/tools/disassembler.ts'
import { stateKey } from '../changes.ts'
import { formatAddress } from '../format.ts'
import { InstrTokens } from '../InstrTokens.tsx'
import type { BodyProps, Proto } from './controlVisuals.tsx'
import { dataRows, regRows } from './memoryBodies.tsx'
import './innerVariants.css'

export const INNER_VARIANTS = [
    { key: '0', name: 'Current layout' },
    { key: 'A', name: 'Aligned chips: each port on the row its data belongs to' },
    { key: 'B', name: 'Pins, values inside: every value once, in the body' },
]

/** Short hex (Q4): `0x3`, `0x2009_0003`. */
const short = (v: number) => {
    const d = (v >>> 0).toString(16).toUpperCase()
    return `0x${d.length > 4 ? `${d.slice(0, -4)}_${d.slice(-4)}` : d}`
}

const OPS: Record<number, { glyph: string; name: string }> = {
    [ALU_OP.and]: { glyph: '&', name: 'and' }, [ALU_OP.or]: { glyph: '|', name: 'or' },
    [ALU_OP.add]: { glyph: '+', name: 'add' }, [ALU_OP.sub]: { glyph: '−', name: 'sub' },
    [ALU_OP.slt]: { glyph: '<', name: 'slt' },
}

// ---------- shared pieces ----------

/** Everything is placed absolutely, by y from the node's top, to line up with the ports. */
function Layer({ children }: { children: ReactNode }) {
    return <span className="iv-layer">{children}</span>
}

/** One row centred on `y`, between `left` and `right` px in from the node's edges. */
function Row({ y, left, right, className, children, title }: {
    y: number; left: number; right: number; className?: string; children: ReactNode; title?: string
}) {
    return <span className={`iv-row${className ? ` ${className}` : ''}`} style={{ top: y, left, right }} title={title}>{children}</span>
}

function Head({ id, title, left, center }: { id: string; title: string; left: number; center?: boolean }) {
    return (
        <span className={`iv-head${center ? ' iv-head-center' : ''}`} style={center ? undefined : { left }}>
            {id} <span className="iv-head-title">{title}</span>
        </span>
    )
}

/** A value that flashes lime when it changed on the last clock edge. */
function Val({ v, changed, version, className }: { v: string; changed: boolean; version: number; className?: string }) {
    return <span key={changed ? `flash${version}` : 'v'} className={`iv-val${className ? ` ${className}` : ''}${changed ? ' pv-flash' : ''}`}>{v}</span>
}

/** A pin's name, just inside the node's edge (variant B). */
const Pin = ({ name, right }: { name: string; right?: boolean }) =>
    <span className={`iv-pin${right ? ' iv-pin-right' : ''}`}>{name}</span>

const markClass = (mark: string | undefined) =>
    mark === 'write' || mark === 'read-ctl' ? 'iv-amber' : mark === 'read' ? 'iv-on' : 'iv-off'

// ---------- RegFile ----------

function regBody(variant: 'A' | 'B') {
    const ys = variant === 'A' ? [32, 64, 96, 128] : [32, 48, 64, 80]
    return function Body({ id, state, input, isActive, isChanged, version, box }: BodyProps) {
        const rows = regRows({ id, state, input, isActive })
        const regWrite = input('regWrite') === 1
        const writeData = input('writeData')
        const [l, r] = variant === 'A' ? [box.padLeft + 6, box.padRight + 6] : [6, 6]
        const outs = ['readData1', 'readData2']
        return (
            <Layer>
                <Head id={id} title="Registers" left={8} />
                {rows.map((row, i) => (
                    <Row key={row.tag} y={ys[i]} left={l} right={r} className={markClass(row.mark)}>
                        {variant === 'B' && <Pin name={['readReg1', 'readReg2', 'writeReg'][i]} />}
                        {variant === 'A' && <span className="iv-tag">{row.tag}</span>}
                        <span className="iv-num">{row.r ?? '–'}</span>
                        <span className="iv-name">{row.r === undefined ? '' : REG_NAMES[row.r]}</span>
                        {/* A: read values are on the readData chips beside these rows */}
                        {(variant === 'B' || i === 2) && row.value !== undefined &&
                            <Val v={short(row.value)} changed={isChanged(stateKey(id, row.r!))} version={version} />}
                        {variant === 'B' && i < 2 && <Pin name={outs[i]} right />}
                    </Row>
                ))}
                <Row y={ys[3]} left={l} right={r} className={regWrite ? 'iv-amber' : 'iv-off'}>
                    {variant === 'B' && <Pin name="writeData" />}
                    <span className="iv-note">{regWrite
                        ? `← ${writeData === undefined ? '—' : short(writeData)} on the clock edge${rows[2].r === 0 ? ' (ignored)' : ''}`
                        : 'no write (RegWrite 0)'}</span>
                </Row>
            </Layer>
        )
    }
}

const regFileA: Proto = {
    size: { w: 144, h: 0 }, fixedHeight: 144,
    portYs: { readReg1: 32, readData1: 32, readReg2: 64, readData2: 64, writeReg: 96, writeData: 128 },
    Body: regBody('A'),
}
const regFileB: Proto = {
    size: { w: 224, h: 0 }, fixedHeight: 96, bareSides: ['left', 'right'], padX: 0,
    portYs: { readReg1: 32, readData1: 32, readReg2: 48, readData2: 48, writeReg: 64, writeData: 80 },
    Body: regBody('B'),
}

// ---------- InstrMem ----------
// The instruction at the PC on the addr/instr row, one before and two after.

function imemBody(variant: 'A' | 'B') {
    return function Body({ id, state, input, isChanged, version, box }: BodyProps) {
        const mem = (state as Map<number, number> | undefined) ?? new Map<number, number>()
        const pc = input('addr') ?? 0
        const [l, r] = variant === 'A' ? [box.padLeft + 6, box.padRight + 6] : [6, 6]
        return (
            <Layer>
                <Head id={id} title="Instruction memory" left={8} />
                {[-1, 0, 1, 2].map(k => {
                    const a = pc + 4 * k
                    const word = mem.get(a)
                    const here = k === 0
                    if (a < 0) return null
                    return (
                        <Row key={a} y={48 + 16 * k} left={l} right={r} className={here ? 'iv-on' : k === -1 || k === 2 ? 'iv-faint' : 'iv-off'}
                            title={word === undefined ? undefined : short(word)}>
                            {variant === 'B' && (here ? <Pin name="addr" /> : <span className="iv-pin-space" />)}
                            <span className="iv-addr">{formatAddress(a)}</span>
                            {variant === 'B' && word !== undefined &&
                                <Val v={short(word)} changed={isChanged(stateKey(id, a))} version={version} className="iv-word" />}
                            <span className="iv-instr">{word === undefined ? (here ? 'end of program' : '')
                                : here ? <InstrTokens tokens={disassembleTokens(word)} /> : disassemble(word)}</span>
                            {variant === 'B' && here && <Pin name="instr" right />}
                        </Row>
                    )
                })}
            </Layer>
        )
    }
}

const instrMemA: Proto = { size: { w: 152, h: 0 }, fixedHeight: 96, portYs: { addr: 48, instr: 48 }, Body: imemBody('A') }
const instrMemB: Proto = {
    size: { w: 320, h: 0 }, fixedHeight: 96, bareSides: ['left', 'right'], padX: 0,
    portYs: { addr: 48, instr: 48 }, Body: imemBody('B'),
}

// ---------- DataMem ----------
// The word at the address on the addr/readData row (amber while read or written), the
// incoming value on the writeData row, then the other stored words.

function dmemBody(variant: 'A' | 'B') {
    return function Body({ id, state, input, isChanged, version, box }: BodyProps) {
        const rows = dataRows({ state, input })
        const addr = input('addr') ?? 0
        const writing = input('memWrite') === 1
        const reading = input('memRead') === 1
        const at = rows.find(row => row.key === addr)
        const others = rows.filter(row => row !== at).slice(0, 2)
        const [l, r] = variant === 'A' ? [box.padLeft + 6, box.padRight + 6] : [6, 6]
        const wd = input('writeData')
        return (
            <Layer>
                <Head id={id} title="Data memory" left={8} />
                <Row y={32} left={l} right={r} className={writing || reading ? 'iv-amber' : 'iv-off'}>
                    {variant === 'B' && <Pin name="addr" />}
                    <span className="iv-addr">{formatAddress(addr)}</span>
                    {(variant === 'B' || !reading) &&
                        <Val v={at ? short(at.value) : '—'} changed={isChanged(stateKey(id, addr))} version={version} />}
                    {!writing && !reading && <span className="iv-note">not accessed</span>}
                    {variant === 'B' && <Pin name="readData" right />}
                </Row>
                <Row y={variant === 'A' ? 64 : 48} left={l} right={r} className={writing ? 'iv-amber' : 'iv-off'}>
                    {variant === 'B' && <Pin name="writeData" />}
                    <span className="iv-note">{writing ? `← ${wd === undefined ? '—' : short(wd)} on the clock edge` : 'no write'}</span>
                </Row>
                {others.map((row, i) => (
                    <Row key={row.key} y={(variant === 'A' ? 80 : 64) + 16 * i} left={l} right={r} className="iv-faint">
                        {variant === 'B' && <span className="iv-pin-space" />}
                        <span className="iv-addr">{row.label}</span>
                        <Val v={short(row.value)} changed={isChanged(stateKey(id, row.key))} version={version} />
                    </Row>
                ))}
            </Layer>
        )
    }
}

const dataMemA: Proto = {
    size: { w: 112, h: 0 }, fixedHeight: 112,
    portYs: { addr: 32, readData: 32, writeData: 64 }, Body: dmemBody('A'),
}
const dataMemB: Proto = {
    size: { w: 224, h: 0 }, fixedHeight: 96, bareSides: ['left', 'right'], padX: 0,
    portYs: { addr: 32, readData: 32, writeData: 48 }, Body: dmemBody('B'),
}

// ---------- ALU ----------
// The operation once, large, between the operands. The output side of the chevron runs
// from a quarter to three quarters of its height, so out and zero sit at 32 and 64.

function aluBody(variant: 'A' | 'B') {
    return function Body({ id, input, isActive, isChanged, version }: BodyProps) {
        const op = OPS[input('op') ?? -1]
        const a = input('a'), b = input('b')
        const outV = op && a !== undefined && b !== undefined ? aluResult(input('op')!, a, b) : undefined
        return (
            <Layer>
                <span className="pv-shape-bg" aria-hidden="true" />
                <span className="iv-head iv-head-center">{id}</span>
                <span className="iv-glyph">{op?.glyph ?? '?'}<span className="iv-glyph-name">{op?.name ?? 'op?'}</span></span>
                {variant === 'B' && <>
                    <Row y={32} left={6} right={6} className={`iv-tight ${isActive(`${id}.a`) ? 'iv-on' : 'iv-off'}`}>
                        <Pin name="a" /><span className="iv-val">{a === undefined ? '—' : short(a)}</span>
                    </Row>
                    <Row y={64} left={6} right={6} className={`iv-tight ${isActive(`${id}.b`) ? 'iv-on' : 'iv-off'}`}>
                        <Pin name="b" /><span className="iv-val">{b === undefined ? '—' : short(b)}</span>
                    </Row>
                    <Row y={32} left={6} right={6} className={`iv-right ${isActive(`${id}.out`) ? 'iv-on' : 'iv-off'}`}>
                        <Val v={outV === undefined ? '—' : short(outV)} changed={isChanged(`${id}.out`)} version={version} />
                        <Pin name="out" right />
                    </Row>
                    <Row y={64} left={6} right={6} className={`iv-right ${isActive(`${id}.zero`) ? 'iv-on' : 'iv-off'}`}>
                        <span className="iv-val">{outV === undefined ? '—' : outV === 0 ? 1 : 0}</span>
                        <Pin name="zero" right />
                    </Row>
                </>}
            </Layer>
        )
    }
}

function aluResult(op: number, a: number, b: number) {
    switch (op) {
        case ALU_OP.and: return (a & b) >>> 0
        case ALU_OP.or: return (a | b) >>> 0
        case ALU_OP.add: return (a + b) >>> 0
        case ALU_OP.sub: return (a - b) >>> 0
        case ALU_OP.slt: return (a | 0) < (b | 0) ? 1 : 0
        default: return 0
    }
}

const aluA: Proto = {
    size: { w: 56, h: 0 }, fixedHeight: 96, openInputs: true, className: 'pv-shape pv-shape-alu',
    portYs: { a: 32, b: 64, out: 32, zero: 64 }, Body: aluBody('A'),
}
const aluB: Proto = {
    size: { w: 152, h: 0 }, fixedHeight: 96, bareSides: ['left', 'right'], padX: 0, className: 'pv-shape pv-shape-alu iv-alu-bare',
    portYs: { a: 32, b: 64, out: 32, zero: 64 }, Body: aluBody('B'),
}

const TABLE: Record<string, Record<string, Proto>> = {
    A: { RegFile: regFileA, InstrMem: instrMemA, DataMem: dataMemA, Alu: aluA },
    B: { RegFile: regFileB, InstrMem: instrMemB, DataMem: dataMemB, Alu: aluB },
}

/** The internal-layout variant's drawing for a type, if the variant changes it. */
export const innerProtoFor = (type: string, variant: string): Proto | undefined => TABLE[variant]?.[type]
