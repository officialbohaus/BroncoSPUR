import { BITS_FUNC, FUNC, trunc } from "#src/sim/bits.ts"
import type { funcBits } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

export const and = ({ width = 32, widthA = 0, widthB = 0 } = {}): ComponentDef => {
    const wA = widthA > 0 ? widthA : width
    const wB = widthB > 0 ? widthB : width
    // outWidth is the lowest  output
    const outWidth = Math.min(wA, wB)
    return {
    inputs: [{name: 'a', width: wA}, {name: 'b', width: wB}],
    outputs: [{name: 'out', width: outWidth}],
    combInputs: ['a', 'b'],
    evaluate: (a, b) => {
        if (typeof a === 'number' && typeof b === 'number') {
            return {out: trunc(a & b, outWidth)}
        }
        return {out: trunc(0, outWidth)}
        }
    }
}

export const not = ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{name: 'a', width: width}],
    outputs: [{name: 'q', width: width}],
    combInputs: ['a'],
    evaluate: (a) => ({ out: ~a })
})

export const or = ({ width = 32, widthA = 0, widthB = 0 } = {}): ComponentDef => {
    const wA = widthA > 0 ? widthA : width
    const wB = widthB > 0 ? widthB : width
    // outWidth is the greatest nonzero output
    const outWidth = Math.max(wA, wB)
    return {
    inputs: [{name: 'a', width: wA}, {name: 'b', width: wB}],
    outputs: [{name: 'out', width: outWidth}],
    combInputs: ['a', 'b'],
    evaluate: (a, b) => {
        if (typeof a === 'number' && typeof b === 'number') {
            return {out: trunc(a | b, outWidth)}
        }
        return {out: trunc(0, outWidth)}
        }
    }
}

export const nor = ({ width = 32, widthA = 0, widthB = 0 } = {}): ComponentDef => {
    const wA = widthA > 0 ? widthA : width
    const wB = widthB > 0 ? widthB : width
    // outWidth is the greatest nonzero output
    const outWidth = Math.max(wA, wB)
    return {
    inputs: [{name: 'a', width: wA}, {name: 'b', width: wB}],
    outputs: [{name: 'out', width: outWidth}],
    combInputs: ['a', 'b'],
    evaluate: (a, b) => {
        if (typeof a === 'number' && typeof b === 'number') {
            // nor = not (a | b)
            return {out: trunc(~(a | b), outWidth)}
        }
        return {out: trunc(0, outWidth)}
        }
    }
}

export const nand = ({ width = 32, widthA = 0, widthB = 0 } = {}): ComponentDef => {
    const wA = widthA > 0 ? widthA : width
    const wB = widthB > 0 ? widthB : width
    // outWidth is the greatest nonzero output
    const outWidth = Math.max(wA, wB)
    return {
    inputs: [{name: 'a', width: wA}, {name: 'b', width: wB}],
    outputs: [{name: 'out', width: outWidth}],
    combInputs: ['a', 'b'],
    evaluate: (a, b) => {
        if (typeof a === 'number' && typeof b === 'number') {
            // nand = not (a & b)
            return {out: trunc(~(a & b), outWidth)}
        }
        return {out: trunc(0, outWidth)}
        }
    }
}

export const xor = ({ width = 32, widthA = 0, widthB = 0 } = {}): ComponentDef => {
    const wA = widthA > 0 ? widthA : width
    const wB = widthB > 0 ? widthB : width
    // outWidth is the greatest nonzero output
    const outWidth = Math.max(wA, wB)
    return {
    inputs: [{name: 'a', width: wA}, {name: 'b', width: wB}],
    outputs: [{name: 'out', width: outWidth}],
    combInputs: ['a', 'b'],
    evaluate: (a, b) => {
        if (typeof a === 'number' && typeof b === 'number') {
            // xor = (a & ~b) | (~a & b)
            return {out: trunc((a & ~b) | (~a & b), outWidth)}
        }
        return {out: trunc(0, outWidth)}
        }
    }
}

export const xnor = ({ width = 32, widthA = 0, widthB = 0 } = {}): ComponentDef => {
    const wA = widthA > 0 ? widthA : width
    const wB = widthB > 0 ? widthB : width
    // outWidth is the greatest nonzero output
    const outWidth = Math.max(wA, wB)
    return {
    inputs: [{name: 'a', width: wA}, {name: 'b', width: wB}],
    outputs: [{name: 'out', width: outWidth}],
    combInputs: ['a', 'b'],
    evaluate: (a, b) => {
        if (typeof a === 'number' && typeof b === 'number') {
            // xnor = (~a & ~b) | (a & b)
            return {out: trunc((~a & ~b) | (a & b), outWidth)}
        }
        return {out: trunc(0, outWidth)}
        }
    }
}