import { tryDescribe } from '#src/sim/checkCircuit.ts'
import { REG_NAMES } from '#src/sim/tools/disassembler.ts'
import type { Port } from '#src/sim/types.ts'
import { formatValue, NO_VALUE } from '../shared/format.ts'
import { driverOf } from '#src/session/program.ts'
import { useCycle, useFormats, useCircuit } from '../workbench/SessionContext.ts'
import { visualFor } from '../canvas/registry.ts'
import { cx } from '../shared/cx.ts'

const hex32 = (v: number) => formatValue(v, 32, 'hex')

/** The selected node's name and type (and its id, when it has a name), every port's value, and its state if it has any. */
export function Inspector({ selected }: { selected: string | null }) {
    const circuit = useCircuit()
    const { cycle, changed } = useCycle()
    const { formatOf, cycleFormat } = useFormats()
    const component = selected ? circuit.components.find(c => c.id === selected) : undefined
    if (!component) return <p className="panel-empty">Select a component on the canvas.</p>

    // Problems and port names go by the id, so a named component shows that too.
    const idNote = component.name !== undefined && ` · id ${component.id}`
    const ports = tryDescribe(component)
    if (!ports) return (
        <div className="inspector">
            <div className="inspector-head">
                <span className="inspector-title">{component.name ?? component.id}</span>
                <span className="inspector-id">{component.type}?{idNote}</span>
            </div>
            <p className="panel-empty">This component can’t be read. The list of problems says why.</p>
        </div>
    )
    const { inputs, outputs } = ports

    const state = cycle?.inspect(component.id)
    const input = (port: string) => cycle?.input(`${component.id}.${port}`)

    // `source` is the output whose format and changed state the row shows: an input's driver, or the output itself.
    const row = (p: Port, source: string | undefined, value: number | undefined) => {
        const format = source ? formatOf(source, p.width) : undefined
        return (
            <tr key={p.name}>
                <th>{p.name}<span className="port-width">{p.width}</span></th>
                <td>
                    {source && format && value !== undefined
                        ? <button className={cx('value-button', changed.has(source) && 'changed')} disabled={p.width === 1}
                            title={p.width > 1 ? `${source} — change format` : source}
                            onClick={() => cycleFormat(source, p.width)}>
                            {formatValue(value, p.width, format)}
                          </button>
                        : <span className="muted">{source ? NO_VALUE : 'unconnected'}</span>}
                </td>
            </tr>
        )
    }

    return (
        <div className="inspector">
            <div className="inspector-head">
                <span className="inspector-title">{component.name ?? component.id}</span>
                <span className="inspector-id">{visualFor(component.type).title}{idNote}</span>
            </div>
            <table className="value-table">
                <tbody>
                    {inputs.length > 0 && <tr className="table-group"><td colSpan={2}>Inputs</td></tr>}
                    {inputs.map(p => row(p, driverOf(circuit, `${component.id}.${p.name}`), input(p.name)))}
                    {outputs.length > 0 && <tr className="table-group"><td colSpan={2}>Outputs</td></tr>}
                    {outputs.map(p => row(p, `${component.id}.${p.name}`, cycle?.get(`${component.id}.${p.name}`)))}
                </tbody>
            </table>
            {component.type === 'RegFile' && Array.isArray(state)
                ? <RegsInUse regs={state} read={[input('readReg1'), input('readReg2')]}
                    write={input('regWrite') === 1 ? input('writeReg') : undefined} />
                : state !== undefined && <State state={state} />}
        </div>
    )
}

/**
 * For a RegFile, only the registers the current instruction reads or writes
 * (Decisions/UI, "Left panel"). The full list is in the Registers section.
 */
function RegsInUse({ regs, read, write }: { regs: number[]; read: (number | undefined)[]; write: number | undefined }) {
    const rows: [string, number][] = [
        ...[...new Set(read)].filter(r => r !== undefined).map(r => [`read ${REG_NAMES[r]}`, r] as [string, number]),
        ...(write !== undefined ? [[`write ${REG_NAMES[write]}`, write] as [string, number]] : []),
    ]
    return (
        <table className="value-table">
            <tbody>
                <tr className="table-group"><td colSpan={2}>Registers in use</td></tr>
                {rows.map(([label, r]) => <tr key={label}><th>{label}</th><td>{hex32(regs[r])}</td></tr>)}
            </tbody>
        </table>
    )
}

/**
 * A component's state as a table, in hex: a number (a Register), a Map of address to
 * word (memory, by address), or an array (`$0`…). Anything else is shown as JSON.
 */
function State({ state }: { state: unknown }) {
    let rows: [string, string][]
    if (typeof state === 'number') rows = [['value', hex32(state)]]
    else if (state instanceof Map) rows = [...state].sort(([a], [b]) => a - b).map(([a, w]) => [hex32(a), hex32(w)])
    else if (Array.isArray(state)) rows = state.map((v, i) => [`$${i}`, hex32(v)])
    else rows = [['state', JSON.stringify(state)]]

    return (
        <table className="value-table">
            <tbody>
                <tr className="table-group"><td colSpan={2}>State</td></tr>
                {rows.length === 0
                    ? <tr><td colSpan={2} className="muted">empty</td></tr>
                    : rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}
            </tbody>
        </table>
    )
}
