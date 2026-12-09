import type { CircuitDesign } from '#src/sim/types.ts'
import { ALU_OP } from '#src/sim/shared/aluOps.ts'

/*
          ┌──────── four (4) ────────┐
          │                          ▼
pc ──┬──► pcAdd (pc + 4) ───────► mux.a
     │                               mux ──► pc.d
     └──► alu (pc + eight) ──────► mux.b
            ▲      ▲                 ▲
          eight  aluOp (4-bit)      control.sel (1-bit switch)

The mux select comes from a SwitchBank, so it can be flipped while stepping: 0 counts
by 4, 1 counts by 8.
*/
export const stub: CircuitDesign = {
    version: 1,
    components: [
        { id: 'pc',    type: 'Register' },
        { id: 'four',  type: 'Constant', params: { value: 4 } },
        { id: 'eight', type: 'Constant', params: { value: 8 } },
        { id: 'aluOp', type: 'Constant', params: { value: ALU_OP.add, width: 4 } },
        { id: 'control', type: 'SwitchBank', params: { signals: { sel: 1 } } },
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
        { from: 'aluOp.out', to: 'alu.op' },
        // choose between them and loop back into the PC
        { from: 'pcAdd.sum', to: 'mux.a' },
        { from: 'alu.out',   to: 'mux.b' },
        { from: 'control.sel', to: 'mux.sel' },
        { from: 'mux.out',   to: 'pc.d' },
    ],
    layout: {
        nodes: {
            pc:    { id: 'pc',    x: -144, y: 224, rotation: 0 },
            four:  { id: 'four',  x: 256,  y: 224, rotation: 0 },
            eight: { id: 'eight', x: -16,  y: 320, rotation: 0 },
            aluOp: { id: 'aluOp', x: 0,    y: 400, rotation: 0 },
            control: { id: 'control', x: 448, y: 32,  rotation: 0 },
            pcAdd: { id: 'pcAdd', x: 224,  y: 144, rotation: 0 },
            alu:   { id: 'alu',   x: 176,  y: 304, rotation: 0 },
            mux:   { id: 'mux',   x: 480,  y: 240, rotation: 0 },
        },
    },
}
