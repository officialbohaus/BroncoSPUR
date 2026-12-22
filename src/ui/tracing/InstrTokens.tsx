import { Fragment } from 'react'
import type { Token } from '#src/sim/tools/disassembler.ts'
import { hue, hueVars, tokenKey, useFieldLink } from './fieldLink.ts'
import { useHoverActions, useTracedFields } from '../workbench/SessionContext.ts'
import { cx } from '../shared/cx.ts'

/**
 * The current instruction's text, each field-backed token linked to the datapath:
 * hovering lights its trace on the canvas in the field's hue, clicking pins it (click
 * again to unpin). Several can be pinned at once.
 * A token is also lit while a wire, port or Slice on its trace is hovered.
 * `nodrag nopan` so it works inside a canvas node (the instruction memory's drum).
 */
export function InstrTokens({ tokens }: { tokens: Token[] }) {
    const { fieldPins } = useTracedFields()
    const { togglePin, setFieldHover } = useHoverActions()
    const link = useFieldLink()
    return <>{tokens.map((t, i) => {
        const key = tokenKey(t)
        if (!key) return <span key={i}>{t.text}</span>
        const pinned = fieldPins.includes(key)
        return (
            <span key={i} role="button" tabIndex={0} style={hueVars([key])} aria-pressed={pinned}
                className={cx('tok nodrag nopan', link.lit(key) && 'tok-lit', pinned && 'tok-pinned')}
                title={pinned ? `Unpin ${t.fields!.join(' + ')}` : `${t.fields!.join(' + ')}: click to pin its path`}
                onMouseEnter={() => setFieldHover(key)}
                onMouseLeave={() => setFieldHover(null)}
                onClick={e => { e.stopPropagation(); togglePin(key) }}
                onKeyDown={e => {
                    if (e.key !== 'Enter' && e.key !== ' ') return
                    e.preventDefault()
                    togglePin(key)
                }}>
                {t.text}
            </span>
        )
    })}</>
}

/**
 * The instruction word in hex (`0x8C0B_0000`), lit by the shown field traces. Fields
 * don't line up with hex digits (rs is bits 25–21), so each digit is coloured bit by
 * bit: a digit shared by two fields shows both hues, in proportion. A thin bar under
 * each digit marks exactly which of its four bits are lit.
 */
export function InstrHex({ word }: { word: number }) {
    const { bitKeys } = useFieldLink()
    const digits = (word >>> 0).toString(16).toUpperCase().padStart(8, '0')
    return (
        <span className="hex-word" aria-label={`0x${digits}`}>
            <span className="hex-prefix">0x</span>
            {[...digits].map((d, i) => {
                const nibble = 7 - i
                // Bits left to right, most significant first, as they're written.
                const bits = [3, 2, 1, 0].map(j => bitKeys[nibble * 4 + j])
                const lit = bits.some(k => k !== undefined)
                const color = (k: typeof bits[number]) => k ? hue(k) : 'var(--text-muted)'
                const gradient = `linear-gradient(90deg, ${bits.map((k, j) => `${color(k)} ${j * 25}% ${(j + 1) * 25}%`).join(', ')})`
                return (
                    <Fragment key={i}>
                        {i === 4 && <span className="hex-sep">_</span>}
                        <span className="hex-digit-wrap">
                            <span className={cx('hex-digit', lit && 'lit')} style={lit ? { backgroundImage: gradient } : undefined}>{d}</span>
                            <span className="hex-bits" aria-hidden>
                                {bits.map((k, j) => <span key={j} style={k ? { background: hue(k) } : undefined} />)}
                            </span>
                        </span>
                    </Fragment>
                )
            })}
        </span>
    )
}
