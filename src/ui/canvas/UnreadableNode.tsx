import { Handle, Position, type NodeProps } from '@xyflow/react'
import { portOffset, portPitch, snapSpan } from './portGrid.ts'
import { nameOf } from '#src/session/document.ts'
import { useCircuit } from '../workbench/SessionContext.ts'
import type { UnreadableNode as UnreadableNodeType } from './toFlow.ts'
import { cx } from '../shared/cx.ts'

/** The least distance between two wires' ends, in canvas px, as on a pill. */
const GAP = 20

/**
 * A component that can't be read (its type is unknown, or its params are wrong), as a dashed
 * box: `zz: Nope?`. Its real ports aren't known, so it has a bare handle for each port its
 * wires name: the ones they run into on the left, the ones they start from on the right.
 */
export function UnreadableNode({ data, selected }: NodeProps<UnreadableNodeType>) {
    const { id, type, inputs, outputs } = data
    const name = nameOf(useCircuit(), id)
    const span = (names: string[]) => names.length * portPitch(names.length, GAP)
    const height = snapSpan(Math.max(32, span(inputs), span(outputs)))
    const handles = (kind: 'source' | 'target', names: string[]) => names.map((name, i) => (
        // The key has the kind in it, because a faulty circuit can use one name for both.
        <Handle key={`${kind} ${name}`} id={name} type={kind} position={kind === 'target' ? Position.Left : Position.Right}
            isConnectable={false} style={{ top: height / 2 + portOffset(i, names.length, portPitch(names.length, GAP)) }} />
    ))
    return (
        <div className={cx('node node-pill node-unreadable', selected && 'node-selected')} style={{ height }}
            title={`“${name}” can’t be read: the list of problems says why.`}>
            {handles('target', inputs)}
            {handles('source', outputs)}
            <span className="node-title">{name}: {type}?</span>
        </div>
    )
}
