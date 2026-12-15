// The visual registry: how each component type is drawn. Keyed by the sim's
// `type`, kept out of ComponentDef (see docs/BroncoSPUR/Decisions/Datamodel.md).
// A test checks that every library type has an entry, and that each entry
// places exactly the ports `describe()` reports.

/** A side of a node that ports can sit on. */
export type Side = 'left' | 'right' | 'top' | 'bottom'

/** The card icons (Icon.tsx) a registry entry can use. */
export type IconName = 'register' | 'memory' | 'alu' | 'cpu' | 'regfile'

/** Port names by side, each side in drawing order (top→bottom or left→right). */
export type PortSides = Partial<Record<Side, string[]>>

/** How one component type is drawn on the canvas. */
export type Visual = {
    /** The type's display name, e.g. "Mux", shown as the node's subtitle. The title is always the component id. */
    title: string
    /** Major units are full cards with an icon; everything else is a compact pill. */
    form: 'card' | 'pill'
    /** A card's icon. Pills have none. */
    icon?: IconName
    /**
     * Every port, by side, in drawing order. A function when the ports depend on the
     * component's params (a SwitchBank's signals); read it with `portsOf`.
     */
    ports: PortSides | ((params: Record<string, any>) => PortSides)
    /** Extra text after the title, from the component's params (e.g. a constant's value). */
    summary?: (params: Record<string, any>) => string
    /** Show each output's value in its port chip (default true). Off where the value is already visible. */
    showValues?: boolean
}

/** A two-input gate: `a` and `b` on the left, `out` on the right. */
const gate2 = (title: string): Visual => ({ title, form: 'pill', ports: { left: ['a', 'b'], right: ['out'] } })

/** Every library type's visual, keyed by type name. */
export const registry: Record<string, Visual> = {
    Register: { title: 'Register', form: 'card', icon: 'register', ports: { left: ['d'], right: ['q'] } },
    InstrMem: { title: 'Instruction memory', form: 'card', icon: 'memory', ports: { left: ['addr'], right: ['instr'] } },
    RegFile: {
        title: 'Registers', form: 'card', icon: 'regfile',
        ports: { left: ['readReg1', 'readReg2', 'writeReg', 'writeData'], right: ['readData1', 'readData2'], top: ['regWrite'] },
    },
    DataMem: {
        title: 'Data memory', form: 'card', icon: 'memory',
        ports: { left: ['addr', 'writeData'], right: ['readData'], top: ['memWrite'], bottom: ['memRead'] },
    },
    Control: {
        title: 'Control', form: 'card', icon: 'cpu',
        ports: { left: ['opcode'], right: ['RegDst', 'Branch', 'MemRead', 'MemtoReg', 'ALUOp', 'MemWrite', 'ALUSrc', 'RegWrite'] },
    },
    Alu: { title: 'ALU', form: 'card', icon: 'alu', ports: { left: ['a', 'b'], right: ['out', 'zero'], bottom: ['op'] } },

    Adder: { title: 'Add', form: 'pill', ports: { left: ['a', 'b'], right: ['sum'] } },
    Constant: { title: 'Const', form: 'pill', ports: { right: ['out'] }, summary: p => String(p.value ?? 0), showValues: false },
    Mux2: { title: 'Mux', form: 'pill', ports: { left: ['a', 'b'], right: ['out'], top: ['sel'] } },
    AluControl: { title: 'ALU control', form: 'pill', ports: { left: ['funct'], right: ['op'], bottom: ['ALUOp'] } },
    SwitchBank: { title: 'Manual control', form: 'card', icon: 'cpu', ports: p => ({ right: Object.keys(p.signals ?? { out: 1 }) }) },
    SignExtend: { title: 'Sign-extend', form: 'pill', ports: { left: ['in'], right: ['out'] } },
    ShiftLeft2: { title: 'Shift left 2', form: 'pill', ports: { left: ['in'], right: ['out'] } },
    Slice: {
        title: 'Slice', form: 'pill', ports: { left: ['in'], right: ['out'] },
        summary: p => `[${p.hi ?? (p.width ?? 32) - 1}:${p.lo ?? 0}]`,
    },

    And: gate2('AND'),
    Or: gate2('OR'),
    Xor: gate2('XOR'),
    Nand: gate2('NAND'),
    Nor: gate2('NOR'),
    Xnor: gate2('XNOR'),
    Not: { title: 'NOT', form: 'pill', ports: { left: ['a'], right: ['out'] } },
}

/** Component types whose outputs are control signals (see "Control wires" in Decisions/UI). */
const CONTROL_SOURCES = new Set(['Control', 'AluControl', 'SwitchBank'])
/** Whether a type's outputs are control signals, drawn as broken amber wires and left out of routing. */
export const isControlSource = (type: string) => CONTROL_SOURCES.has(type)

/** A type's visual. Throws for a type with no registry entry. */
export function visualFor(type: string): Visual {
    const v = registry[type]
    if (!v) throw new Error(`No visual registry entry for component type "${type}"`)
    return v
}

/** A component's ports by side, from its visual and its params. */
export const portsOf = (visual: Visual, params: Record<string, any> = {}): PortSides =>
    typeof visual.ports === 'function' ? visual.ports(params) : visual.ports

/** The side a port is drawn on. */
export function sideOf(visual: Visual, port: string, params?: Record<string, any>): Side {
    for (const [side, names] of Object.entries(portsOf(visual, params)) as [Side, string[]][])
        if (names.includes(port)) return side
    throw new Error(`Port "${port}" isn't placed in the "${visual.title}" registry entry`)
}
