/** The numbers of the film. Each one is computed here, or comes from a source that README.md names. */

/** RSA-2048 of the RSA Factoring Challenge (617 digits, digit sum 2738). Nobody has published its factors. */
export const RSA_2048 = [
    '251959084756578934940271832400483985714292821262040320277771378360436620207075955562640185',
    '258807844069182906412495150821892985591491761845028084891200728449926873928072877767359714',
    '183472702618963750149718246911650776133798590957000973304597488084284017974291006424586918',
    '171951187461215151726546322822168699875491824224336372590851418654620435767984233871847744',
    '479207399342365848238242811981638150106748104516603773060562016196762561338441436038339044',
    '149526344321901146575444541784240209246165157233507787077498171257724679629263863563732899',
    '12154831438167899885040445364023527381951378636564391212010397122822120720357',
].join('')

/** RSA-896, and the two primes that Stephen A. Weis published on September 19, 2026. */
export const RSA_896 = [
    '412023436986659543855531365332575948179811699844327982845455626433876445565248426198098870',
    '423161841879261420247188869492560931776375033421130982397485150944909106910269861031862704',
    '114880866970564902903653658867433731720813104105190864254793282601391257624033946373269391',
].join('')
export const RSA_896_P = [
    '636606729769440499166579950236036751749912014371509557713570027508971809534551913252252094',
    '954941974952859310861988904737359709200557919',
].join('')
export const RSA_896_Q = [
    '647218161102195448058768698177623951380616936266986989243011933572862870905830904361851542',
    '450154852431416136790787107595965374752513489',
].join('')

export function bitLength(decimal: string): number {
    return BigInt(decimal).toString(2).length
}

export function digitSum(decimal: string): number {
    return [...decimal].reduce((sum, digit) => sum + Number(digit), 0)
}

export function modPow(base: number, exponent: number, modulus: number): number {
    let result = 1n, b = BigInt(base) % BigInt(modulus)
    for (let e = BigInt(exponent); e > 0n; e >>= 1n) {
        if (e & 1n) result = (result * b) % BigInt(modulus)
        b = (b * b) % BigInt(modulus)
    }
    return Number(result)
}

export function gcd(a: number, b: number): number {
    return b === 0 ? a : gcd(b, a % b)
}

/** The lock in miniature: textbook RSA with two small primes. */
export const TOY = { p: 23, q: 53, n: 23 * 53, e: 3, d: 763, phi: 22 * 52 } as const

/** Where each message m goes: m^3 mod 1219. It is a permutation of 0..1218. */
export const ENCRYPT: readonly number[] = Array.from({ length: TOY.n }, (_, m) => modPow(m, TOY.e, TOY.n))
export const DECRYPT: readonly number[] = Array.from({ length: TOY.n }, (_, m) => modPow(m, TOY.d, TOY.n))

/** Two squares just above 1219. Their leftovers multiply to a square, and that gives a factor. */
export const SIEVE = { a: 35, b: 37, leftA: 35 * 35 - TOY.n, leftB: 37 * 37 - TOY.n, root: 30 } as const

/** ln of the cost of the general number field sieve, L_N[1/3, (64/9)^(1/3)], without the o(1) term. */
export function gnfsLn(bits: number): number {
    const lnN = bits * Math.LN2
    return Math.cbrt(64 / 9) * Math.cbrt(lnN) * Math.pow(Math.log(lnN), 2 / 3)
}

/** How many times more work than RSA-896 with the same method, as a power of ten. */
export function log10Work(bits: number): number {
    return (gnfsLn(bits) - gnfsLn(896)) / Math.LN10
}

/** The RSA-896 report gives about 30 GPU-years. */
export const GPU_YEARS_896 = 30
export const GPU_YEARS_2048 = GPU_YEARS_896 * Math.pow(10, log10Work(2048))

/**
 * Keys of the root certificates in the Mozilla list, from certifi 2026.11.20, in the order of the bundle.
 * A is RSA-4096, B is RSA-2048, and E is an elliptic curve.
 */
export const ROOTS = 'EBBBABBBBBBABBBAAABABEBEAAAEEAAABBAAEAABAEEBAAEAEAEAABAEAEAAEAEAEAAAEAEAEAEAEEAEEEAAEEAEEAAEEAAEEAAAEAEAAAEAEAEEA'

/** Elliptic curve y^2 = x^3 + 7 over the reals: the same equation as secp256k1. */
export const curveY = (x: number): number => Math.sqrt(Math.max(0, x * x * x + 7))

/** The chord rule: the sum of two points on the curve. */
export function addPoints(p: readonly [number, number], q: readonly [number, number]): readonly [number, number] {
    const m = (q[1] - p[1]) / (q[0] - p[0])
    const x = m * m - p[0] - q[0]
    return [x, m * (p[0] - x) - p[1]]
}

/** BIP-361 (draft): as of March 1, 2026, over 34% of all bitcoin have revealed a public key on-chain. */
export const REVEALED_SHARE = 34
