// The machines of the Wright brothers as solids: the kite of 1899, the gliders of 1900 and 1901, the Flyer of 1903, and
// the man who lies on the lower wing. Meters, with x to starboard, y forward and z up. The origin is the middle of the
// leading edge of the lower wing. The kite is three times as large, so that the shadows in its corners stay soft.
// Sizes and shapes: Smithsonian (NASM) photographs of the 1903 Flyer and of the 1900 reproduction, the three-view
// drawing of 1903, the glass negatives of 1900, 1901 and 1903 (Library of Congress), Wilbur's drawing of the 1899 kite.
import { mesh3d, pose3d, rig3d, part3d, type Mesh3D, type Pose3D, type Part3D, type Material3D, type Vec3 } from 'vizmatic/stage'
import { TAU, clamp, hash, lerp, smoothstep } from '../kit'
import { fast as noise } from './shore'

const { ball, box: block, capsule, lathe, loft, merge, sheet, tube } = mesh3d

// ── Materials ───────────────────────────────────────────────────────────────

type Piece = Mesh3D | readonly [Mesh3D, Pose3D]
const grain = (u: number, v: number) => 0.86 + 0.1 * Math.sin(v * 34 + Math.sin(u * 12 + v * 9) * 2.2) + 0.08 * Math.sin(v * 91 + u * 40)
export const SPRUCE: Material3D = { color: '#ae8a5e', rough: 0.5, texture: grain }
const ASH: Material3D = { color: '#cdb48a', rough: 0.55, texture: grain }
const WIRE: Material3D = { color: '#6f747b', rough: 0.35, metal: 0.75 }
const BLACK: Material3D = { color: '#202225', rough: 0.42, metal: 0.25 }
const IRON: Material3D = { color: '#33363a', rough: 0.5, metal: 0.6 }
const CAST: Material3D = { color: '#85898f', rough: 0.45, metal: 0.8 }
const BRASS: Material3D = { color: '#c8a050', rough: 0.4, metal: 0.7 }
const SILVER: Material3D = { color: '#aab0b4', rough: 0.5, metal: 0.25, texture: (u, v) => 0.94 + 0.06 * Math.sin(v * 20 + u * 8) }

// ── Meshes ──────────────────────────────────────────────────────────────────

/** The surface where `f` is zero, with f below zero inside: a net of quads whose normals come from the field itself. */
export function blob(f: (x: number, y: number, z: number) => number, lo: Vec3, hi: Vec3, step: number): Mesh3D {
    const n = [0, 1, 2].map((k) => Math.max(2, Math.ceil((hi[k]! - lo[k]!) / step) + 1)), [nx, ny, nz] = n as [number, number, number]
    const value = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i: number, j: number, k: number) => (k * ny + j) * nx + i
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) value[at(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step)
    const p: number[] = [], normal: number[] = [], uv: number[] = [], tri: number[] = [], e = step * 0.45
    const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
    for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
        const c = [0, 1, 2, 3, 4, 5, 6, 7].map((b) => value[at(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))]!)
        const inside = c.reduce((sum, v) => sum + (v < 0 ? 1 : 0), 0)
        if (inside === 0 || inside === 8) continue
        let x = 0, y = 0, z = 0, count = 0
        for (const [a, b] of EDGES as [number, number][]) {
            if (c[a]! < 0 === c[b]! < 0) continue
            const t = c[a]! / (c[a]! - c[b]!)
            x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t
            count++
        }
        const q: Vec3 = [lo[0] + (i + x / count) * step, lo[1] + (j + y / count) * step, lo[2] + (k + z / count) * step]
        id[at(i, j, k)] = p.length / 3
        p.push(...q)
        const g: Vec3 = [f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e)], l = Math.hypot(...g) || 1
        normal.push(g[0] / l, g[1] / l, g[2] / l)
        uv.push(q[0] + q[2] * 0.6, q[1])
    }
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d) }
    for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) {
        const here = value[at(i, j, k)]! < 0
        if (here !== value[at(i + 1, j, k)]! < 0) quad(id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, id[at(i, j - 1, k)]!, !here)
        if (here !== value[at(i, j + 1, k)]! < 0) quad(id[at(i - 1, j, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, id[at(i - 1, j, k)]!, here)
        if (here !== value[at(i, j, k + 1)]! < 0) quad(id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, id[at(i - 1, j, k)]!, !here)
    }
    return { p: Float32Array.from(p), n: Float32Array.from(normal), uv: Float32Array.from(uv), i: Uint32Array.from(tri), closed: true }
}
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)
/** The distance to an egg around c with the radii r, turned by `tilt` around x. */
const egg = (x: number, y: number, z: number, c: Vec3, r: Vec3) => {
    const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2])
    return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1
}
/** The distance to a limb from a to b. */
const limb = (x: number, y: number, z: number, a: Vec3, b: Vec3, ra: number, rb: number) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz))
    return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - lerp(ra, rb, t)
}
const box = (x: number, y: number, z: number, c: Vec3, h: Vec3, r: number) => {
    const a = Math.abs(x - c[0]) - h[0] + r, b = Math.abs(y - c[1]) - h[1] + r, d = Math.abs(z - c[2]) - h[2] + r
    return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(0, Math.max(a, b, d)) - r
}
const n3 = (x: number, y: number, z: number) => (noise(x + z * 1.7, y - z * 0.9) + noise(y * 1.3 + 40, z * 1.1 + x * 0.6)) / 2

/** A stick between two points: rounded edges, deeper in the way of the wind than it is wide. */
const stick = (a: Vec3, b: Vec3, wide: number, deep = wide): Mesh3D => {
    // `tube` puts its first axis across the wind for an upright, and a flat one needs the frame turned by hand.
    const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, w: Vec3 = [d[0] / l, d[1] / l, d[2] / l]
    let f: Vec3 = Math.abs(w[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]
    const k = f[0] * w[0] + f[1] * w[1] + f[2] * w[2]
    f = [f[0] - w[0] * k, f[1] - w[1] * k, f[2] - w[2] * k]
    const fl = Math.hypot(...f); f = [f[0] / fl, f[1] / fl, f[2] / fl]
    const s: Vec3 = [f[1] * w[2] - f[2] * w[1], f[2] * w[0] - f[0] * w[2], f[0] * w[1] - f[1] * w[0]]
    const ring = (c: Vec3, g: number): Vec3[] => Array.from({ length: 10 }, (_, i) => { const t = i / 10 * TAU, p = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.6), x = p(Math.cos(t)) * wide / 2 * g, y = p(Math.sin(t)) * deep / 2 * g; return [c[0] + s[0] * x + f[0] * y, c[1] + s[1] * x + f[1] * y, c[2] + s[2] * x + f[2] * y] })
    return loft(Array.from({ length: Math.max(2, Math.min(9, Math.ceil(l / 0.25) + 1)) }, (_, i) => i).map((i, _, all) => i / (all.length - 1)).map((t) => ring([a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t], 1)))
}
// A long thin triangle that lies across the picture costs much, so what is long has pieces.
const between = (a: Vec3, b: Vec3, n: number): Vec3[] => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), lerp(a[2], b[2], i / n)] as Vec3)
const rod = (a: Vec3, b: Vec3, r: number, sides = 8): Mesh3D => tube(between(a, b, Math.max(2, Math.min(8, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.2)))), r, { sides })
const wire = (a: Vec3, b: Vec3, r = 0.004, pieces = 1): Mesh3D => tube(between(a, b, Math.max(pieces, Math.min(16, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.16)))), r, { sides: 4, caps: false })
/** A curve through points. */
export function curve(points: readonly Vec3[], n: number): Vec3[] {
    const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]!
    return Array.from({ length: n + 1 }, (_, k) => {
        const s = k / n * (points.length - 1), i = Math.min(points.length - 2, Math.floor(s)), t = s - i, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
        return [0, 1, 2].map((m) => 0.5 * (2 * b[m]! + (c[m]! - a[m]!) * t + (2 * a[m]! - 5 * b[m]! + 4 * c[m]! - d[m]!) * t * t + (3 * b[m]! - a[m]! - 3 * c[m]! + d[m]!) * t * t * t)) as unknown as Vec3
    })
}
const fitting = (at: Vec3, w = 0.05, h = 0.03): Mesh3D => merge([block(w, w * 1.2, h, 0.006), pose3d({ at })])

// ── A frame that bends ──────────────────────────────────────────────────────

type Bend = (x: number, y: number, z: number) => Vec3
/** Meshes that follow one bend of space. They keep their rest shape, and each frame writes their points again. */
export class Flex {
    private readonly rest: { mesh: Mesh3D; p: Float32Array; n: Float32Array; cloth: boolean }[] = []
    mesh(mesh: Mesh3D, cloth = false): Mesh3D { this.rest.push({ mesh, p: mesh.p.slice(), n: mesh.n.slice(), cloth }); return mesh }
    bend(f: Bend, clothes: Bend = f): void {
        const e = 1e-3
        for (const { mesh, p, n, cloth } of this.rest) {
            const g = cloth ? clothes : f
            for (let k = 0; k < p.length; k += 3) {
                const x = p[k]!, y = p[k + 1]!, z = p[k + 2]!, o = g(x, y, z), a = g(x + e, y, z), b = g(x, y + e, z), c = g(x, y, z + e)
                mesh.p[k] = o[0]; mesh.p[k + 1] = o[1]; mesh.p[k + 2] = o[2]
                const ax = a[0] - o[0], ay = a[1] - o[1], az = a[2] - o[2], bx = b[0] - o[0], by = b[1] - o[1], bz = b[2] - o[2], cx = c[0] - o[0], cy = c[1] - o[1], cz = c[2] - o[2]
                const nx = n[k]!, ny = n[k + 1]!, nz = n[k + 2]!
                const X = (by * cz - bz * cy) * nx + (cy * az - cz * ay) * ny + (ay * bz - az * by) * nz, Y = (bz * cx - bx * cz) * nx + (cz * ax - cx * az) * ny + (az * bx - ax * bz) * nz, Z = (bx * cy - by * cx) * nx + (cx * ay - cy * ax) * ny + (ax * by - ay * bx) * nz, l = Math.hypot(X, Y, Z) || 1
                mesh.n[k] = X / l; mesh.n[k + 1] = Y / l; mesh.n[k + 2] = Z / l
            }
        }
    }
}

// ── A wing ──────────────────────────────────────────────────────────────────

