import { trunc } from "#src/sim/bits.ts"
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

// ALU operation encoding. Placeholder: being replaced by the P&H 4-bit
// ALU-control codes (see docs/BroncoSPUR/Decisions/Abstraction Level.md).
export type funcType = "add" | "sub" | "and" | "or"
export type funcBits = 0b000 | 0b001 | 0b010 | 0b011

export const FUNC: Record<funcType, (a: number, b: number) => number> = {
    add: (a, b) => a + b,
    sub: (a, b) => a - b,
    and: (a, b) => a & b,
     or: (a, b) => a | b,
}

export const BITS_FUNC: Record<funcBits, funcType> = {
    0b000: 'add',
    0b001: 'sub',
    0b010: 'and',
    0b011: 'or',
}

export const FUNC_BITS: Record<funcType, funcBits> = {
    add: 0b000,
    sub: 0b001,
    mod: 0b010,
}

export const alu = ({ width = 32} = {}): ComponentDef => ({
    inputs: [{ name: 'a', width}, {name: 'b', width}, {name: 'func', width: 3}],
    outputs: [{name: 'out', width}, {name: 'zero', width}],
    combInputs: [ 'a', 'b', 'func' ],
    evaluate: ({a, b, func}) => ({ out: aluLogic(a, b, func) })
})

function aluLogic(a: number, b: number, fBits: number): number {
    if (!(fBits in BITS_FUNC)) { throw new Error(`Unrecognized functions bits: ${fBits}`) }
    const op = BITS_FUNC[fBits as funcBits]
    return FUNC[op](a, b)
}
