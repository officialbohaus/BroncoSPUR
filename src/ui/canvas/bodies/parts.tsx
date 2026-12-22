// Small pieces the drawn bodies share. They live apart from the bodies themselves so each
// file exports only components (fast refresh needs that), and bodies.css styles them.
import type { ReactNode } from 'react'
import { formatValue } from '../../shared/format.ts'
import { stateKey } from '#src/session/changes.ts'
import type { BodyProps } from './types.ts'
import { cx } from '../../shared/cx.ts'

const hex = (v: number) => formatValue(v, 32, 'hex')

/** One entry shown in a memory's body: a register or an address, and its value. */
export type Row = {
    key: number
    label: string
    value: number
    /** read this cycle (neutral), read under a control signal (amber), or about to be written (amber) */
    mark?: 'read' | 'read-ctl' | 'write' | 'idle'
    incoming?: number
    note?: string
    title?: string
}

/** The component's name, written inside a drawn shape. */
export function NodeName({ name }: { name: string }) {
    return <span className="body-id">{name}</span>
}

/** A cell's value. When it changed on the last step it flashes lime, keyed by version so the flash replays. */
export function Value({ changed, version, children }: { changed: boolean; version: number; children: ReactNode }) {
    return <span key={changed ? `flash${version}` : 'v'} className={cx('body-cell-value', changed && 'body-flash')}>{children}</span>
}

/** A memory body's heading: the component's name, then the type name, muted. */
export function Title({ title, name }: { title: string; name: string }) {
    return <span className="node-title">{name} <span className="body-muted">{title}</span></span>
}

/** Rows as divided cells (key | value), with an incoming value or a note after each; `empty` when there are none. */
export function Rows({ id, rows, isChanged, version, empty }: { id: string; rows: Row[]; isChanged: BodyProps['isChanged']; version: number; empty?: string }) {
    if (rows.length === 0) return <span className="body-muted">{empty}</span>
    return (
        <span className="body-rows">
            {rows.map(r => (
                <span key={r.key} className="body-row" title={r.title}>
                    <span className={cx('body-cell', r.mark && `body-cell-${r.mark}`)}>
                        <span className="body-cell-key">{r.label}</span>
                        <Value changed={isChanged(stateKey(id, r.key))} version={version}>{hex(r.value)}</Value>
                    </span>
                    {r.incoming !== undefined && <span className="body-incoming">← {hex(r.incoming)}</span>}
                    {r.note && <span className="body-note">{r.note}</span>}
                </span>
            ))}
        </span>
    )
}