interface WingShape {
    half: number; chord: number; nose: number; z: number; bays: number
    /** How high the curve is, as a part of the chord, and where its top is. */
    camber: number; peak?: number
    /** How much lower the tips are than the middle. */
    droop?: number
    /** The corners: how far along the span and along the chord they are cut. */
    front: readonly [number, number]; rear: readonly [number, number]
    /** How deep the cloth hangs between two ribs, and how far its rear edge goes in. */
    sag?: number; scallop?: number
    /** A wing with a hole in the middle is two wings. */
    from?: number; to?: number
    /** Where the cloth ends. Ribs go to 1. */
    end?: number
}
/** Where a wing is: x along the span, v along the chord from the nose. */
function surface(w: WingShape) {
    const bay = w.half * 2 / w.bays, peak = w.peak ?? 0.32, power = Math.log(0.5) / Math.log(peak)
    const cut = (d: number, [along, across]: readonly [number, number]) => { const q = clamp(1 - d / along); return across * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(q, 2.4)))) }
    const height = (c: number) => w.camber * w.chord * Math.sin(Math.PI * Math.pow(clamp(c), power))
    return (x: number, v: number, ribs = false): Vec3 => {
        const d = w.half - Math.abs(x), f = Math.abs(((x + w.half) / bay) % 1), between = Math.sin(Math.PI * f) ** 2
        const y0 = w.nose - cut(d, w.front), y1 = w.nose - w.chord * (w.end ?? 1) + cut(d, w.rear) + (ribs ? 0 : (w.scallop ?? 0) * between)
        const y = lerp(y0, y1, v), c = (w.nose - y) / w.chord
        return [x, y, w.z + height(c) - (w.droop ?? 0) * (x / w.half) ** 2 + (ribs ? 0 : (w.sag ?? 0) * between * Math.sin(Math.PI * Math.min(1, v * 1.02)) ** 0.7)]
    }
}
/** The cloth of a wing. Its u goes along the span, and its v along the chord. */
function cloth(w: WingShape, across = 10): Mesh3D {
    const at = surface(w), from = w.from ?? -w.half, to = w.to ?? w.half, count = Math.round(w.bays * (to - from) / (w.half * 2)) * 4
    return sheet((u, v) => at(spread(u, from, to, w.half), Math.pow(v, 1.25)), count, across)
}
/** More columns near a tip, where the corner is round. */
const spread = (u: number, from: number, to: number, half: number) => {
    const x = lerp(from, to, u), edge = half * 0.9, a = Math.abs(x)
    if (a <= edge) return x
    const q = (a - edge) / (half - edge)
    return Math.sign(x) * (edge + (half - edge) * (1 - (1 - q) ** 2))
}
/** A line of shade is a bell. This one costs less than an exponent. */
function bell(q2: number, w2: number): number { const k = 1 + q2 / (2 * w2); return 1 / (k * k) }
/** How the cloth looks: ribs and spars under it, seams on the bias, and a little of the dust of Kitty Hawk. */
function muslin(w: WingShape, options: { color?: string; through?: number; rib?: number; spars?: readonly number[]; seams?: boolean; seed?: number } = {}): Material3D {
    const bay = w.half * 2 / w.bays, from = w.from ?? -w.half, to = w.to ?? w.half, rib = options.rib ?? 0.2, spars = options.spars ?? [0.64], seed = options.seed ?? 0
    // The noise is read from a table: a pixel costs less.
    const TILE = 64, dust = Float32Array.from({ length: TILE * TILE }, (_, i) => noise((i % TILE) * 0.31 + seed, Math.floor(i / TILE) * 0.31) * 0.6 + noise((i % TILE) * 0.9 + seed, Math.floor(i / TILE) * 0.9) * 0.4)
    const soft = (x: number, y: number) => { const fx = ((x % TILE) + TILE) % TILE, fy = ((y % TILE) + TILE) % TILE, i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, i1 = (i + 1) % TILE, j1 = (j + 1) % TILE; return (dust[j * TILE + i]! * (1 - a) + dust[j * TILE + i1]! * a) * (1 - b) + (dust[j1 * TILE + i]! * (1 - a) + dust[j1 * TILE + i1]! * a) * b }
    return {
        color: options.color ?? '#ece2cb', rough: 0.95, through: options.through ?? 0.55,
        texture: (u, v0) => {
            const x = spread(u, from, to, w.half), v = v0 <= 0 ? 0 : Math.pow(v0, 1.25), f = ((x + w.half) / bay) % 1, d = Math.min(f, 1 - f) * bay
            let k = 1
            if (d < 0.06) k -= rib * bell(d * d, 0.00026)
            for (const s of spars) { const q = (v - s) * w.chord; if (q * q < 0.012) k -= 0.17 * bell(q * q, 0.0007) }
            if (options.seams) { const s = Math.abs((((x * 0.72 + v * w.chord * 0.72) / 0.82) % 1 + 1) % 1 - 0.5) * 0.82; if (s < 0.03) k -= 0.06 * bell(s * s, 0.00006) }
            if (v < 0.03) k *= 0.93
            const n = soft(x * 9 + 8, v * 21) - 0.5, m = soft(x * 2.3 + 30, v * 5 + 9) - 0.5
            return k * (1 + 0.09 * n + 0.09 * m)
        },
    }
}

// ── The man ─────────────────────────────────────────────────────────────────

