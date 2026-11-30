import type { CircuitFile } from '#src/sim/types.ts'

/*
Single-cycle MIPS: P&H Figure 4.17 without the jump logic. Runs
add sub and or slt lw sw beq addi.

  pc ─► imem ─► opcode ─► control ─► (control wires, amber in the UI)
   │          ├ rs ─────► regs.readReg1
   │          ├ rt ─────► regs.readReg2, regDstMux.a
   │          ├ rd ─────► regDstMux.b ─► regs.writeReg
   │          ├ imm ────► signExt ─► aluSrcMux.b, shl2 ─► branchAdd.b
   │          └ funct ──► aluControl ─► alu.op
   │  regs ─► alu ─► dmem ─► memToRegMux ─► regs.writeData
   └► pcAdd (+4) ─► pcSrcMux.a, branchAdd.a
      branchAnd = Branch AND alu.zero ─► pcSrcMux.sel ─► pc.d
*/

const field = (id: string, hi: number, lo: number) => ({ id, type: 'Slice', params: { hi, lo } })

export const mips: CircuitFile = {
    version: 1,
    components: [
        // fetch
        { id: 'pc',    type: 'Register' },
        { id: 'four',  type: 'Constant', params: { value: 4 } },
        { id: 'pcAdd', type: 'Adder' },
        { id: 'imem',  type: 'InstrMem' },
        // instruction fields
        field('opcode', 31, 26),
        field('rs', 25, 21),
        field('rt', 20, 16),
        field('rd', 15, 11),
        field('imm', 15, 0),
        field('funct', 5, 0),
        // decode and register read
        { id: 'control',    type: 'Control' },
        { id: 'regDstMux',  type: 'Mux2', params: { width: 5 } },
        { id: 'regs',       type: 'RegFile' },
        { id: 'signExt',    type: 'SignExtend' },
        // execute
        { id: 'aluSrcMux',  type: 'Mux2' },
        { id: 'aluControl', type: 'AluControl' },
        { id: 'alu',        type: 'Alu' },
        // memory and write-back
        { id: 'dmem',        type: 'DataMem', params: { init: { 0x0: 8 } } },
        { id: 'memToRegMux', type: 'Mux2' },
        // branch
        { id: 'shl2',      type: 'ShiftLeft2' },
        { id: 'branchAdd', type: 'Adder' },
        { id: 'branchAnd', type: 'And', params: { width: 1 } },
        { id: 'pcSrcMux',  type: 'Mux2' },
    ],
    wires: [
        // fetch: pc + 4
        { from: 'pc.q',     to: 'imem.addr' },
        { from: 'pc.q',     to: 'pcAdd.a' },
        { from: 'four.out', to: 'pcAdd.b' },
        // split the instruction into fields
        { from: 'imem.instr', to: 'opcode.in' },
        { from: 'imem.instr', to: 'rs.in' },
        { from: 'imem.instr', to: 'rt.in' },
        { from: 'imem.instr', to: 'rd.in' },
        { from: 'imem.instr', to: 'imm.in' },
        { from: 'imem.instr', to: 'funct.in' },
        // main control
        { from: 'opcode.out', to: 'control.opcode' },
        // register file: rt or rd is the destination
        { from: 'rs.out',             to: 'regs.readReg1' },
        { from: 'rt.out',             to: 'regs.readReg2' },
        { from: 'rt.out',             to: 'regDstMux.a' },
        { from: 'rd.out',             to: 'regDstMux.b' },
        { from: 'control.RegDst',     to: 'regDstMux.sel' },
        { from: 'regDstMux.out',      to: 'regs.writeReg' },
        { from: 'memToRegMux.out',    to: 'regs.writeData' },
        { from: 'control.RegWrite',   to: 'regs.regWrite' },
        // immediate
        { from: 'imm.out', to: 'signExt.in' },
        // ALU: second operand is rt or the immediate
        { from: 'regs.readData2',   to: 'aluSrcMux.a' },
        { from: 'signExt.out',      to: 'aluSrcMux.b' },
        { from: 'control.ALUSrc',   to: 'aluSrcMux.sel' },
        { from: 'control.ALUOp',    to: 'aluControl.ALUOp' },
        { from: 'funct.out',        to: 'aluControl.funct' },
        { from: 'regs.readData1',   to: 'alu.a' },
        { from: 'aluSrcMux.out',    to: 'alu.b' },
        { from: 'aluControl.op',    to: 'alu.op' },
        // data memory
        { from: 'alu.out',          to: 'dmem.addr' },
        { from: 'regs.readData2',   to: 'dmem.writeData' },
        { from: 'control.MemRead',  to: 'dmem.memRead' },
        { from: 'control.MemWrite', to: 'dmem.memWrite' },
        // write-back: the ALU result or the loaded word
        { from: 'alu.out',          to: 'memToRegMux.a' },
        { from: 'dmem.readData',    to: 'memToRegMux.b' },
        { from: 'control.MemtoReg', to: 'memToRegMux.sel' },
        // branch target: pc + 4 + (imm << 2), taken when Branch AND zero
        { from: 'signExt.out',      to: 'shl2.in' },
        { from: 'pcAdd.sum',        to: 'branchAdd.a' },
        { from: 'shl2.out',         to: 'branchAdd.b' },
        { from: 'control.Branch',   to: 'branchAnd.a' },
        { from: 'alu.zero',         to: 'branchAnd.b' },
        { from: 'pcAdd.sum',        to: 'pcSrcMux.a' },
        { from: 'branchAdd.sum',    to: 'pcSrcMux.b' },
        { from: 'branchAnd.out',    to: 'pcSrcMux.sel' },
        { from: 'pcSrcMux.out',     to: 'pc.d' },
    ],
    // A first arrangement by column, left to right as in P&H. Drag it into shape
    // on the canvas and use Copy layout to replace this.
    layout: {
        nodes: {
            four:        { id: 'four',        x: 0,    y: 120 },
            pc:          { id: 'pc',          x: 0,    y: 320 },
            pcAdd:       { id: 'pcAdd',       x: 240,  y: 80 },
            imem:        { id: 'imem',        x: 240,  y: 320 },
            opcode:      { id: 'opcode',      x: 560,  y: 200 },
            rs:          { id: 'rs',          x: 560,  y: 280 },
            rt:          { id: 'rt',          x: 560,  y: 360 },
            rd:          { id: 'rd',          x: 560,  y: 440 },
            imm:         { id: 'imm',         x: 560,  y: 560 },
            funct:       { id: 'funct',       x: 560,  y: 680 },
            control:     { id: 'control',     x: 800,  y: -200 },
            regDstMux:   { id: 'regDstMux',   x: 800,  y: 440 },
            regs:        { id: 'regs',        x: 1040, y: 280 },
            signExt:     { id: 'signExt',     x: 1040, y: 560 },
            aluControl:  { id: 'aluControl',  x: 1360, y: 680 },
            aluSrcMux:   { id: 'aluSrcMux',   x: 1360, y: 440 },
            shl2:        { id: 'shl2',        x: 1360, y: 40 },
            alu:         { id: 'alu',         x: 1600, y: 320 },
            branchAdd:   { id: 'branchAdd',   x: 1600, y: 0 },
            branchAnd:   { id: 'branchAnd',   x: 1880, y: -120 },
            dmem:        { id: 'dmem',        x: 1880, y: 320 },
            pcSrcMux:    { id: 'pcSrcMux',    x: 2280, y: -40 },
            memToRegMux: { id: 'memToRegMux', x: 2280, y: 360 },
        },
    },
}
