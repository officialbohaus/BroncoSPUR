import type { CircuitFile } from '#src/sim/types.ts'
import { FUNC_BITS } from '#src/sim/components/basic.ts'

/*
          ┌──────── four (4) ────────┐
          │                          ▼
pc ──┬──► pcAdd (pc + 4) ───────► mux.a
     │                               mux ──► pc.d
     └──► alu (pc + eight) ──────► mux.b
            ▲      ▲                 ▲
          eight  aluOp (3-bit)      sel (1-bit)

*/
export const stub: CircuitFile = {
    version: 1,
    components: [
        { id: 'pc',    type: 'Register' },
        { id: 'four',  type: 'Constant', params: { value: 4 } },
        { id: 'eight', type: 'Constant', params: { value: 8 } },
        { id: 'aluOp', type: 'Constant', params: { value: FUNC_BITS.add, width: 3 } },
        { id: 'sel',   type: 'Constant', params: { value: 0, width: 1 } },
        { id: 'pcAdd', type: 'Adder' },
        { id: 'alu',   type: 'Alu' },
        { id: 'mux',   type: 'Mux2' },
    ],
    wires: [
        // next PC on the sel = 0 path: pc + 4
        { from: 'pc.q',      to: 'pcAdd.a' },
        { from: 'four.out',  to: 'pcAdd.b' },
        // next PC on the sel = 1 path: pc + 8 through the ALU
        { from: 'pc.q',      to: 'alu.a' },
        { from: 'eight.out', to: 'alu.b' },
        { from: 'aluOp.out', to: 'alu.func' },
        // choose between them and loop back into the PC
        { from: 'pcAdd.sum', to: 'mux.a' },
        { from: 'alu.out',   to: 'mux.b' },
        { from: 'sel.out',   to: 'mux.sel' },
        { from: 'mux.out',   to: 'pc.d' },
    ],
    layout: {
        nodes: {
            pc:    { id: 'pc',    x: 0,   y: 240, rotation: 0 },
            four:  { id: 'four',  x: 240, y: 0,   rotation: 0 },
            pcAdd: { id: 'pcAdd', x: 240, y: 160, rotation: 0 },
            eight: { id: 'eight', x: 0,   y: 440, rotation: 0 },
            alu:   { id: 'alu',   x: 240, y: 400, rotation: 0 },
            aluOp: { id: 'aluOp', x: 240, y: 560, rotation: 0 },
            sel:   { id: 'sel',   x: 480, y: 120, rotation: 0 },
            mux:   { id: 'mux',   x: 480, y: 280, rotation: 0 },
        },
    },
}