export interface Man { suit?: string; cap?: boolean; moustache?: boolean; shirt?: boolean }
let made: Record<'jacket' | 'trousers' | 'shoes' | 'skin' | 'hair' | 'cap' | 'brim' | 'collar' | 'tie' | 'lapels' | 'hands' | 'cuffs', Mesh3D> | null = null
/** The body of a man of 1.75 m who lies on the lower wing. The leading edge of the wing is at y = 0. */
function body() {
    if (made) return made
    const fold = (x: number, y: number, z: number) => {
        // Cloth gathers at the elbows, the waist, the hips and behind the knees.
        const at = (c: Vec3, r: number) => Math.exp(-((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) / (r * r))
        const s = Math.abs(x), q = n3(x * 9, y * 9, z * 9)
        const joint = at([Math.sign(x) * 0.25, 0.02, 0.1], 0.1) + 0.8 * at([Math.sign(x) * 0.12, -1.06, 0.1], 0.13) + 0.6 * Math.exp(-(((y + 0.62) / 0.12) ** 2)) + 0.5 * Math.exp(-(((y + 0.16) / 0.09) ** 2)) * smoothstep(clamp(s / 0.14)) + 0.5 * Math.exp(-(((y + 1.4) / 0.08) ** 2))
        const back = Math.exp(-(((y + 0.34) / 0.17) ** 2)) * smoothstep(clamp((z - 0.2) / 0.1)), leg = Math.exp(-(((y + 1.25) / 0.2) ** 2))
        return joint * 0.0105 * Math.sin(y * 74 + x * 26 + z * 40 + q * 11) + 0.01 * (q - 0.5) + 0.0035 * Math.sin(y * 31 + z * 60 + q * 7) + back * 0.0055 * Math.sin(58 * (y * 0.75 + s * 1.25) + q * 8) + leg * 0.005 * Math.sin(y * 52 + s * 70 + q * 9)
    }
    const jacket = blob((x, y, z) => {
        const s = Math.abs(x)
        let d = smin(egg(x, y, z, [0, -0.3, 0.235], [0.2, 0.25, 0.135]), egg(x, y, z, [0, -0.54, 0.2], [0.168, 0.22, 0.118]), 0.1)
        d = smin(d, limb(s, y, z, [0, -0.17, 0.28], [0.165, -0.15, 0.262], 0.082, 0.078), 0.09)
        d = smin(d, egg(x, y, z, [0, -0.72, 0.185], [0.183, 0.15, 0.128]), 0.08)
        d = smin(d, limb(s, y, z, [0.195, -0.145, 0.252], [0.258, 0.045, 0.085], 0.074, 0.058), 0.06)
        const wrist: Vec3 = x < 0 ? [0.165, 0.265, 0.165] : [0.15, 0.275, 0.085]
        d = smin(d, limb(s, y, z, [0.258, 0.045, 0.085], wrist, 0.057, 0.043), 0.03)
        // The hem of the jacket, the collar, and the seam in the back.
        d = smax(d, -(y + 0.845 - 0.02 * Math.sin(x * 14)), 0.012)
        d = smax(d, (y - (wrist[1] - 0.012)), 0.006)
        d += 0.004 * Math.exp(-((x / 0.008) ** 2)) * (z > 0.25 && y < -0.12 ? 1 : 0)
        return d + fold(x, y, z)
    }, [-0.36, -0.9, 0.0], [0.36, 0.32, 0.44], 0.0135)
    const trousers = blob((x, y, z) => {
        const s = Math.abs(x)
        let d = egg(x, y, z, [0, -0.74, 0.17], [0.168, 0.17, 0.112])
        d = smin(d, limb(s, y, z, [0.088, -0.78, 0.165], [0.125, -1.1, 0.088], 0.1, 0.07), 0.06)
        d = smin(d, limb(s, y, z, [0.125, -1.1, 0.088], [0.142, -1.47, 0.15], 0.069, 0.054), 0.035)
        d = smax(d, -(y + 1.475), 0.008)
        // A crease runs down the back of each leg.
        d -= 0.005 * Math.exp(-(((s - 0.13) / 0.012) ** 2)) * (z > 0.1 && y < -0.9 ? 1 : 0)
        return d + fold(x, y, z) * 1.1
    }, [-0.26, -1.52, 0.0], [0.26, -0.56, 0.31], 0.0135)
    const shoes = blob((x, y, z) => {
        const s = Math.abs(x) - 0.145, tilt = y + 1.53 - (z - 0.13) * 0.28
        // The toes are on the wing and the heel is up, so the sole looks back.
        let d = smin(limb(s, tilt, z, [0, -0.012, 0.19], [0, -0.02, 0.055], 0.04, 0.043), limb(s, tilt, z, [0, 0.06, 0.17], [0, 0, 0.17], 0.046, 0.044), 0.03)
        d = smax(d, -(tilt + 0.05), 0.006)
        d = Math.min(d, box(s, tilt, z, [0, -0.056, 0.085], [0.044, 0.009, 0.075], 0.008), box(s, tilt, z, [0, -0.064, 0.205], [0.036, 0.018, 0.034], 0.006))
        d = smax(d, -box(s, tilt, z, [0, -0.07, 0.152], [0.06, 0.02, 0.014], 0.004), 0.004)
        return d
    }, [-0.22, -1.68, -0.01], [0.22, -1.4, 0.26], 0.0105)
    // The head looks forward: the neck bends back, as it must.
    const C: Vec3 = [0, 0.02, 0.475], ct = Math.cos(-0.1), st = Math.sin(-0.1)
    const local = (x: number, y: number, z: number): Vec3 => { const a = y - C[1], b = z - C[2]; return [x, a * ct + b * st, -a * st + b * ct] }
    const face = (x: number, y: number, z: number) => {
        const [hx, hy, hz] = local(x, y, z), s = Math.abs(hx)
        let d = smin(egg(hx, hy, hz, [0, -0.012, 0.025], [0.074, 0.096, 0.088]), egg(hx, hy, hz, [0, 0.032, -0.036], [0.053, 0.062, 0.066]), 0.035)
        // The jaw goes from the ear to the chin.
        d = smin(d, limb(s, hy, hz, [0.052, 0.004, -0.056], [0.014, 0.072, -0.104], 0.015, 0.016), 0.024)
        d = smin(d, egg(hx, hy, hz, [0, 0.08, -0.106], [0.02, 0.016, 0.016]), 0.016)
        d = smin(d, limb(s, hy, hz, [0.02, 0.084, 0.018], [0.046, 0.066, 0.016], 0.011, 0.009), 0.02)
        d = smax(d, -egg(s, hy, hz, [0.03, 0.1, 0.0], [0.016, 0.02, 0.011]), 0.016)
        d = smin(d, egg(s, hy, hz, [0.03, 0.079, -0.001], [0.0125, 0.0115, 0.011]), 0.006)
        d = smin(d, limb(hx, hy, hz, [0, 0.092, 0.012], [0, 0.117, -0.034], 0.0072, 0.0112), 0.012)
        d = smin(d, egg(s, hy, hz, [0.012, 0.1, -0.04], [0.009, 0.011, 0.008]), 0.008)
        d = smin(d, egg(hx, hy, hz, [0, 0.0935, -0.067], [0.021, 0.008, 0.0048]), 0.006)
        d = smin(d, egg(hx, hy, hz, [0, 0.0925, -0.079], [0.017, 0.0088, 0.006]), 0.006)
        d = smax(d, -egg(hx, hy, hz, [0, 0.102, -0.0728], [0.025, 0.009, 0.0016]), 0.003)
        d = smin(d, egg(s, hy, hz, [0.045, 0.06, -0.04], [0.02, 0.025, 0.022]), 0.03)
        const ear = egg(s, hy, hz, [0.076, -0.008, -0.012], [0.011, 0.023, 0.033])
        d = Math.min(d, smax(ear, -egg(s, hy, hz, [0.086, -0.002, -0.01], [0.009, 0.012, 0.018]), 0.006))
        return smin(d, limb(x, y, z, [0, -0.13, 0.305], [0, -0.022, 0.43], 0.056, 0.05), 0.02)
    }
    const skin = blob(face, [-0.1, -0.16, 0.31], [0.1, 0.16, 0.6], 0.0054)
    const hair = blob((x, y, z) => {
        const [hx, hy, hz] = local(x, y, z), s = Math.abs(hx)
        let d = smin(egg(hx, hy, hz, [0, -0.016, 0.028], [0.079, 0.098, 0.09]), egg(s, hy, hz, [0.068, 0.0, -0.005], [0.011, 0.028, 0.035]), 0.02)
        d = smax(d, hy - 0.03 + s * 0.15, 0.012)
        d = smax(d, -(hz + 0.06 + hy * 0.35), 0.012)
        return d + 0.0016 * Math.sin(hy * 190 + hz * 90 + n3(hx * 30, hy * 30, hz * 30) * 9)
    }, [-0.1, -0.12, 0.38], [0.1, 0.09, 0.62], 0.0075)
    const cap = blob((x, y, z) => {
        const [hx, hy, hz] = local(x, y, z)
        // A soft top that leans forward over a stiff peak.
        const top = egg(hx, hy - 0.01, hz - hy * 0.02, [0, -0.01, 0.082], [0.103, 0.12, 0.042]), band = smax(egg(hx, hy, hz, [0, -0.014, 0.04], [0.083, 0.103, 0.08]), Math.abs(hz - 0.05) - 0.028, 0.008)
        return smin(top, band, 0.02) + 0.0035 * (n3(hx * 26, hy * 26, hz * 26) - 0.5) + 0.0018 * Math.sin(Math.atan2(hy, hx) * 8) * smoothstep(clamp((Math.hypot(hx, hy) - 0.05) / 0.05))
    }, [-0.12, -0.14, 0.46], [0.12, 0.2, 0.63], 0.0075)
    // The peak of the cap: a stiff sheet with a thickness, which bends down.
    const peak = (dz: number) => sheet((u, v): Vec3 => { const a = lerp(-1.25, 1.25, u), r = lerp(0.085, 0.085 + 0.062 * Math.cos(a) ** 0.8, v); return [Math.sin(a) * r * 0.94, -0.012 + Math.cos(a) * r * 1.12, 0.052 - 0.026 * v * v - 0.016 * Math.sin(a) ** 2 + dz] }, 20, 6)
    const brim = merge(peak(0.003), peak(-0.003))
    // The collar of the shirt stands around the neck, and the collar of the coat lies behind it.
    const collar = merge(
        [lathe([[0.056, 0], [0.0605, 0.01], [0.061, 0.034], [0.056, 0.036]], { sides: 28 }), pose3d({ at: [0, -0.088, 0.352], turn: [-0.8, 0, 0] })],
        [lathe([[0.056, 0.036], [0.054, 0.0]], { sides: 28 }), pose3d({ at: [0, -0.088, 0.352], turn: [-0.8, 0, 0] })],
        [blob((x, y, z) => egg(x, y, z, [0, 0, 0], [0.046, 0.024, 0.07]), [-0.06, -0.04, -0.09], [0.06, 0.04, 0.09], 0.011), pose3d({ at: [0, -0.072, 0.292], turn: [0.25, 0, 0] })],
    )
    const tie = merge(capsule([0, -0.032, 0.345], [0, -0.038, 0.33], 0.014, 0.012), capsule([0, -0.04, 0.325], [0, -0.052, 0.24], 0.009, 0.017))
    const lapels = merge([lathe([[0.064, 0], [0.083, 0.004], [0.084, 0.03], [0.07, 0.044], [0.062, 0.04], [0.064, 0]], { sides: 30, from: Math.PI * 0.72, to: Math.PI * 2.28 }), pose3d({ at: [0, -0.1, 0.338], turn: [-0.72, 0, 0] })])
    const fist = (cx: number, cy: number, cz: number, up: boolean): Mesh3D[] => {
        const out: Mesh3D[] = []
        if (up) {
            // The left hand holds the lever of the elevator.
            for (let k = 0; k < 4; k++) out.push(tube(curve([[cx - 0.03, cy - 0.02, cz + 0.03 - k * 0.021], [cx - 0.028, cy + 0.022, cz + 0.032 - k * 0.021], [cx + 0.004, cy + 0.034, cz + 0.03 - k * 0.021], [cx + 0.026, cy + 0.01, cz + 0.028 - k * 0.021], [cx + 0.016, cy - 0.012, cz + 0.026 - k * 0.021]], 10), (u) => lerp(0.0115, 0.0095, u) * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (u - 0.85) / 0.15) ** 2)), { sides: 8 }))
            out.push(capsule([cx - 0.026, cy - 0.028, cz + 0.02], [cx - 0.024, cy - 0.03, cz - 0.028], 0.02, 0.018), tube(curve([[cx - 0.02, cy - 0.03, cz + 0.02], [cx + 0.008, cy - 0.028, cz + 0.044], [cx + 0.026, cy - 0.004, cz + 0.05]], 8), (u) => 0.0115 * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (u - 0.8) / 0.2) ** 2)), { sides: 8 }), capsule([cx - 0.02, cy - 0.075, cz - 0.01], [cx - 0.024, cy - 0.02, cz - 0.004], 0.026, 0.027))
        } else {
            for (let k = 0; k < 4; k++) out.push(tube(curve([[cx - 0.033 + k * 0.021, cy - 0.01, cz + 0.016], [cx - 0.033 + k * 0.021, cy + 0.035, cz + 0.02], [cx - 0.033 + k * 0.021, cy + 0.056, cz - 0.004], [cx - 0.033 + k * 0.021, cy + 0.04, cz - 0.022]], 9), (u) => lerp(0.0115, 0.009, u) * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (u - 0.85) / 0.15) ** 2)), { sides: 8 }))
            out.push(capsule([cx - 0.018, cy - 0.015, cz + 0.004], [cx + 0.018, cy - 0.015, cz + 0.004], 0.024, 0.024), capsule([cx, cy - 0.07, cz + 0.002], [cx, cy - 0.01, cz + 0.004], 0.026, 0.028), tube(curve([[cx - 0.03, cy - 0.03, cz], [cx - 0.05, cy + 0.0, cz - 0.004], [cx - 0.044, cy + 0.03, cz - 0.014]], 6), 0.011, { sides: 8 }))
        }
        return out
    }
    const hands = merge(...fist(-0.15, 0.335, 0.175, true), ...fist(0.14, 0.34, 0.082, false))
    const cuffs = merge(capsule([-0.164, 0.258, 0.165], [-0.162, 0.272, 0.166], 0.037, 0.035), capsule([0.15, 0.265, 0.085], [0.148, 0.28, 0.084], 0.037, 0.035))
    return made = { jacket, trousers, shoes, skin, hair, cap, brim, collar, tie, lapels, hands, cuffs }
}
const weave = (u: number, v: number) => 0.86 + 0.2 * noise(u * 30, v * 30) + 0.08 * noise(u * 140, v * 140)
/** Where the head is: the neck bends back. */
const HEAD = pose3d({ at: [0, 0.02, 0.475], turn: [-0.1, 0, 0] })
const brows = merge(...[-1, 1].map((s) => tube(curve([[s * 0.014, 0.1, 0.021], [s * 0.03, 0.094, 0.026], [s * 0.05, 0.076, 0.019]], 8), (u) => 0.0042 * Math.sqrt(1 - 0.8 * u * u), { sides: 6 })))
const whites = merge(...[-1, 1].map((s) => [ball(0.0088, { sides: 14, rings: 10 }), pose3d({ at: [s * 0.0305, 0.0842, 0.0], scale: [1.2, 0.8, 0.62] })] as const))
const eyes = merge(...[-1, 1].map((s) => [ball(0.0042, { sides: 12, rings: 8 }), pose3d({ at: [s * 0.0305, 0.0896, 0.0004], scale: [1, 0.5, 1] })] as const), ...[-1, 1].map((s) => tube(curve([[s * 0.0185, 0.0885, 0.001], [s * 0.029, 0.0935, 0.0068], [s * 0.043, 0.083, 0.002]], 8), 0.0015, { sides: 5 })))
const SUIT: Material3D = { color: '#41454f', rough: 0.95, texture: weave }, DARK: Material3D = { color: '#363a43', rough: 0.95, texture: weave }, LINEN: Material3D = { color: '#f3efe4', rough: 0.9 }, SKIN: Material3D = { color: '#c98f6c', rough: 0.62, through: 0.08, texture: (u, v) => 0.95 + 0.1 * noise(u * 40, v * 40) }, LEATHER: Material3D = { color: '#2d1f17', rough: 0.48, texture: (u, v) => 0.8 + 0.4 * noise(u * 30, v * 30) }, HAIR: Material3D = { color: '#2b201a', rough: 0.7 }, TWEED: Material3D = { color: '#4b4a48', rough: 0.95, texture: (u, v) => 0.8 + 0.35 * noise(u * 120, v * 120) }
const TIE: Material3D = { color: '#191b22', rough: 0.7 }
/** A man in a dark suit who lies on the wing. The head can turn a little. */
export function man(options: Man = {}, at: Pose3D | ((t: number) => Pose3D) = pose3d({}), look: (t: number) => number = () => 0): Part3D {
    const m = body(), jacket = options.shirt ? { ...LINEN, texture: weave } : options.suit ? { ...SUIT, color: options.suit } : SUIT
    const head = [part3d(m.skin, SKIN), part3d(m.hair, HAIR), part3d(brows, HAIR, HEAD), part3d(whites, { color: '#cfc3b4', rough: 0.4 }, HEAD), part3d(eyes, { color: '#1a120d', rough: 0.3 }, HEAD), ...(options.cap === false ? [] : [part3d(m.cap, TWEED), part3d(m.brim, TWEED, HEAD)])]
    if (options.moustache) head.push(part3d(merge(...[-1, 1].map((s) => tube(curve([[0, 0.132, 0.424], [s * 0.014, 0.131, 0.425], [s * 0.03, 0.12, 0.417], [s * 0.042, 0.104, 0.413]], 10), (u) => 0.0085 * Math.sqrt(1 - u * u * 0.9), { sides: 8 }))), HAIR))
    return rig3d([
        part3d(m.jacket, jacket), part3d(m.trousers, DARK), part3d(m.shoes, LEATHER), part3d(m.hands, SKIN), part3d(m.cuffs, LINEN), part3d(m.collar, LINEN), part3d(m.tie, TIE), ...(options.shirt ? [] : [part3d(m.lapels, jacket)]),
        rig3d(head, (t) => { const a = look(t), c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0.05 * s, s, c, 0, -0.06 + 0.06 * c, 0, 0, 1, 0] as unknown as Pose3D }),
    ], at)
}

