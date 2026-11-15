import { BITS_FUNC, FUNC, trunc } from "#src/sim/bits.ts"
import type { funcBits } from "#src/sim/bits.ts"
import type { ComponentDef } from "#src/sim/types.ts"

// { width = 32 } = {} is for when an options object isn't provided.
// adders are constructed from library by library[type](params).
// components are stored in JSON, for example:
//  { id: 'add', type: 'Adder', params: { width: 16 } }
// however, params is optional. As such, constructing an adder
// from JSON without a params property would crash-- adder expects
// an object to be passed. This params prop would be destructured 
// to pull out the width-- if no params object is provided, we can't
// destructure it even with a default value. That is, we'd have to call:
//  adder({})
// passing in an empty object, just to be able to use the default value.
// So to make it simpler, we by default provide an empty default object! allowing:
//  adder()
export const adder = ({ width = 32} = {}): ComponentDef => ({
    inputs: [{ name: 'a', width}, {name: 'b', width }],
    outputs: [{ name: 'sum', width }],
    combInputs: ['a', 'b'],
    evaluate: ({ a, b }) => ({ sum: trunc(a + b, width)})
})

/*
    Field explanations

export const comp = ({ width = 32, options = 0, initial = 1} = {}): ComponentDef => ({
    Each component definition here describes the internal logic of any later instantiated component.
    It is comparable to a class in Java, whereas these are like the class constructors.
    We export a factory method here, which takes a "parameters" object, and returns our defined ComponentDef.
    This can get a bit confusing-- we essentially have two levels of parameters here.
    
    The first level is just the object our factory method takes. For example, see the long form usage below:

        const params = { width: 16, initState: 0, k: true }
        const component = comp(params)

    The 'params' object holds the arguments we wish to specify for our component. But the internal arguments
    it holds match parameters on methods defined for the component-- not for the factory method. With this
    in mind, we could consider our factory method to have a simpler signature:

        export const comp = (args) => ({ ... })
    
    Now you may be asking, "why do we package the arguments inside an object? why not define them individually?"
    To answer that, we must consider the process by which we instantiate components.

    Succinctly, component logic is defined by the factory methods here. However, the JS objects returned by these
    factories only define what should happen internally-- we require more context and support to actually create
    components that inter-operate to form a circuit. The rest of that context is fulfilled by both ComponentInstance
    and Simulator. 

    The ComponentInstance uniquely identifies a component beyond just its type. Imagine two registers in a circuit--
    the internal logic for both is identical (the ComponentDefs), but the implementation of them in the circuit is not.
    Imagine if every register in a circuit updated whenever one of them did, or all held the same value-- having multiple
    isn't much more useful than having one in this case... This is what ComponentInstance solves-- it wraps our logic
    in a unique id. It also defines the ports that feed the internal logic.

    To maintain the portability of circuits, the ComponentInstances are also JSON objects. Quite simply,
    they contain the id, type, and a nested JSON object providing any arguments for our ComponentDef.
    Importantly, they don't contain a ComponentDef. They carry a string that must match a key in the 'library'
    object. This is how the factory methods and the ComponentInstances will combine in our final step:

    The Simulator takes a Circuit object, which important takes an array of ComponentInstances, and an array
    of Wires. The Simulator object holds several Maps that store the states and values of the ComponentInstances.
    In fact, the ComponentInstances don't hold any state or value in themselves. The same Circuit and contained
    ComponentInstance objects can be used in multiple, concurrent simulators without bleeding data through them.
    This paints the picture: the Circuit, Wires, ComponentInstances, and ComponentDefs-- they're all just strictly
    formatted JSON objects. It takes a Simulator to give them life. 
    The ComponentInstance[] array in the Circuit's 'components' field is iterated over to instantiate each component.
    The simulator finds the factory method mapped to by the 'type' field, and calls that method. To that call,
    it provides the 'parameters' JSON object. 
    
    Long story short, it we didn't bundle the parameters in an object, we would have to code for an infinite
    variety of possible parameters for future ComponentDefs. Instead, we just haphazardly throw the JSON object
    to the factory method. 

    This works, but we can't guarantee the params object will contain the needed fields until runtime. To get around
    this, we utilize JS's approach to defining default values for JSON object fields:

        const comp = ({ width = 32, options = 0, initial = 1})

    This does two things: 
    1. It defines the parameters we wish to use in the ComponentDef methods to be defined
    2. It provides default values for each parameter, should the received JSON object lack them.

    With this, we can define the arguments we wish to alter from the default, and ignore the rest.
    For example, if I wanted the component to accept 16 bit inputs instead of 32:

        const myComp = comp({ width = 16})
        // returns a comp ComponentDef with width = 16, options = 0, and initial = 1.

    We take this one step further and define a default value for the params object itself!

        const comp = ({ width = 32, ... } = {}) => ({ ... })

    This actually allows us to forego providing a params object entirely, if we just want the purely 
    default component!

        const comp() 
        // returns a default comp ComponentDef  

 inputs: [{ name: ___, width: ___ }]
outputs: [{ name: ___, width: ___ }]

    The next section of our ComponentDef defines the names of our component's I/O ports, and their bit width.
    Note that any parameter destructured in the 'params' object can be used here. If I wanted to make a 
    component with ports of varying bit widths, I could do something like:

        const comp = ({ w1 = 32, w2 = 16 } = {}) = ({
            inputs = [{name: in1, w1}, {name: in2, w2}]
            ...
    
    This would define two input ports, in1 and in2, of bitwidths specified. 
    input ports can be used as arguments for the evaluation logic, defined later on. This is
    their major functionality.

initState?: () => S

    The state, generic as type S, is some JS value that persists between cycles. This property defines
    what that initial state should be. If a component does not manage state, or does not need an
    initial state, this property can be ommited. For more information on state, see below.

clock?(inputs: Values, state: S): S

    The clock method defines what should happen on the simulated "clock edge." It can use current inputs
    and state to determine what the state should be after this step. 

evaluate(inputs: Values, state: S): Values

    Similar to clock, evaluate has access to current inputs and current state of the component. Evalute
    determines what should be output from the components output ports. The evaluate method should return
    an object that matches the names of the output ports, and the values they should be. 


    


inputs: [{ name: 'in1', width }], // define input ports
    outputs: [{ name: 'out1', width }], // define output ports
    combInputs: [], // specify input ports which can affect output on same cycle
    evaluate: (in1) => ({ out1: fn() })// simple arithmetic of function call that returns numeric value.
        // has access to any input ports and state defined for component as parameters, and should
        // return an object with the output ports as keys, with numeric values as their values.
    initState: () => initial, 
})



*/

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


export const alu = ({ width = 32} = {}): ComponentDef => ({
    inputs: [{ name: 'a', width}, {name: 'b', width}, {name: 'func', width: 3}],
    outputs: [{ name: 'out', width}],
    combInputs: [ 'a', 'b', 'func' ],
    evaluate: ({a, b, func}) => ({ out: aluLogic(a, b, func) })
})

function aluLogic(a: number, b: number, fBits: number): number {
    if (!(fBits in BITS_FUNC)) { throw new Error(`Unrecognized functions bits: ${fBits}`) }
    const op = BITS_FUNC[fBits as funcBits]
    return FUNC[op](a, b)
}