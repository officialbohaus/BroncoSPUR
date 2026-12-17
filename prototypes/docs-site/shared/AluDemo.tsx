// PROTOTYPE (#114): a live piece of the datapath inside a docs page. It runs the app's own
// ALU (src/sim/components/Arithmetic/Alu.ts), not a copy, so the page can't drift from the code.
import { useState } from 'react'
import makeAlu from '../../../src/sim/components/Arithmetic/Alu.ts'
import { ALU_OP } from '../../../src/sim/shared/aluOps.ts'

const alu = makeAlu({ width: 32 })
const OPS = Object.entries(ALU_OP) as [string, number][]
const hex = (n: number) => '0x' + (n >>> 0).toString(16).padStart(8, '0')

export default function AluDemo() {
    const [a, setA] = useState(7)
    const [b, setB] = useState(5)
    const [op, setOp] = useState<number>(ALU_OP.sub)
    let result: { out: number, zero: number } | null = null
    let error = ''
    try { result = alu.evaluate({ a: a >>> 0, b: b >>> 0, op }) as { out: number, zero: number } } catch (e) { error = String(e) }

    const box: React.CSSProperties = { border: '1px solid #8884', borderRadius: 10, padding: 16, display: 'grid', gap: 10, maxWidth: 460, fontFamily: 'system-ui, sans-serif' }
    const row: React.CSSProperties = { display: 'flex', gap: 8, alignItems: 'center' }
    const num: React.CSSProperties = { width: 120, padding: 4, font: 'inherit' }
    return (
        <div style={box}>
            <div style={row}><label style={{ width: 40 }}>a</label><input style={num} type="number" value={a} onChange={(e) => setA(Number(e.target.value))} /><code>{hex(a)}</code></div>
            <div style={row}><label style={{ width: 40 }}>b</label><input style={num} type="number" value={b} onChange={(e) => setB(Number(e.target.value))} /><code>{hex(b)}</code></div>
            <div style={row}>
                <label style={{ width: 40 }}>op</label>
                {OPS.map(([name, code]) => (
                    <button key={name} onClick={() => setOp(code)} style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #8886', background: op === code ? '#3b82f6' : 'transparent', color: op === code ? 'white' : 'inherit', cursor: 'pointer' }}>
                        {name}
                    </button>
                ))}
            </div>
            <div style={{ ...row, fontSize: 18 }}>
                {result ? <>out = <code>{hex(result.out)}</code> ({result.out | 0}) · zero = <code>{result.zero}</code></> : <span style={{ color: 'crimson' }}>{error}</span>}
            </div>
        </div>
    )
}