/** A man in the same clothes who stands, half way through a step, with his face to +y. His feet are at z = 0. */
export function watcher(at: Pose3D | ((t: number) => Pose3D)): Part3D {
    const m = body(), fold = (x: number, y: number, z: number) => 0.014 * (n3(x * 9, y * 9, z * 9) - 0.5) + 0.006 * Math.sin(z * 46 + x * 20 + n3(x * 8, y * 8, z * 8) * 9) * (Math.exp(-(((z - 1.12) / 0.12) ** 2)) + Math.exp(-(((z - 0.48) / 0.1) ** 2)))
    const coat = blob((x, y, z) => {
        const s = Math.abs(x)
        let d = smin(egg(x, y, z, [0, 0, 1.24], [0.19, 0.13, 0.25]), limb(x, y, z, [0, 0, 1.12], [0, -0.01, 0.84], 0.155, 0.19), 0.1)
        d = smin(d, limb(s, y, z, [0, -0.01, 1.43], [0.165, 0, 1.4], 0.085, 0.078), 0.08)
        d = smin(d, limb(x, y, z, [0.2, 0, 1.38], [0.31, -0.04, 1.13], 0.072, 0.056), 0.05)
        d = smin(d, limb(x, y, z, [0.31, -0.04, 1.13], [0.3, 0.16, 0.99], 0.056, 0.044), 0.03)
        d = smin(d, limb(x, y, z, [-0.2, 0, 1.38], [-0.32, 0.05, 1.14], 0.072, 0.056), 0.05)
        d = smin(d, limb(x, y, z, [-0.32, 0.05, 1.14], [-0.28, 0.28, 1.12], 0.056, 0.044), 0.03)
        return smax(d, 0.8 - z, 0.012) + fold(x, y, z)
    }, [-0.44, -0.26, 0.76], [0.44, 0.4, 1.56], 0.021)
    const legs = blob((x, y, z) => {
        let d = egg(x, y, z, [0, 0, 0.86], [0.17, 0.13, 0.14])
        d = smin(d, limb(x, y, z, [-0.09, 0, 0.84], [-0.1, 0.17, 0.48], 0.1, 0.072), 0.06)
        d = smin(d, limb(x, y, z, [-0.1, 0.17, 0.48], [-0.11, 0.1, 0.08], 0.07, 0.055), 0.03)
        d = smin(d, limb(x, y, z, [0.09, 0, 0.84], [0.11, -0.08, 0.47], 0.1, 0.072), 0.06)
        d = smin(d, limb(x, y, z, [0.11, -0.08, 0.47], [0.13, -0.36, 0.14], 0.07, 0.055), 0.03)
        return d + fold(x, y, z)
    }, [-0.26, -0.48, 0.0], [0.26, 0.32, 1.02], 0.021)
    const shoes = merge(capsule([-0.11, 0.06, 0.05], [-0.12, 0.24, 0.04], 0.052, 0.042), capsule([0.13, -0.4, 0.14], [0.14, -0.26, 0.03], 0.048, 0.042)), hands = merge(capsule([0.3, 0.17, 0.98], [0.28, 0.25, 0.94], 0.04, 0.03), capsule([-0.28, 0.3, 1.12], [-0.25, 0.38, 1.12], 0.04, 0.03))
    const up = pose3d({ at: [0, -0.02, 1.145] })
    return rig3d([part3d(coat, SUIT), part3d(legs, DARK), part3d(shoes, LEATHER), part3d(hands, SKIN), ...[[m.skin, SKIN], [m.hair, HAIR], [m.cap, TWEED]].map(([mesh, material]) => part3d(mesh as Mesh3D, material as Material3D, up)), rig3d([part3d(m.brim, TWEED, HEAD)], up), part3d(lathe([[0.062, 1.46], [0.066, 1.52], [0.06, 1.53]], { sides: 20 }), LINEN), part3d(blob((x, y, z) => egg(x, y, z, [0, 0, 0], [0.036 , 0.03, 0.1]), [-0.06, -0.05, -0.12], [0.06, 0.05, 0.12], 0.014), LINEN, pose3d({ at: [0, 0.098, 1.395], turn: [0.1, 0, 0] })), part3d(capsule([0, 0.112, 1.46], [0, 0.132, 1.33], 0.011, 0.016), TIE)], at)
}

// ── The kite of 1899 ────────────────────────────────────────────────────────

export interface Rigged { solid: Part3D; flex: Flex }
/** How far the sections of the kite turn at a place of the span. */
export interface KiteMove { warp: number; breathe?: number; time?: number }
export interface Kite extends Rigged { move: (m: KiteMove) => void; corner: (right: boolean, upper: boolean) => Vec3; half: number }
export function kite1899(): Kite {
    const K = 3, half = 0.762 * K, chord = 0.33 * K, gap = 0.45 * K, flex = new Flex()
    const shape = (z: number): WingShape => ({ half, chord, nose: 0, z, bays: 10, camber: 0.055, front: [0.06, 0.04], rear: [0.1, 0.07], sag: 0.02, scallop: 0.02 })
    const low = surface(shape(0)), high = surface(shape(gap))
    const linen = (z: number) => muslin(shape(z), { color: '#f0e7d2', through: 0.62, rib: 0.24, spars: [0.02, 0.72], seed: z * 7 })
    const wood: Mesh3D[] = [], wires: Mesh3D[] = [], metal: Mesh3D[] = []
    for (const at of [low, high]) {
        wood.push(tube(Array.from({ length: 33 }, (_, i) => at(lerp(-half, half, i / 32) * 1.004, 0, true)), 0.017, { sides: 8 }), tube(Array.from({ length: 33 }, (_, i) => { const q = at(lerp(-half, half, i / 32), 0.72, true); return [q[0], q[1], q[2] - 0.014] as Vec3 }), 0.014, { sides: 8 }))
        for (let i = 0; i <= 10; i++) { const x = lerp(-half, half, i / 10); wood.push(tube(Array.from({ length: 9 }, (_, k) => { const q = at(x * 0.998, k / 8 * 1.03, true); return [q[0], q[1], q[2] - 0.012] as Vec3 }), 0.008, { sides: 6, flat: 0.6 })) }
    }
    const posts = [-half * 0.965, 0, half * 0.965]
    for (const x of posts) for (const v of [0.02, 0.72]) {
        const a = low(x, v, true), b = high(x, v, true)
        wood.push(stick(a, b, 0.03, 0.042))
        metal.push(fitting(a, 0.042, 0.034), fitting(b, 0.042, 0.034))
    }
    for (let i = 0; i < 2; i++) for (const v of [0.02, 0.72]) wires.push(wire(low(posts[i]!, v, true), high(posts[i + 1]!, v, true), 0.006, 12), wire(high(posts[i]!, v, true), low(posts[i + 1]!, v, true), 0.006, 12))
    // The plane behind, on two rods that hold to the rear post of the middle.
    const back = low(0, 0.72, true), tz = gap * 0.7, ty = back[1] - 1.5
    for (const x of [-0.12, 0.12]) wood.push(stick([x, back[1] + 0.02, tz], [x, ty - 0.1, tz], 0.03, 0.03))
    wood.push(stick([-0.2, back[1], tz], [0.2, back[1], tz], 0.03, 0.03))
    const tail: WingShape = { half: 0.78, chord: 0.42, nose: ty + 0.2, z: tz, bays: 4, camber: 0.01, front: [0.05, 0.04], rear: [0.08, 0.06] }, tailAt = surface(tail)
    wood.push(tube(Array.from({ length: 9 }, (_, i) => tailAt(lerp(-0.78, 0.78, i / 8), 0, true)), 0.016, { sides: 6 }), tube(Array.from({ length: 9 }, (_, i) => tailAt(lerp(-0.78, 0.78, i / 8), 1, true)), 0.012, { sides: 6 }), ...[-0.77, -0.39, 0, 0.39, 0.77].map((x) => tube([tailAt(x, 0, true), tailAt(x, 0.5, true), tailAt(x, 1, true)], 0.011, { sides: 6 })))
    const body = rig3d([
        part3d(flex.mesh(cloth(shape(0), 9), true), linen(0)), part3d(flex.mesh(cloth(shape(gap), 9), true), linen(gap)), part3d(flex.mesh(cloth(tail, 4), true), muslin(tail, { color: '#f0e7d2', through: 0.62, rib: 0.2, spars: [] })),
        part3d(flex.mesh(merge(...wood)), { ...ASH, color: '#c99c5f' }), part3d(flex.mesh(merge(...wires)), { color: '#e4dccb', rough: 0.8 }), part3d(flex.mesh(merge(...metal)), IRON),
    ])
    const yc = -chord * 0.36, zc = gap / 2
    let last: KiteMove = { warp: 0 }
    // Each section turns around the middle of the kite: on one side the upper surface goes back, on the other it goes forward.
    const turn = (x: number, y: number, z: number, m: KiteMove): Vec3 => {
        const a = m.warp * (x / half) * (y < -chord * 1.1 ? 0 : 1), c = Math.cos(a), s = Math.sin(a), b = (m.breathe ?? 0) * (x / half) ** 2
        return [x, yc + (y - yc) * c - (z - zc) * s, zc + (y - yc) * s + (z - zc) * c + b]
    }
    const move = (m: KiteMove) => {
        last = m
        const t = m.time ?? 0
        flex.bend((x, y, z) => turn(x, y, z, m), (x, y, z) => { const q = turn(x, y, z, m), v = clamp(-y / chord), k = Math.sin(x * 7 + t * 31) * Math.sin(x * 2.3 - t * 17) * 0.018 * v * v; return [q[0], q[1], q[2] + k] })
    }
    return { solid: body, flex, move, half, corner: (right, upper) => { const q = (upper ? high : low)((right ? 1 : -1) * half * 0.965, 0.02, true); return turn(q[0], q[1], q[2], last) } }
}

