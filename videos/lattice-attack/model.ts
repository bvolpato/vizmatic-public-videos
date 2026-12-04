import { type Vec } from 'vizmatic/stage'

// The two basis steps have horizontal components 1 and 0.42.
export const position = (i: number, j: number): Vec => [i + 0.42 * j, 0.96 * j]
export const original = position(1, -1)
export const displaced: Vec = [original[0] + 0.28, original[1] + 0.17]

// The dial shows one sample, with the secret and error visible to the viewer.
export const weights = [4, 3], secret = [2, 1]
export const sum = weights.reduce((total, w, i) => total + w * secret[i], 0)
export const error = 2, modulus = 12
export const observed = (sum + error) % modulus

export const coefficients = [3, 1, 4, 2]
export const shiftByX = (a: number[]) => [-a[a.length - 1], ...a.slice(0, -1)]
export const rows = [coefficients]
for (let i = 1; i < coefficients.length; i++) rows.push(shiftByX(rows[i - 1]))

export const degree = 256, ranks = [2, 3, 4]
export const kem = (k: number) => `ML-KEM-${degree * k}`

export const atomPower = 80, ratePower = 12
export const years = 13_800_000_000
export const ticks = 10n ** BigInt(atomPower + ratePower) * BigInt(years) * 31_557_600n
export const exponent = 1000
export const comparison = 2n ** BigInt(exponent)
export const lengths = [ticks.toString().length, comparison.toString().length]

export const dsaShapes = [[4, 4], [6, 5], [8, 7]] as const
export const dsa = ([k, l]: readonly [number, number]) => `ML-DSA-${k}${l}`
