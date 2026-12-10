// Demo programs for the MIPS template, as instruction words with the assembly
// beside them. Each records the registers and data memory it should end with,
// which test/templates/mips.test.ts checks.
//
// Data memory starts with the template's `dmem` init: mem[0x0] = 8.

export type Program = {
    name: string
    words: number[]
    /** Expected final values: registers by number, and data memory by byte address. */
    expected: { regs: Record<number, number>; mem: Record<number, number> }
}

export const demo: Program = {
    name: 'Demo',
    words: [
        0x20080005, // 0x00  addi $t0, $zero, 5     $t0 = 5
        0x20090003, // 0x04  addi $t1, $zero, 3     $t1 = 3
        0x01095020, // 0x08  add  $t2, $t0, $t1     $t2 = 8
        0x8C0B0000, // 0x0C  lw   $t3, 0($zero)     $t3 = mem[0x0] = 8
        0x114B0001, // 0x10  beq  $t2, $t3, 1       taken: 8 == 8, so skip to 0x18
        0x200C0001, // 0x14  addi $t4, $zero, 1     skipped, so $t4 stays 0
        0x0128682A, // 0x18  slt  $t5, $t1, $t0     $t5 = (3 < 5) = 1
        0x01487022, // 0x1C  sub  $t6, $t2, $t0     $t6 = 8 - 5 = 3
        0xAC0E0004, // 0x20  sw   $t6, 4($zero)     mem[0x4] = 3
    ],
    expected: {
        regs: { 8: 5, 9: 3, 10: 8, 11: 8, 12: 0, 13: 1, 14: 3 },
        mem: { 0x0: 8, 0x4: 3 },
    },
}

// Sums 5 + 4 + 3 + 2 + 1 with a loop. There's no `j`, so the jump back is
// `beq $zero, $zero, -4`, which is always taken.
export const sumLoop: Program = {
    name: 'Sum loop',
    words: [
        0x20080005, // 0x00  addi $t0, $zero, 5     n = 5
        0x20090000, // 0x04  addi $t1, $zero, 0     sum = 0
        0x11000003, // 0x08  beq  $t0, $zero, 3     loop: if n == 0, go to done (0x18)
        0x01284820, // 0x0C  add  $t1, $t1, $t0     sum += n
        0x2108FFFF, // 0x10  addi $t0, $t0, -1      n -= 1
        0x1000FFFC, // 0x14  beq  $zero, $zero, -4  go to loop (0x08)
        0xAC090008, // 0x18  sw   $t1, 8($zero)     done: mem[0x8] = 15
    ],
    expected: {
        regs: { 8: 0, 9: 15 },
        mem: { 0x0: 8, 0x8: 15 },
    },
}

export const programs: Program[] = [demo, sumLoop]
