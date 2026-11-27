import * as c from "./components/basic";
import * as g from "./components/gates";
import type { ComponentDef } from "./types";

export const library: Record<string, (params?: any) => ComponentDef> = {
    Adder: c.adder,
    Constant: c.constant,
    Register: c.register,
    Mux2: c.mux2,
    Alu: c.alu,

    And: g.and,
    Or: g.or,
    Xor: g.xor,
    Nand: g.nand,
    Nor: g.nor,
    Xnor: g.xnor,
    Not: g.not,
}
