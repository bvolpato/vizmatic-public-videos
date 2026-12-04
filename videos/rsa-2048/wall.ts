/** The wall of 617 digits, and the padlock in it, in space. */
import type { Vec3 } from 'vizmatic/stage'
import { COSMOS } from '../../factory/style'
import { rand } from './kit'
import { RSA_2048 } from './math'

export const DIGITS = [...RSA_2048].map(Number)
export const COLS = 36
export const PX = 0.5
export const PZ = 0.46
export const DIGIT_H = 0.33

/** What a cell of the wall is: 0 is stone, 1 is the padlock, 2 is its keyhole. */
export function wallPart(i: number): 0 | 1 | 2 {
    const col = i % COLS, row = Math.floor(i / COLS), dx = col - 17.5
    if (row >= 8 && row <= 16 && Math.abs(dx) <= 7.6) {
        if (Math.hypot(dx, (row - 11) * 0.95) < 1.8) return 2
        return row >= 12 && row <= 14 && Math.abs(dx) < 0.8 ? 2 : 1
    }
    const ring = Math.hypot(dx, (row - 7.2) * 0.98)
    return row <= 7 && ring > 3.7 && ring < 6.4 ? 1 : 0
}
export const PARTS = DIGITS.map((_, i) => wallPart(i))
export const HOME = DIGITS.map((_, i): Vec3 => [((i % COLS) - 17.5) * PX, 0, (8.5 - Math.floor(i / COLS)) * PZ])
/** Digits of stone that drift off the wall do it each in its own way. */
export const DRIFT = DIGITS.map((_, i): Vec3 => [(rand(i, 21) - 0.5) * 3, 4 + rand(i, 22) * 16, (rand(i, 23) - 0.5) * 3])
export const KEYHOLE: Vec3 = [0, 0, -1.2]

/** The fracture, as places of the wall: x for each z. */
const FRACTURE: readonly (readonly [number, number])[] = [[3.3, -1.2], [1.9, -0.6], [1.0, -0.96], [0.2, 0.1], [-0.7, -0.3], [-1.5, 0.7], [-2.4, 0.3], [-3.6, 0.96]]
export const crackX = (z: number): number => {
    for (let k = 1; k < FRACTURE.length; k++) {
        const [z0, x0] = FRACTURE[k - 1]!, [z1, x1] = FRACTURE[k]!
        if (z >= z1) return x0 + (x1 - x0) * Math.max(0, Math.min(1, (z0 - z) / (z0 - z1)))
    }
    return FRACTURE[FRACTURE.length - 1]![1]
}
export const crackLine: readonly Vec3[] = Array.from({ length: 41 }, (_, i): Vec3 => { const z = 3.3 - (i / 40) * 6.9; return [crackX(z), 0, z] })
export const partColor = (part: 0 | 1 | 2): string => (part === 2 ? COSMOS.gold : part === 1 ? COSMOS.cyan : COSMOS.blue)