/** A fist around a stick, with the sleeve behind it: real meters, the stick along z, the arm toward -y. */
export function fist(right: boolean): { hand: Part3D; arm: Part3D } {
    const s = right ? 1 : -1
    const hand = blob((x0, y, z) => {
        const x = x0 * s
        let d = box(x, y, z, [0.006, -0.036, 0.0], [0.036, 0.02, 0.044], 0.016)
        d = smin(d, limb(x, y, z, [0, -0.05, -0.008], [0.004, -0.15, -0.045], 0.03, 0.029), 0.03)
        for (let k = 0; k < 4; k++) {
            const c = 0.033 - k * 0.0215, long = [0.94, 1, 0.97, 0.84][k]!
            let q = limb(x, y, z, [0.039, -0.028, c], [0.037, 0.014 * long, c - 0.003], 0.0125, 0.0112)
            q = smin(q, limb(x, y, z, [0.037, 0.014 * long, c - 0.003], [0.006, 0.033 * long, c - 0.004], 0.0112, 0.0105), 0.006)
            q = smin(q, limb(x, y, z, [0.006, 0.033 * long, c - 0.004], [-0.018, 0.017, c - 0.004], 0.0105, 0.0095), 0.006)
            d = smin(d, q, 0.0045)
            // A knuckle.
            d = smin(d, egg(x, y, z, [0.039, -0.03, c], [0.0115, 0.013, 0.0105]), 0.008)
        }
        // The palm closes around the stick.
        d = smin(d, limb(x, y, z, [0.004, -0.006, -0.036], [0.004, -0.006, 0.03], 0.021, 0.021), 0.01)
        d = smin(d, limb(x, y, z, [-0.02, -0.05, 0.02], [-0.033, -0.014, 0.046], 0.018, 0.0135), 0.016)
        d = smin(d, limb(x, y, z, [-0.033, -0.014, 0.046], [-0.012, 0.024, 0.05], 0.0132, 0.0105), 0.006)
        return d
    }, [-0.07, -0.17, -0.1], [0.07, 0.07, 0.085], 0.0048)
    const fold = (x: number, y: number, z: number) => 0.007 * Math.sin(y * 78 + n3(x * 14, y * 9, z * 14) * 10) * Math.exp(-(((y + 0.3) / 0.12) ** 2)) + 0.009 * (n3(x * 11, y * 11, z * 11) - 0.5)
    const sleeve = blob((x0, y, z) => { const x = x0 * s; return smax(limb(x, y, z, [0.004, -0.15, -0.045], [0.06, -0.62, -0.3], 0.05, 0.078) + fold(x, y, z), y + 0.142, 0.006) }, [-0.2, -0.74, -0.42], [0.2, -0.12, 0.06], 0.012)
    const cuff = blob((x0, y, z) => { const x = x0 * s; return smax(limb(x, y, z, [0.0, -0.115, -0.03], [0.006, -0.18, -0.055], 0.0385, 0.041), Math.abs(y + 0.14) - 0.022, 0.004) }, [-0.08, -0.2, -0.12], [0.08, -0.1, 0.04], 0.007)
    return { hand: part3d(hand, { ...SKIN, color: '#cf9a78' }), arm: rig3d([part3d(sleeve, { ...SUIT, color: '#3a3a40' }), part3d(cuff, LINEN)]) }
}

// ── The gliders of 1900 and 1901 ────────────────────────────────────────────

export interface GliderMove { warp?: number; bend?: number; pitch?: number; time?: number; flutter?: number; slide?: number }
export interface Glider extends Rigged { move: (m: GliderMove) => void; gap: number; chord: number; half: number }
export function glider(year: 1900 | 1901, options: Man & { pilot?: boolean } = {}): Glider {
    const first = year === 1900, half = first ? 2.62 : 3.35, chord = first ? 1.52 : 2.13, gap = first ? 1.42 : 1.46, flex = new Flex(), hole = first ? 0.3 : 0.28
    const bays = first ? 14 : 20, end = first ? 0.86 : 1
    const base: WingShape = { half, chord, nose: 0, z: 0, bays, camber: first ? 0.045 : 0.072, peak: first ? 0.34 : 0.24, droop: first ? 0.02 : 0.1, front: first ? [0.3, 0.22] : [0.34, 0.3], rear: first ? [0.2, 0.12] : [0.55, 0.36], sag: first ? 0.018 : 0.013, scallop: first ? 0.03 : 0.035, end }
    const shapes: WingShape[] = [{ ...base, from: -half, to: -hole }, { ...base, from: hole, to: half }, { ...base, z: gap }]
    const low = surface(base), high = surface({ ...base, z: gap }), wood: Mesh3D[] = [], ribs: Mesh3D[] = [], wires: Mesh3D[] = [], metal: Mesh3D[] = [], hem: Mesh3D[] = []
    const rear = first ? 0.86 : 0.66
    // `end` cuts the cloth, so a place of the chord is its part of the cloth.
    const place = (at: typeof low, x: number, c: number, dz = 0): Vec3 => { const q = at(x, c / end, true); return [q[0], q[1], q[2] + dz] }
    for (const [at, gapped] of [[low, true], [high, false]] as const) {
        const runs: [number, number][] = gapped ? [[-half, -hole], [hole, half]] : [[-half, half]]
        for (const [a, b] of runs) {
            const along = (c: number, dz: number, n = 40) => Array.from({ length: n + 1 }, (_, i) => place(at, spread(i / n, a, b, half), c, dz))
            hem.push(tube(along(0, 0), 0.02, { sides: 9 }))
            hem.push(tube(along(end * 0.999, 0), 0.007, { sides: 5 }))
            if (!first) hem.push(...[a, b].filter((x) => Math.abs(x) > half - 0.01).map((x) => tube(Array.from({ length: 12 }, (_, k) => at(x * 0.999, k / 11, true)), 0.012, { sides: 6 })))
        }
        wood.push(tube(Array.from({ length: 41 }, (_, i) => place(at, lerp(-half * 0.97, half * 0.97, i / 40), rear * (first ? 0.97 : 1), -0.022)), 0.02, { sides: 8 }))
        for (let i = 1; i < bays; i++) {
            const x = lerp(-half, half, i / bays)
            if (gapped && Math.abs(x) < hole - 0.02) continue
            // The ribs of 1900 stick out behind the cloth.
            const long = first ? 1.0 : 0.985
            ribs.push(tube(Array.from({ length: 11 }, (_, k) => { const q = at(x, lerp(-0.02, long / end, k / 10), true); return [q[0], q[1], q[2] - 0.011] as Vec3 }), 0.012, { sides: 6, flat: 0.55 }))
        }
    }
    const posts = first ? [-2.42, -1.45, -0.48, 0.48, 1.45, 2.42] : [-3.1, -1.9, -0.64, 0.64, 1.9, 3.1]
    for (const x of posts) for (const c of [0.002, rear]) {
        const a = place(low, x, c), b = place(high, x, c)
        wood.push(stick(a, b, 0.032, 0.048))
        metal.push(fitting(a, 0.05, 0.035), fitting(b, 0.05, 0.035))
    }
    for (let i = 0; i < posts.length - 1; i++) for (const c of [0.01, rear]) wires.push(wire(place(low, posts[i]!, c), place(high, posts[i + 1]!, c), 0.004, 6), wire(place(high, posts[i]!, c), place(low, posts[i + 1]!, c), 0.004, 6))
    for (const x of posts) if (Math.abs(x) < 1) wires.push(wire(place(low, x, 0.01), place(high, x, rear), 0.004, 2), wire(place(high, x, 0.01), place(low, x, rear), 0.004, 2))
    // The place of the pilot: two rails, the bar for the feet, and cross pieces.
    for (const x of [-hole, hole]) wood.push(stick([x, 0.05, 0.02], place(low, x, 0.985), 0.034, 0.03))
    for (const c of [0.06, 0.3, 0.62, 0.84]) { const a = place(low, -hole, c, -0.03), b = place(low, hole, c, -0.03); wood.push(stick(a, b, 0.03, 0.028)) }
    // The rudder in front: a flat plane that bends. It stands on runners that curve up as those of a sled.
    const E = first ? { half: 0.42, chord: 1.36, y: 2.1, z: 0.1 } : { half: 0.78, chord: 1.1, y: 1.72, z: 0.44 }
    const front: WingShape = { half: E.half, chord: E.chord, nose: E.y, z: E.z, bays: first ? 2 : 6, camber: 0.02, front: [0.06, 0.04], rear: [0.06, 0.04], sag: 0.012 }, frontAt = surface(front)
    const nose: Mesh3D[] = []
    if (first) {
        for (const x of [-E.half, E.half]) wood.push(stick([x, 0.05, 0.015], [x, E.y + 0.12, E.z + 0.01], 0.03, 0.03))
        for (const y of [E.y, E.y - E.chord, 0.35]) wood.push(stick([-E.half, y, lerp(0.015, E.z, y / E.y)], [E.half, y, lerp(0.015, E.z, y / E.y)], 0.026, 0.026))
        for (const x of [-0.34, 0.34]) { wood.push(stick(place(high, x * 1.3, 0.005), [x * 1.2, E.y - 0.45, E.z + 0.02], 0.034, 0.03)) }
    } else {
        for (const x of [-0.34, 0.34]) {
            wood.push(tube(curve([[x, -1.5, -0.06], [x, -0.2, -0.085], [x * 1.02, 0.5, -0.06], [x * 1.06, 1.05, 0.12], [x * 1.1, 1.36, 0.42]], 26), 0.02, { sides: 8, flat: 0.8 }))
            wood.push(stick(place(high, x, 0.005), [x * 1.15, 1.46, 0.36], 0.036, 0.03), stick([x, 0.02, 0.0], [x * 1.1, 1.3, 0.4], 0.026, 0.024), stick(place(high, x * 1.9, 0.005), [x * 1.2, 1.24, 0.38], 0.026, 0.024))
        }
        for (const [y, z] of [[0.42, -0.05], [0.9, 0.06], [1.33, 0.4]] as const) wood.push(stick([-0.36, y, z], [0.36, y, z], 0.024, 0.024))
        wires.push(wire(place(low, -1.9, 0.01), [-0.4, 1.36, 0.42]), wire(place(low, 1.9, 0.01), [0.4, 1.36, 0.42]))
    }
    nose.push(tube(Array.from({ length: 15 }, (_, i) => frontAt(lerp(-E.half, E.half, i / 14), 0, true)), 0.014, { sides: 7 }), tube(Array.from({ length: 15 }, (_, i) => frontAt(lerp(-E.half, E.half, i / 14), 1, true)), 0.009, { sides: 6 }), tube(Array.from({ length: 15 }, (_, i) => { const q = frontAt(lerp(-E.half, E.half, i / 14), 0.3, true); return [q[0], q[1], q[2] - 0.012] as Vec3 }), 0.014, { sides: 6 }))
    const noseRibs = Array.from({ length: first ? 3 : 7 }, (_, i) => { const x = lerp(-E.half, E.half, i / (first ? 2 : 6)) * 0.995; return tube(Array.from({ length: 7 }, (_, k) => { const q = frontAt(x, k / 6, true); return [q[0], q[1], q[2] - 0.009] as Vec3 }), 0.01, { sides: 6, flat: 0.6 }) })
    const stuff = (w: WingShape, seed: number) => muslin(w, { color: first ? '#e9dfc9' : '#eae1cc', through: 0.6, rib: 0.16, spars: [rear / end], seams: true, seed })
    const hinge: Vec3 = first ? [0, E.y - 0.5, E.z] : [0, 1.36, E.z]
    let lift = 0
    const rudder = rig3d([part3d(cloth(front, 8), muslin(front, { color: '#ece3cf', through: 0.6, rib: 0.16, spars: [0.3] })), part3d(merge(...nose, ...noseRibs), SPRUCE)], () => { const c = Math.cos(lift), s = Math.sin(lift); return [1, 0, 0, 0, 0, c, -s, hinge[1] - hinge[1] * c + hinge[2] * s, 0, s, c, hinge[2] - hinge[1] * s - hinge[2] * c] as unknown as Pose3D })
    const parts: Part3D[] = [
        ...shapes.map((w, i) => part3d(flex.mesh(cloth(w, 12), true), i < 2 ? { ...stuff(w, i * 11), shadow: false } : stuff(w, i * 11))),
        part3d(flex.mesh(merge(...wood)), SPRUCE), part3d(flex.mesh(merge(...ribs), true), { ...SPRUCE, color: '#a5763f' }), part3d(flex.mesh(merge(...hem), true), { color: '#e2d6bb', rough: 0.95 }), part3d(flex.mesh(merge(...wires)), WIRE), part3d(flex.mesh(merge(...metal)), IRON), rudder,
    ]
    let slide = 0
    if (options.pilot !== false) parts.push(man({ shirt: options.shirt, cap: options.cap, moustache: options.moustache }, () => pose3d({ at: [0, (first ? 0.12 : 0.06) + slide, slide * 0.12], turn: [-slide * 0.35, 0, 0], scale: first ? 0.98 : 1 })))
    const bent = (x: number, y: number, z: number, m: GliderMove): Vec3 => {
        const q = x / half, a = (m.warp ?? 0) * q * Math.abs(q) ** 0.35, into = clamp(-y / chord, 0, 1.1)
        return [x, y, z + a * into * chord + (m.bend ?? 0) * q * q]
    }
    const move = (m: GliderMove) => {
        lift = m.pitch ?? 0
        slide = m.slide ?? 0
        const t = m.time ?? 0, f = m.flutter ?? 1
        flex.bend((x, y, z) => bent(x, y, z, m), (x, y, z) => { const o = bent(x, y, z, m), v = clamp(-y / chord); return [o[0], o[1], o[2] + f * 0.011 * v ** 3 * (Math.sin(x * 8.4 + t * 23) + 0.7 * Math.sin(x * 3.1 - t * 14.3))] })
    }
    return { solid: rig3d(parts), flex, move, gap, chord, half }
}

