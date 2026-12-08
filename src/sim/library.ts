import * as c from "./components/basic";
import * as ctl from "./components/control";
import * as g from "./components/gates";
import * as m from "./components/memory";
import * as w from "./components/wiring";
import type { ComponentDef, Port } from "./types";

export const library: Record<string, (params?: any) => ComponentDef> = {
    Adder: c.adder,
    Constant: c.constant,
    Register: c.register,
    Mux2: c.mux2,
    Alu: c.alu,
    InstrMem: m.instrMem,
    Slice: w.slice,
    SignExtend: w.signExtend,
    ShiftLeft2: w.shiftLeft2,
    RegFile: m.regFile,
    DataMem: m.dataMem,
    Control: ctl.control,
    AluControl: ctl.aluControl,
    SwitchBank: ctl.switchBank,

    And: g.and,
    Or: g.or,
    Xor: g.xor,
    Nand: g.nand,
    Nor: g.nor,
    Xnor: g.xnor,
    Not: g.not,
}

/**
 * The ports of a component type, read from its library definition, so ports are
 * only ever defined in one place. Params matter: e.g. `describe("Constant", { width: 3 })`
 * reports a 3-bit output.
 * @throws if `type` isn't in the library
 */
export function describe(type: string, params?: Record<string, any>): { inputs: Port[]; outputs: Port[] } {
    const factory = library[type]
    if (!factory) throw new Error(`Unknown component type: ${type}`)
    const def = factory(params)
    return {
        inputs: def.inputs.map(p => ({ ...p })),
        outputs: def.outputs.map(p => ({ ...p })),
    }
}

/** Every valid component `type`. */
export const libraryTypes = (): string[] => Object.keys(library)
