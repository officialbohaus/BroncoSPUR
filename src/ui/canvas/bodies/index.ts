// The drawn node bodies (Decisions/UI, "Schematic visuals"): per-type bodies that show
// what a component's control input is doing, inside the component. Started as variant C
// of the control-visuals prototype and kept; sizes are tuned by eye. Styles: bodies.css,
// loaded last by main.tsx.
import type { BodyDef } from './types.ts'
import { aluBody, muxBody, sliceBody } from './shapeBodies.tsx'
import { dataMemBody, instrMemBody, regFileBody } from './memoryBodies.tsx'
import { controlBody } from './controlBody.tsx'
import { switchBankBody } from './switchBody.tsx'

export type { BodyDef, BodyProps } from './types.ts'

/** The drawing for each type that has one. Types missing here get ComponentNode's default card or pill. */
const TABLE: Record<string, BodyDef> = {
    Mux2: muxBody, Alu: aluBody, Slice: sliceBody, RegFile: regFileBody, InstrMem: instrMemBody, DataMem: dataMemBody,
    Control: controlBody, SwitchBank: switchBankBody,
}

/** The drawn body for a component type, if it has one. */
export const bodyFor = (type: string): BodyDef | undefined => TABLE[type]