// ── The Flyer of 1903 ───────────────────────────────────────────────────────

export interface FlyerMove { warp?: number; bend?: number; elevator?: number; rudder?: number; time?: number }
export interface Flyer extends Rigged { move: (m: FlyerMove) => void; half: number; gap: number; heart: Vec3 }
const HUB = { x: 1.575, y: -2.17, z: 1.08, r: 1.295 }

/** A place of a blade: v from the hub to the end, and e across it from -0.5 to 0.5. */
function bladeAt(hand: number, v: number, e: number): Vec3 {
    const r = HUB.r * (0.02 + 0.98 * v), w = lerp(0.052, 0.21, smoothstep(clamp(v / 0.9)) ** 1.15), twist = Math.atan2(0.62, Math.max(0.1, v) * 2.35), x = (e + 0.12) * w
    return [hand * x * Math.cos(twist), -x * Math.sin(twist), r]
}
/** One blade, from the hub up along z. The wind of the blade comes from +y. It is wide near its end, and the end is round. */
function blade(hand: number): Mesh3D {
    const outline = (u: number) => {
        // The width: narrow at the hub, wide at nine tenths, with round corners at the end.
        const body = lerp(0.052, 0.2, smoothstep(clamp(u / 0.9)) ** 1.15), end = u > 0.94 ? Math.sqrt(Math.max(0, 1 - ((u - 0.94) / 0.06) ** 2.4)) : 1
        return Math.max(0.004, body * (0.35 + 0.65 * end) * (u > 0.985 ? Math.max(0.05, end) : 1))
    }
    const rings = Array.from({ length: 23 }, (_, i) => {
        const u = i / 22, r = HUB.r * (0.02 + 0.98 * u), w = outline(u), twist = Math.atan2(0.62, Math.max(0.1, u) * 2.35), thick = lerp(0.034, 0.009, Math.sqrt(u))
        const c = Math.cos(twist), s = Math.sin(twist)
        // The blade is thinner behind than in front, and a little hollow below.
        return Array.from({ length: 12 }, (_, k) => {
            const a = k / 12 * TAU, e = Math.cos(a) * 0.5, x = (e + 0.12) * w, y = Math.sin(a) * thick * (0.55 + 0.45 * Math.cos(a)) - 0.12 * w * (1 - 4 * e * e) * -0.35
            return [hand * (x * c - y * s), -(x * s + y * c), r] as Vec3
        })
    })
    return loft(hand > 0 ? rings : rings.map((ring) => [...ring].reverse()))
}

/** A propeller in motion: many faint copies of the true blades over the time that a shutter is open, and a fainter disc. */
function propeller(hand: number, turn: (t: number) => number, fast: (t: number) => boolean): Part3D {
    const one = blade(hand), two = merge(one, [one, pose3d({ turn: [0, Math.PI, 0] })]), hub = merge([lathe([[0, -0.06], [0.05, -0.06], [0.055, -0.02], [0.055, 0.05], [0.03, 0.06], [0.03, 0.09], [0, 0.09]], { sides: 18 }), pose3d({ turn: [Math.PI / 2, 0, 0] })])
    const COPIES = 17, OPEN = 0.54, flat = sheet((u, v): Vec3 => bladeAt(hand, v, u - 0.5), 3, 9), pair = merge(flat, [flat, pose3d({ turn: [0, Math.PI, 0] })])
    const ghosts = Array.from({ length: COPIES }, (_, k) => {
        // Soft in time: the first and the last copies are fainter. Soft across the blade, so that no copy has an edge.
        const u = (k + 0.5) / COPIES * 2 - 1, weight = Math.pow(1 - u * u, 1.1) * 0.3
        return part3d(pair, { color: '#7d7974', rough: 0.9, clear: (q, v) => weight * Math.sin(Math.PI * clamp(q)) * (1 - smoothstep(clamp((v - 0.93) / 0.07))) * smoothstep(clamp(v / 0.1)) }, (t) => pose3d({ turn: [0, hand * turn(t) + u * OPEN / 2, 0] }))
    })
    for (const g of ghosts) g.visible = fast
    const disc = part3d(sheet((u, v): Vec3 => { const r = HUB.r * (0.06 + 0.94 * v), a = u * TAU; return [Math.cos(a) * r, 0, Math.sin(a) * r] }, 64, 16), { color: '#968f86', rough: 0.9, clear: (_, v) => (0.1 * smoothstep(clamp(v / 0.2)) + 0.1 * Math.exp(-(((v - 0.93) / 0.035) ** 2))) * (1 - smoothstep(clamp((v - 0.93) / 0.07))) })
    disc.visible = fast
    const still = part3d(two, SILVER, (t) => pose3d({ turn: [0, hand * turn(t), 0] }))
    still.visible = (t) => !fast(t)
    return rig3d([part3d(hub, IRON), still, disc, ...ghosts], pose3d({ at: [0, 0, 0] }))
}

