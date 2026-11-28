import { trunc, toSigned } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// How component factories work (params objects, defaults, the ComponentDef
// fields): docs/BroncoSPUR/Concepts/Components.md

// myAdder = new adder()




/*

myObj = { a:1, b:2, c:3 }

function myFunc(a=0): { 1 - a == 1 }


myFunc();





public Adder(int width) {
    this.inputs = new PortList()
    inputs.add(new Port('a', width=32))
    input.add(new Port('b', width=32))
} 

 addrFac => JSON OBJ

myAddr = {
    inputs: {
    
    },
    outputs: {
    
    },
    ...
    evaluate: ({ a, b }) => { sum: ___, }
}

*/



export const adder = ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'a', width}, {name: 'b', width }],
    outputs: [{ name: 'sum', width }],
    combInputs: ['a', 'b'],
    evaluate: ({ a, b }) => ({ sum: trunc(a + b, width)})
})



export const constant = ({ value = 0, width = 32 } = {}): ComponentDef => ({
    inputs: [],
    outputs: [{ name: 'out', width }],
    combInputs: [],
    evaluate: () => ({ out: trunc(value, width) })
})

export const register = ({width = 32, initial = 0} = {}): ComponentDef<number> => ({
    inputs: [{ name: 'd', width}],
    outputs: [{ name: 'q', width}],
    combInputs: [],
    initState: () => initial,
    evaluate: (_in, state) => ({ q: state }),
    clock: ({ d }) => d,
})

export const mux2 = ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'a', width}, {name: 'b', width}, {name: 'sel', width: 1}],
    outputs: [{ name: 'out', width}],
    combInputs: ['a', 'b', 'sel'],
    evaluate: ({a, b, sel}) => ({out: sel ? b : a })
})

// P&H 4-bit ALU-control codes (see docs/BroncoSPUR/Decisions/Abstraction Level.md).
export type AluOpName = 'and' | 'or' | 'add' | 'sub' | 'slt'

export const ALU_OP: Record<AluOpName, number> = {
    and: 0b0000,
    or:  0b0001,
    add: 0b0010,
    sub: 0b0110,
    slt: 0b0111,
}

// op code -> operation. `width` is needed for slt, which compares as signed.
const ALU_FN: Record<number, (a: number, b: number, width: number) => number> = {
    [ALU_OP.and]: (a, b) => a & b,
    [ALU_OP.or]:  (a, b) => a | b,
    [ALU_OP.add]: (a, b) => a + b,
    [ALU_OP.sub]: (a, b) => a - b,
    [ALU_OP.slt]: (a, b, w) => toSigned(a, w) < toSigned(b, w) ? 1 : 0,
}

export const alu = ({ width = 32 } = {}): ComponentDef => ({
    inputs: [{ name: 'a', width }, { name: 'b', width }, { name: 'op', width: 4 }],
    outputs: [{ name: 'out', width }, { name: 'zero', width: 1 }],
    combInputs: ['a', 'b', 'op'],
    evaluate: ({ a, b, op }) => {
        const fn = ALU_FN[op]
        if (!fn) throw new Error(`Alu: unknown op 0b${op.toString(2).padStart(4, '0')}`)
        const out = trunc(fn(a, b, width), width)
        return { out, zero: out === 0 ? 1 : 0 }
    },
})