export function flyer1903(options: { spin?: (t: number) => number; fast?: (t: number) => boolean; pilot?: boolean; through?: number; rib?: number } = {}): Flyer {
    const flex = new Flex(), half = 6.15, chord = 1.98, gap = 1.88, bays = 38
    const base: WingShape = { half, chord, nose: 0, z: 0, bays, camber: 0.05, peak: 0.28, droop: 0.254, front: [0.26, 0.2], rear: [1.15, 0.85], sag: 0.014, scallop: 0.035 }
    const upper: WingShape = { ...base, z: gap }, low = surface(base), high = surface(upper), REAR = 0.63
    const wood: Piece[] = [], wires: Piece[] = [], metal: Piece[] = [], hem: Piece[] = [], black: Piece[] = [], iron: Piece[] = [], cast: Piece[] = [], brass: Piece[] = []
    const at = (f: typeof low, x: number, c: number, dz = 0): Vec3 => { const q = f(x, c, true); return [q[0], q[1], q[2] + dz] }
    for (const f of [low, high]) {
        hem.push(tube(Array.from({ length: 65 }, (_, i) => f(spread(i / 64, -half, half, half), 0, true)), 0.02, { sides: 9 }))
        hem.push(tube(Array.from({ length: 161 }, (_, i) => f(spread(i / 160, -half, half, half), 1)), 0.006, { sides: 4 }))
        for (const x of [-half, half]) hem.push(tube(Array.from({ length: 12 }, (_, k) => f(x * 0.9995, k / 11, true)), 0.013, { sides: 6 }))
        // The rear spar is in a pocket of the cloth.
        hem.push(tube(Array.from({ length: 49 }, (_, i) => at(f, lerp(-half * 0.975, half * 0.975, i / 48), REAR, -0.014)), 0.019, { sides: 7, flat: 0.8 }))
    }
    const posts = [-5.88, -4.05, -2.4, -0.68, 0.68, 2.4, 4.05, 5.88]
    for (const x of posts) for (const c of [0.004, REAR]) {
        const a = at(low, x, c, 0.01), b = at(high, x, c, -0.01)
        wood.push(stick(a, b, 0.03, 0.05))
        metal.push(fitting(a, 0.05, 0.045), fitting([b[0], b[1], b[2] - 0.022], 0.05, 0.045))
    }
    for (let i = 0; i < posts.length - 1; i++) for (const c of [0.004, REAR]) {
        if (i === 3 && c > 0.5) continue
        wires.push(wire(at(low, posts[i]!, c), at(high, posts[i + 1]!, c), 0.004, 6), wire(at(high, posts[i]!, c), at(low, posts[i + 1]!, c), 0.004, 6))
    }
    for (const x of [-2.4, -0.68, 0.68, 2.4]) wires.push(wire(at(low, x, 0.004), at(high, x, REAR), 0.004, 2), wire(at(high, x, 0.004), at(low, x, REAR), 0.004, 2))
    // The wires of the warp, on pulleys at the rear corners.
    for (const s of [-1, 1]) wires.push(wire(at(high, s * 5.88, REAR), at(low, s * 2.5, REAR, 0.05), 0.004, 6), wire(at(low, s * 2.5, REAR, 0.05), [s * 0.2, -0.9, 0.14], 0.004, 4), wire(at(high, s * 5.88, REAR), at(high, 0, REAR, -0.02), 0.004, 8))

    // The undercarriage: two runners that bend up in front, their posts, and cross pieces.
    const S = 0.72, zs = -0.4
    for (const s of [-1, 1]) {
        const x = s * S
        wood.push(tube(curve([[x, -1.95, zs], [x, -0.6, zs], [x, 0.8, zs], [x, 1.7, zs], [x, 1.98, zs + 0.03], [x, 2.12, zs + 0.17], [x, 2.15, zs + 0.5], [x, 2.15, 0.66]], 44), 0.023, { sides: 8 }))
        for (const y of [-0.02, -1.25]) wood.push(stick([x, y, 0], [x, y, zs], 0.028, 0.034))
        wood.push(stick([x, -0.02, 0], [x, -0.72, zs], 0.02, 0.024), stick([x, -1.25, 0], [x, -0.6, zs], 0.02, 0.024))
        // From the upper wing down to the front of the runners, and from the lower wing out to the elevator.
        wood.push(stick(at(high, x, 0.004), [x, 2.0, zs + 0.02], 0.034, 0.046), stick([x * 0.97, 0.02, 0.03], [x * 0.97, 2.12, 0.66], 0.03, 0.026), stick([x * 0.97, 0.02, 0.12], [x * 0.97, 2.1, 0.74], 0.024, 0.022))
        wires.push(wire(at(low, s * 2.4, 0.004), [x, 1.98, zs]), wire(at(high, s * 2.4, 0.004), [x, 2.12, 0.66]), wire([x, 0, 0], [x, 2.0, zs]), wire([x, -1.25, 0], [x, -0.02, zs]), wire(at(low, s * 4.05, 0.004, -0.02), [x, -0.02, zs]))
    }
    for (const [y, z] of [[-1.9, zs], [-0.02, zs], [1.6, zs], [0.42, 0.14], [1.2, 0.38]] as const) wood.push(stick([-S, y, z], [S, y, z], 0.026, 0.026))
    wood.push(stick([-S, 0.02, 0.06], [S, 0.02, 0.06], 0.05, 0.03))

    // The cradle for the hips, the board for the feet, the lever of the elevator.
    const PX = -0.36
    wood.push(stick([PX - 0.24, -1.62, 0.1], [PX + 0.24, -1.62, 0.1], 0.04, 0.03), stick([PX - 0.15, 0.36, 0.02], [PX - 0.15, 0.4, 0.3], 0.024, 0.024), stick([PX - 0.2, 0.36, 0.02], [PX + 0.3, 0.36, 0.02], 0.03, 0.03))
    // A padded saddle on a slide: it goes from side to side with the hips.
    for (const s of [-1, 1]) {
        wood.push(tube(curve([[PX + s * 0.17, -0.6, 0.12], [PX + s * 0.215, -0.66, 0.175], [PX + s * 0.225, -0.75, 0.2], [PX + s * 0.215, -0.84, 0.175], [PX + s * 0.17, -0.9, 0.12]], 14), 0.015, { sides: 8 }))
        wires.push(wire([PX + s * 0.225, -0.75, 0.19], at(low, s * 1.4, 0.45, 0.06)), wire(at(low, s * 1.4, 0.45, 0.06), at(low, s * 2.4, REAR, 0.04), 0.004, 4))
    }
    for (const y of [-0.6, -0.9]) wood.push(stick([PX - 0.2, y, 0.115], [PX + 0.2, y, 0.115], 0.03, 0.02))

    // The engine lies to starboard: a black crankcase, four cylinders whose heads look at the pilot, the flywheel behind.
    const EX = 0.5, EZ = 0.29
    black.push([block(0.34, 0.62, 0.3, 0.03), pose3d({ at: [EX + 0.04, -0.55, EZ - 0.04] })] )
    for (let k = 0; k < 4; k++) {
        const y = -0.34 - k * 0.145
        iron.push([lathe([[0.0, 0], [0.066, 0], [0.066, 0.2], [0.058, 0.22], [0, 0.22]], { sides: 18 }), pose3d({ at: [EX - 0.1, y, EZ + 0.0], turn: [0, -Math.PI / 2, 0] })] )
        for (let r = 0; r < 4; r++) cast.push([lathe([[0.066, 0], [0.073, 0.003], [0.073, 0.009], [0.066, 0.012]], { sides: 18 }), pose3d({ at: [EX - 0.13 - r * 0.035, y, EZ], turn: [0, -Math.PI / 2, 0] })] )
        cast.push(rod([EX - 0.29, y, EZ + 0.06], [EX - 0.29, y, EZ + 0.15], 0.014), rod([EX - 0.29, y + 0.03, EZ - 0.05], [EX - 0.29, y + 0.03, EZ + 0.04], 0.018))
        cast.push([lathe([[0, 0], [0.04, 0], [0.04, 0.012], [0, 0.012]], { sides: 14 }), pose3d({ at: [EX + 0.215, y, EZ - 0.02], turn: [0, Math.PI / 2, 0] })] )
    }
    black.push([block(0.16, 0.6, 0.05, 0.015), pose3d({ at: [EX - 0.17, -0.55, EZ + 0.125] })] )
    brass.push(tube(curve([[EX - 0.16, -0.3, EZ + 0.14], [EX - 0.14, -0.2, EZ + 0.32], [0.3, -0.16, 0.55], [0.22, -0.1, 0.5], [0.2, -0.06, 0.4]], 22), 0.017, { sides: 8 }))
    black.push(tube(curve([[0.2, -0.06, 0.3], [0.26, -0.14, 0.12], [EX - 0.05, -0.22, 0.14]], 14), 0.02, { sides: 8 }))
    cast.push([lathe([[0, -0.028], [0.055, -0.028], [0.06, -0.016], [0.15, -0.014], [0.16, -0.03], [0.196, -0.03], [0.2, -0.022], [0.2, 0.022], [0.196, 0.03], [0.16, 0.03], [0.15, 0.014], [0.06, 0.016], [0.055, 0.028], [0, 0.028]], { sides: 44 }), pose3d({ at: [EX, -0.905, EZ], turn: [Math.PI / 2, 0, 0] })] )
    for (const s of [-1, 1]) wood.push(stick([EX + s * 0.18, -0.1, 0.075], [EX + s * 0.18, -1.25, 0.1], 0.04, 0.05))
    black.push([block(0.12, 0.13, 0.15, 0.02), pose3d({ at: [EX - 0.16, -0.93, EZ - 0.12] })] )
    // The radiator: flat tubes from wing to wing, on the strut between the pilot and the engine. The tank is a small flask.
    for (let k = 0; k < 4; k++) black.push(stick([0.145 + k * 0.034, -0.05, 0.12], [0.145 + k * 0.034, -0.05, 1.74], 0.028, 0.05))
    black.push([block(0.16, 0.09, 0.06, 0.02), pose3d({ at: [0.196, -0.05, 1.76] })] , [block(0.15, 0.08, 0.08, 0.02), pose3d({ at: [0.196, -0.05, 0.12] })] )
    wood.push(stick([0.09, -0.02, 0.02], [0.09, -0.02, 1.86], 0.034, 0.05))
    black.push([lathe([[0, 0], [0.02, 0.01], [0.052, 0.05], [0.055, 0.07], [0.055, 0.36], [0.048, 0.38], [0.014, 0.41], [0, 0.41]], { sides: 20 }), pose3d({ at: [-0.6, -0.1, 1.34] })] )
    brass.push(tube(curve([[-0.6, -0.1, 1.35], [-0.65, -0.03, 1.1], [-0.655, 0.0, 0.6], [-0.655, 0.02, 0.12], [-0.62, 0.05, 0.02], [-0.3, 0.06, 0.0], [0.2, 0.06, 0.01], [0.36, -0.06, 0.1], [0.42, -0.2, 0.2]], 36), 0.007, { sides: 6 }))

    // Two shafts behind the wings. Chains run to them in tubes, and the chain to port crosses itself.
    for (const s of [-1, 1]) {
        const x = s * HUB.x, y0 = -0.98, y1 = HUB.y + 0.07, z = HUB.z
        black.push(rod([x, y0 + 0.02, z], [x, y1, z], 0.02, 12))
        for (const y of [y0 + 0.02, y1 + 0.03]) { black.push(rod([x, y, z], at(high, x, REAR, -0.02), 0.014), rod([x, y, z], at(low, x, REAR, 0.02), 0.014)) }
        for (const dx of [-0.34, 0.34]) black.push(rod([x, y1 + 0.05, z], at(high, x + dx, REAR, -0.02), 0.009, 6))
        // The wheel of the chain.
        const R = 0.132
        iron.push([tube(Array.from({ length: 33 }, (_, i) => { const a = i / 32 * TAU; return [Math.cos(a) * R, 0, Math.sin(a) * R] as Vec3 }), 0.013, { sides: 8 }), pose3d({ at: [x, y0, z] })] )
        for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3; iron.push([rod([0, 0, 0], [Math.cos(a) * R, 0, Math.sin(a) * R], 0.009, 6), pose3d({ at: [x, y0, z] })] ) }
        iron.push([lathe([[0, -0.03], [0.034, -0.03], [0.034, 0.03], [0, 0.03]], { sides: 14 }), pose3d({ at: [x, y0, z], turn: [Math.PI / 2, 0, 0] })] )
        const dx = x - EX, dz = z - EZ, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, cross = s < 0 ? -1 : 1
        const q = (u: number, k: number): Vec3 => [EX + dx * u + nx * k, y0, EZ + dz * u + nz * k]
        for (const k of [-1, 1]) {
            black.push(rod(q(0.14, k * 0.05), q(0.9, k * cross * 0.06), 0.0145, 8))
            // The chain: links that come out of the tubes near the wheels.
            for (const [a, b, ka, kb] of [[0.0, 0.16, 0.06, 0.05], [0.86, 1.0, 0.07 * cross, R * cross]] as const) iron.push(tube(Array.from({ length: 9 }, (_, i) => q(lerp(a, b, i / 8), k * lerp(ka, kb, i / 8))), (u) => 0.0085 + 0.0035 * Math.abs(Math.sin(u * 26)), { sides: 6 }))
        }
        for (const u of [0.35, 0.62]) black.push(rod(q(u, -0.06), q(u, 0.06), 0.011, 6))
    }
    iron.push([lathe([[0, -0.02], [0.062, -0.02], [0.066, 0], [0.062, 0.02], [0, 0.02]], { sides: 20 }), pose3d({ at: [EX, -0.98, EZ], turn: [Math.PI / 2, 0, 0] })] )

    // The booms of the rudders.
    const RY = -3.42, RX = 0.23
    for (const s of [-1, 1]) {
        wood.push(stick(at(high, s * 0.62, REAR, -0.05), [s * 0.1, RY + 0.06, 1.72], 0.026, 0.026), stick([s * S, -1.9, zs], [s * 0.12, RY + 0.06, -0.27], 0.026, 0.026), stick([s * 0.68, -1.25, 0.02], [s * 0.16, RY + 0.06, -0.24], 0.018, 0.018))
        wires.push(wire(at(high, s * 2.4, REAR), [s * 0.1, RY, 1.72]), wire(at(low, s * 2.4, REAR), [s * 0.12, RY, -0.26]), wire(at(high, s * 0.62, REAR), [s * 0.12, RY, -0.26]), wire(at(low, s * 0.68, REAR), [s * 0.1, RY, 1.72]))
    }
    for (const z of [1.72, -0.27]) wood.push(stick([-RX, RY, z], [RX, RY, z], 0.026, 0.026))
    wood.push(stick([0, RY + 0.06, 1.72], [0, RY + 0.06, -0.27], 0.028, 0.034))
    let yaw = 0, lift = 0
    const fin = merge(sheet((u, v): Vec3 => { const z = lerp(-0.3, 1.76, v), q = Math.min(v, 1 - v), r = q < 0.045 ? 0.05 * (1 - Math.sqrt(Math.max(0, 1 - (1 - q / 0.045) ** 2))) : 0; return [0.006 * Math.sin(v * Math.PI * 4) * Math.sin(u * Math.PI), RY + 0.02 - u * (0.47 - r), z] }, 8, 24))
    const fins = rig3d([-RX, RX].flatMap((x) => [
        part3d(fin, { color: '#ece2cb', rough: 0.95, shadow: false, through: options.through ?? 0.55, texture: (u, v) => { let k = 1; for (const a of [0.02, 0.25, 0.5, 0.75, 0.98]) k -= 0.16 * Math.exp(-(((v - a) * 2.06) ** 2) / 0.0005); for (const a of [0.02, 0.98]) k -= 0.18 * Math.exp(-(((u - a) * 0.47) ** 2) / 0.0004); return k * (0.96 + 0.06 * noise(u * 9 + x * 30, v * 30)) } }, () => { const c = Math.cos(yaw), s = Math.sin(yaw); return [c, -s, 0, x + s * RY, s, c, 0, RY - c * RY, 0, 0, 1, 0] as unknown as Pose3D }),
        part3d(merge(stick([0, RY + 0.02, -0.3], [0, RY + 0.02, 1.76], 0.024, 0.024), rod([0, RY - 0.45, -0.27], [0, RY - 0.45, 1.73], 0.009), rod([0, RY + 0.02, 1.76], [0, RY - 0.44, 1.75], 0.011), rod([0, RY + 0.02, -0.3], [0, RY - 0.44, -0.29], 0.011), rod([0, RY + 0.02, 0.73], [0, RY - 0.45, 0.73], 0.009)), { ...SPRUCE, shadow: false }, () => { const c = Math.cos(yaw), s = Math.sin(yaw); return [c, -s, 0, x + s * RY, s, c, 0, RY - c * RY, 0, 0, 1, 0] as unknown as Pose3D }),
    ]))

    // The elevator in front: two planes with the ends of a boat, on one pivot.
    const ez = 0.66, ey = 2.12, eh = 1.83, ec = 0.76, plane = (z: number) => (x: number, v: number): Vec3 => {
        const q = clamp((Math.abs(x) - 1.12) / (eh - 1.12)), w = Math.pow(1 - q ** 2, 0.62), mid = ey + 0.06 * q
        const y = mid + ec / 2 * w * (1 - 2 * v), c = (ey + ec / 2 - y) / ec
        return [x, y, z + 0.035 * Math.sin(Math.PI * clamp(c)) + 0.012 * Math.sin(Math.PI * Math.abs(((x + eh) / 0.46) % 1)) ** 2 * Math.sin(Math.PI * v)]
    }
    const eMap = (u: number) => { const s = u * 2 - 1; return eh * Math.sign(s) * (1 - (1 - Math.abs(s)) ** 1.35) }
    const eCloth: Material3D = { color: '#ece2cb', rough: 0.95, through: options.through ?? 0.55, texture: (u, v) => { const x = eMap(u), f = ((x + eh) / 0.46) % 1, d = Math.min(f, 1 - f) * 0.46; let k = 1 - 0.2 * Math.exp(-d * d / 0.0003); k -= 0.16 * Math.exp(-(((v - 0.5) * ec) ** 2) / 0.0006); return k * (0.96 + 0.07 * noise(u * 30, v * 8)) } }
    const eWood: Mesh3D[] = [], eWires: Mesh3D[] = [], eHem: Mesh3D[] = []
    for (const z of [ez - 0.31, ez + 0.31]) { const p = plane(z); for (const v of [0, 1]) eHem.push(tube(Array.from({ length: 41 }, (_, i) => p(eMap(i / 40), v)), 0.011, { sides: 6 })) }
    for (const x of [-1.5, -0.72, 0, 0.72, 1.5]) for (const v of x === 0 || Math.abs(x) > 1 ? [0.5] : [0.14, 0.86]) eWood.push(stick(plane(ez - 0.31)(x, v), plane(ez + 0.31)(x, v), 0.02, 0.026))
    for (const s of [-1, 1]) eWires.push(wire(plane(ez - 0.31)(s * 0.72, 0.14), plane(ez + 0.31)(s * 1.5, 0.5)), wire(plane(ez + 0.31)(s * 0.72, 0.14), plane(ez - 0.31)(s * 1.5, 0.5)), wire(plane(ez - 0.31)(s * 0.72, 0.86), plane(ez + 0.31)(0, 0.5)), wire(plane(ez + 0.31)(s * 0.72, 0.86), plane(ez - 0.31)(0, 0.5)))
    const elevator = rig3d([
        part3d(sheet((u, v) => plane(ez - 0.31)(eMap(u), v), 40, 8), eCloth), part3d(sheet((u, v) => plane(ez + 0.31)(eMap(u), v), 40, 8), eCloth), part3d(merge(...eHem), { color: '#e2d6bb', rough: 0.95 }), part3d(merge(...eWood), SPRUCE), part3d(merge(...eWires), WIRE),
        part3d(merge(rod([-S, ey, ez], [S, ey, ez], 0.018, 10), [lathe([[0, -0.012], [0.08, -0.012], [0.085, 0], [0.08, 0.012], [0, 0.012]], { sides: 22 }), pose3d({ at: [-0.3, ey, ez], turn: [0, Math.PI / 2, 0] })]), BLACK),
    ], () => { const c = Math.cos(lift), s = Math.sin(lift); return [1, 0, 0, 0, 0, c, -s, ey - ey * c + ez * s, 0, s, c, ez - ey * s - ez * c] as unknown as Pose3D })

    const part = (list: readonly Piece[]) => merge(...list)
    const stuff = (seed: number) => muslin(base, { through: options.through ?? 0.55, rib: options.rib ?? 0.22, spars: [REAR], seams: true, seed })
    const spin = options.spin ?? (() => 0), fast = options.fast ?? (() => true)
    const body = rig3d([
        // The lower wing throws no shadow in the picture of the machine: at a flat angle it would fall on the wing itself. Its shadow on the ground is in PLATES.
        part3d(flex.mesh(cloth(base, 18), true), { ...stuff(3), shadow: false }), part3d(flex.mesh(cloth(upper, 18), true), stuff(17)), part3d(flex.mesh(part(hem), true), { color: '#e6dbc2', rough: 0.95, shadow: false }),
        part3d(flex.mesh(part(wood)), SPRUCE), part3d(flex.mesh(part(wires)), WIRE), part3d(flex.mesh(part(metal)), IRON),
        part3d(part(black), BLACK), part3d(part(iron), IRON), part3d(part(cast), CAST), part3d(part(brass), BRASS), fins, elevator,
        ...[-1, 1].map((s) => rig3d([propeller(s, spin, fast)], pose3d({ at: [s * HUB.x, HUB.y, HUB.z] }))),
    ])
    if (options.pilot !== false) body.add(man({ cap: true, moustache: true }, pose3d({ at: [PX, -0.02, 0.035] })))
    const bent = (x: number, y: number, z: number, m: FlyerMove): Vec3 => {
        const q = x / half, out = clamp((Math.abs(q) - 0.2) / 0.8), a = (m.warp ?? 0) * Math.sign(q) * out ** 1.3, into = clamp(-y / chord, 0, 1.05)
        return [x, y, z + a * into * chord + (m.bend ?? 0) * q * q]
    }
    const move = (m: FlyerMove) => {
        yaw = m.rudder ?? 0; lift = m.elevator ?? 0
        const t = m.time ?? 0
        flex.bend((x, y, z) => bent(x, y, z, m), (x, y, z) => { const o = bent(x, y, z, m), v = clamp(-y / chord); return [o[0], o[1], o[2] + 0.007 * v ** 3 * (Math.sin(x * 8.4 + t * 29) + 0.8 * Math.sin(x * 3.1 - t * 17))] })
    }
    return { solid: body, flex, move, half, gap, heart: [PX, -0.28, 0.3] }
}

