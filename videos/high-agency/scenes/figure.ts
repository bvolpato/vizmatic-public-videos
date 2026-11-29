// People. A body is made one time as cloth, boots and a head around a skeleton, and a pose bends it.
// The skin goes with the bones, so a knee or an elbow is cloth that bends and not two pieces.
import { mesh3d, Part3D, pose3d, part3d, rig3d, type Mesh3D, type Pose3D, type Material3D } from 'vizmatic/stage'
import { TAU, clamp, hash, lerp, type Vec3 } from '../kit'

const { lathe, merge } = mesh3d

// ── Vectors ─────────────────────────────────────────────────────────────────
export const add3 = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const dot3 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross3 = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len3 = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
export const unit3 = (a: Vec3): Vec3 => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const mixv = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
/** Three rows of a turn. */
export type M3 = readonly [number, number, number, number, number, number, number, number, number]
const mul3 = (a: M3, b: M3): M3 => { const o: number[] = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[c + 3]! + a[r * 3 + 2]! * b[c + 6]!); return o as unknown as M3 }
export const app3 = (m: M3, v: Vec3): Vec3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]
/** Columns a, b, c. */
const cols = (a: Vec3, b: Vec3, c: Vec3): M3 => [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]]
const transpose = (m: M3): M3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]
/** Lean forward (to +y), then to the right (+x), then turn to the left around z. */
export function turn3(lean = 0, side = 0, yaw = 0): M3 {
    const cl = Math.cos(lean), sl = Math.sin(lean), cs = Math.cos(side), ss = Math.sin(side), cy = Math.cos(yaw), sy = Math.sin(yaw)
    const x: M3 = [1, 0, 0, 0, cl, sl, 0, -sl, cl], y: M3 = [cs, 0, ss, 0, 1, 0, -ss, 0, cs], z: M3 = [cy, -sy, 0, sy, cy, 0, 0, 0, 1]
    return mul3(z, mul3(y, x))
}
export const poseOf = (m: M3, at: Vec3): Pose3D => [m[0], m[1], m[2], at[0], m[3], m[4], m[5], at[1], m[6], m[7], m[8], at[2]]

// ── A surface from distances ────────────────────────────────────────────────
type Field = (x: number, y: number, z: number) => number
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
/** A limb with its own radius at each end, and a flat factor for y. */
const limb = (a: Vec3, b: Vec3, ra: number, rb: number, flat = 1): Field => {
    const [dx, dy, dz] = sub3(b, a), l2 = dx * dx + dy * dy + dz * dz || 1
    return (x, y, z) => {
        const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / l2)
        return Math.hypot(px - dx * t, (py - dy * t) / flat, pz - dz * t) - (ra + (rb - ra) * t)
    }
}
const egg = (c: Vec3, r: Vec3): Field => {
    const least = Math.min(...r)
    return (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.hypot(a, b, d); return (k - 1) * least * (0.6 + 0.4 * Math.min(1, k)) }
}
const union = (k: number, ...list: Field[]): Field => (x, y, z) => { let d = list[0]!(x, y, z); for (let i = 1; i < list.length; i++) d = smin(d, list[i]!(x, y, z), k); return d }
const grid3 = (x: number, y: number, z: number): number => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = (u: number) => u * u * (3 - 2 * u), u = f(x - xi), v = f(y - yi), w = f(z - zi)
    const h = (a: number, b: number, c: number) => hash(a * 1.7 + b * 31.3 + c * 101.9)
    const p = (c: number) => lerp(lerp(h(xi, yi, c), h(xi + 1, yi, c), u), lerp(h(xi, yi + 1, c), h(xi + 1, yi + 1, c), u), v)
    return lerp(p(zi), p(zi + 1), w)
}
/** Folds of cloth: ridges that run across a limb. */
const folds = (f: Field, deep: number, fx = 9, fz = 24): Field => (x, y, z) => {
    const d = f(x, y, z)
    if (Math.abs(d) > 0.05) return d
    const n = grid3(x * fx + 7, y * fx + 3, z * fz + (x + y) * 9), m = grid3(x * fx * 2.3, y * fx * 2.3, z * fz * 1.6 + 40)
    return d - deep * (Math.abs(n - 0.5) * 2 - 0.5) - deep * 0.4 * (m - 0.5)
}

/** A mesh of the place where a field is zero. */
function surface(f: Field, lo: Vec3, hi: Vec3, h: number): Mesh3D {
    const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1
    const val = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number) => (k * ny + j) * nx + i
    // Far from the surface one look says enough for a whole block of cells.
    const S = 4
    for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
        const m = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), whole = Math.abs(m) > h * 5.5
        for (let c = k; c < Math.min(nz, k + S); c++) for (let b = j; b < Math.min(ny, j + S); b++) for (let a = i; a < Math.min(nx, i + S); a++) val[at(a, b, c)] = whole ? m : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h)
    }
    const index = new Int32Array(nx * ny * nz).fill(-1), p: number[] = [], n: number[] = [], uv: number[] = [], tri: number[] = []
    for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
        let sx = 0, sy = 0, sz = 0, count = 0
        const edge = (a: number, b: number, c: number, d: number, e: number, g: number) => {
            const u = val[at(i + a, j + b, k + c)]!, v = val[at(i + d, j + e, k + g)]!
            if (u < 0 === v < 0) return
            const t = u / (u - v)
            sx += a + (d - a) * t; sy += b + (e - b) * t; sz += c + (g - c) * t; count++
        }
        for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) { edge(0, b, c, 1, b, c); edge(b, 0, c, b, 1, c); edge(b, c, 0, b, c, 1) }
        if (count === 0) continue
        let x = lo[0] + (i + sx / count) * h, y = lo[1] + (j + sy / count) * h, z = lo[2] + (k + sz / count) * h
        const e = h * 0.6
        const grad = (): Vec3 => unit3([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)])
        let g = grad()
        const d = clamp(f(x, y, z), -h * 0.6, h * 0.6)
        x -= g[0] * d; y -= g[1] * d; z -= g[2] * d
        g = grad()
        index[at(i, j, k)] = p.length / 3
        p.push(x, y, z); n.push(...g); uv.push(x + y, z)
    }
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d) }
    for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) {
        const o = val[at(i, j, k)]! < 0
        if (o !== val[at(i + 1, j, k)]! < 0) quad(index[at(i, j - 1, k - 1)]!, index[at(i, j, k - 1)]!, index[at(i, j, k)]!, index[at(i, j - 1, k)]!, !o)
        if (o !== val[at(i, j + 1, k)]! < 0) quad(index[at(i - 1, j, k - 1)]!, index[at(i - 1, j, k)]!, index[at(i, j, k)]!, index[at(i, j, k - 1)]!, !o)
        if (o !== val[at(i, j, k + 1)]! < 0) quad(index[at(i - 1, j - 1, k)]!, index[at(i, j - 1, k)]!, index[at(i, j, k)]!, index[at(i - 1, j, k)]!, !o)
    }
    return { p: Float32Array.from(p), n: Float32Array.from(n), uv: Float32Array.from(uv), i: Uint32Array.from(tri), closed: true }
}

// ── The skeleton ────────────────────────────────────────────────────────────
// It stands at the origin and looks to +y. x is its right side. The arms hang at half height.
const THIGH = 0.43, SHIN = 0.42, UPPER = 0.29, FORE = 0.27
const PELVIS: Vec3 = [0, 0, 0.97], WAIST: Vec3 = [0, 0, 1.1], NECK: Vec3 = [0, -0.01, 1.49], HIP: Vec3 = [0.095, 0, 0.94], SHOULDER: Vec3 = [0.178, -0.01, 1.42]
const side = (v: Vec3, s: number): Vec3 => [v[0] * s, v[1], v[2]]
const ARM: Vec3 = unit3([0.72, 0, -0.69])
const KNEE: Vec3 = add3(HIP, [0.01, 0, -1], THIGH), ANKLE: Vec3 = add3(KNEE, [0.005, 0, -1], SHIN), ELBOW: Vec3 = add3(SHOULDER, ARM, UPPER), WRIST: Vec3 = add3(ELBOW, ARM, FORE)
/** The height of the ankle over the sole. */
export const ANKLE_UP = ANKLE[2]
const enum B { pelvis, chest, head, upperL, foreL, upperR, foreR, thighL, shinL, footL, thighR, shinR, footR }

export interface Foot { at: Vec3; yaw?: number; pitch?: number; roll?: number; knee?: Vec3 }
export interface Hand { at: Vec3; elbow?: Vec3 }
export interface Body {
    pelvis: Vec3
    /** Lean forward, lean to the right, turn to the left. */
    hips: Vec3
    chest: Vec3
    head: Vec3
    feet: readonly [Foot, Foot]
    hands: readonly [Hand, Hand]
}

function twoBones(a: Vec3, b: Vec3, l1: number, l2: number, pole: Vec3): { mid: Vec3; end: Vec3 } {
    const way = sub3(b, a), far = Math.min(Math.max(len3(way), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.002), dir = unit3(way)
    let out = sub3(pole, [dir[0] * dot3(pole, dir), dir[1] * dot3(pole, dir), dir[2] * dot3(pole, dir)] as Vec3)
    if (len3(out) < 1e-4) out = cross3(dir, [1, 0, 0])
    out = unit3(out)
    const c = (l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), s = Math.sqrt(Math.max(0, 1 - c * c))
    const mid: Vec3 = [0, 1, 2].map((k) => a[k]! + dir[k]! * l1 * c + out[k]! * l1 * s) as unknown as Vec3
    return { mid, end: add3(a, dir, far) }
}
const frame = (dir: Vec3, pole: Vec3): M3 => { const s = unit3(cross3(dir, pole)), up = unit3(cross3(s, dir)); return cols(s, dir, up) }
interface Bone { m: M3; from: Vec3; to: Vec3 }
/** The bones of a pose: each has its turn, and where its first joint goes. */
export interface Bones { list: Bone[]; joints: { knees: [Vec3, Vec3]; ankles: [Vec3, Vec3]; elbows: [Vec3, Vec3]; wrists: [Vec3, Vec3]; shoulders: [Vec3, Vec3]; head: Vec3; chest: Vec3 } }

export function bend(body: Body): Bones {
    const list: Bone[] = []
    const hips = turn3(...(body.hips as [number, number, number])), chest = turn3(...(body.chest as [number, number, number])), head = turn3(...(body.head as [number, number, number]))
    const waist = add3(body.pelvis, app3(hips, sub3(WAIST, PELVIS))), neck = add3(waist, app3(chest, sub3(NECK, WAIST)))
    list[B.pelvis] = { m: hips, from: PELVIS, to: body.pelvis }
    list[B.chest] = { m: chest, from: WAIST, to: waist }
    list[B.head] = { m: head, from: NECK, to: neck }
    const knees: Vec3[] = [], ankles: Vec3[] = [], elbows: Vec3[] = [], wrists: Vec3[] = [], shoulders: Vec3[] = []
    for (const k of [0, 1] as const) {
        const s = k === 0 ? -1 : 1
        // An arm. The elbow goes back and out, where it is not told otherwise.
        const shoulder = add3(waist, app3(chest, sub3(side(SHOULDER, s), WAIST))), hand = body.hands[k]
        const arm = twoBones(shoulder, hand.at, UPPER, FORE, hand.elbow ?? app3(chest, [0.5 * s, -1, -0.5])), pole0: Vec3 = [0, -1, 0]
        const rest = side(ARM, s), f0 = transpose(frame(rest, pole0))
        const d1 = unit3(sub3(arm.mid, shoulder)), d2 = unit3(sub3(arm.end, arm.mid)), hinge = unit3(sub3(arm.mid, mixv(shoulder, arm.end, 0.5)))
        list[k === 0 ? B.upperL : B.upperR] = { m: mul3(frame(d1, hinge), f0), from: side(SHOULDER, s), to: shoulder }
        list[k === 0 ? B.foreL : B.foreR] = { m: mul3(frame(d2, hinge), f0), from: side(ELBOW, s), to: arm.mid }
        // A leg. The knee goes where the foot points.
        const hip = add3(body.pelvis, app3(hips, sub3(side(HIP, s), PELVIS))), foot = body.feet[k], yaw = foot.yaw ?? 0
        const leg = twoBones(hip, foot.at, THIGH, SHIN, foot.knee ?? [-Math.sin(yaw) + 0.1 * s, Math.cos(yaw), 0.15])
        const r0 = transpose(frame([0, 0, -1], [0, 1, 0])), bow = unit3(add3(sub3(leg.mid, mixv(hip, leg.end, 0.5)), [-Math.sin(yaw), Math.cos(yaw), 0], 0.02))
        list[k === 0 ? B.thighL : B.thighR] = { m: mul3(frame(unit3(sub3(leg.mid, hip)), bow), r0), from: side(HIP, s), to: hip }
        list[k === 0 ? B.shinL : B.shinR] = { m: mul3(frame(unit3(sub3(leg.end, leg.mid)), bow), r0), from: side(KNEE, s), to: leg.mid }
        list[k === 0 ? B.footL : B.footR] = { m: turn3(foot.pitch ?? 0, foot.roll ?? 0, yaw), from: side(ANKLE, s), to: leg.end }
        knees.push(leg.mid); ankles.push(leg.end); elbows.push(arm.mid); wrists.push(arm.end); shoulders.push(shoulder)
    }
    return { list, joints: { knees, ankles, elbows, wrists, shoulders, head: add3(neck, app3(head, [0, 0.02, 0.17])), chest: add3(waist, app3(chest, [0, 0.1, 0.22])) } as unknown as Bones['joints'] }
}

// ── Clothes ─────────────────────────────────────────────────────────────────
type Weigh = (x: number, y: number, z: number) => [number, number][]
const near = (a: Vec3, b: Vec3, r: number, bone: number, power = 5) => {
    const d = limb(a, b, 0, 0)
    return (x: number, y: number, z: number): [number, number] => [bone, 1 / Math.pow(0.02 + d(x, y, z) / r, power)]
}
const ramp = (x: number, a: number, b: number) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u) }
const LEGS: Weigh = (x, y, z) => {
    const left = x < 0, [thigh, shin, foot] = left ? [B.thighL, B.shinL, B.footL] : [B.thighR, B.shinR, B.footR]
    const up = ramp(z, 0.82, 1.0), down = 1 - ramp(z, KNEE[2] - 0.07, KNEE[2] + 0.07), sole = 1 - ramp(z, ANKLE[2] - 0.02, ANKLE[2] + 0.06)
    const mid = 1 - ramp(Math.abs(x), 0, 0.05), both = (1 - up) * mid * ramp(z, 0.7, 0.95)
    return [[B.pelvis, up + both * 0.5], [thigh, (1 - up) * (1 - down) * (1 - both * 0.5)], [shin, (1 - up) * down * (1 - sole)], [foot, sole]]
}
const coatWeights = (skirt: number): Weigh => {
    const armL = [near(side(SHOULDER, -1), side(ELBOW, -1), 0.062, B.upperL), near(side(ELBOW, -1), side(WRIST, -1), 0.06, B.foreL)], armR = [near(SHOULDER, ELBOW, 0.062, B.upperR), near(ELBOW, WRIST, 0.06, B.foreR)]
    const trunk = limb([0, 0, 0.8], [0, 0, 1.43], 0, 0)
    return (x, y, z) => {
        // Below the hips the coat goes with the thighs as the trousers do, so that no knee comes through it.
        const torso = 1 / Math.pow(0.02 + trunk(x, y, z) / 0.145, 5), s = ramp(z, 1.0, 1.24), low = (1 - ramp(z, 0.82, 1.0)) * (1 - 0.5 * (1 - ramp(Math.abs(x), 0, 0.05)) * ramp(z, 0.7, 0.95)), l = 1 - ramp(x, -0.07, 0.07)
        const out: [number, number][] = [[B.chest, torso * s], [B.pelvis, torso * (1 - s) * (1 - low * skirt)], [B.thighL, torso * (1 - s) * low * skirt * l], [B.thighR, torso * (1 - s) * low * skirt * (1 - l)]]
        const [a, b] = x < 0 ? armL : armR
        const reach = ramp(Math.abs(x), 0.1, 0.17) * ramp(z, 0.8, 0.95)
        if (reach > 0) { const [p, q] = [a!(x, y, z), b!(x, y, z)]; out.push([p[0], p[1] * reach], [q[0], q[1] * reach]) }
        return out
    }
}
const ALL = (bone: number): Weigh => () => [[bone, 1]]

interface Rest { mesh: Mesh3D; bones: Int32Array; weights: Float32Array }
function bound(mesh: Mesh3D, weigh: Weigh): Rest {
    const count = mesh.p.length / 3, bones = new Int32Array(count * 4), weights = new Float32Array(count * 4)
    for (let k = 0; k < count; k++) {
        const list = weigh(mesh.p[k * 3]!, mesh.p[k * 3 + 1]!, mesh.p[k * 3 + 2]!).filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = list.reduce((t, [, w]) => t + w, 0) || 1
        list.forEach(([bone, w], i) => { bones[k * 4 + i] = bone; weights[k * 4 + i] = w / sum })
    }
    return { mesh, bones, weights }
}

export interface Wear { coat?: 'coat' | 'vest' | 'dress'; cap?: boolean; skates?: boolean; scarf?: boolean; hair?: 'short' | 'bun'; /** How fine the cloth is: 1 for a near figure. */ fine?: number }
export interface Cloth { coat?: Material3D; trousers?: Material3D; sleeves?: Material3D; skin?: Material3D; hair?: Material3D; cap?: Material3D; boots?: Material3D; steel?: Material3D; scarf?: Material3D; mitten?: Material3D }
type Garment = keyof Cloth
const made = new Map<string, [Garment, Rest][]>()

function wardrobe(wear: Wear): [Garment, Rest][] {
    const key = JSON.stringify(wear), old = made.get(key)
    if (old) return old
    const fine = wear.fine ?? 1, h = 0.0155 / fine, out: [Garment, Rest][] = [], kind = wear.coat ?? 'coat'
    const put = (name: Garment, f: Field, lo: Vec3, hi: Vec3, weigh: Weigh, step = h) => out.push([name, bound(surface(f, lo, hi, step), weigh)])
    const both = (f: (s: number) => Field[]): Field[] => [...f(-1), ...f(1)]
    // Trousers of heavy wool: loose at the knee, narrow at the boot.
    const pelvis = union(0.06, egg([0, -0.015, 0.95], [0.17, 0.125, 0.13]), egg([0, -0.04, 0.9], [0.14, 0.11, 0.1]))
    const legs = both((s) => [limb(side(HIP, s), side(KNEE, s), 0.098, 0.07), limb(side(KNEE, s), add3(side(ANKLE, s), [0, 0, 0.05]), 0.074, 0.062), limb(add3(side(KNEE, s), [0, -0.025, -0.06]), add3(side(KNEE, s), [0, -0.03, -0.2]), 0.055, 0.045)])
    const cut = kind === 'coat' ? 0.955 : 1.08, loose = folds(union(0.035, pelvis, ...legs), 0.009, 10, 20)
    if (kind !== 'dress') put('trousers', (x, y, z) => Math.max(loose(x, y, z), z - cut), [-0.26, -0.22, ANKLE[2] - 0.04], [0.26, 0.2, 1.1], LEGS)
    // A coat with wide shoulders, a skirt over the hips, and a collar.
    const sleeves = both((s) => [limb(side(SHOULDER, s), side(ELBOW, s), 0.068, 0.056), limb(side(ELBOW, s), side(WRIST, s), 0.057, kind === 'coat' ? 0.05 : 0.04)])
    const breast = union(0.07, limb([-0.11, 0, 1.385], [0.11, 0, 1.385], 0.088, 0.088), egg([0, 0.012, 1.31], [0.165, 0.118, 0.17]), egg([0, 0, 1.12], [0.142, 0.108, 0.17]))
    if (kind === 'coat') {
        const skirt: Field = (x, y, z) => { const u = clamp((1.16 - z) / 0.4), r = 0.94 + 0.5 * Math.pow(u, 0.7), d = Math.hypot(x / (0.152 * r), (y + 0.01) / (0.126 * r)) - 1; return Math.max(d * 0.1, z - 1.2, 0.775 - z) }
        const collar = limb([-0.055, 0.02, 1.47], [0.055, 0.02, 1.47], 0.058, 0.058)
        put('coat', folds(union(0.05, breast, skirt, collar, ...sleeves), 0.0075, 8, 15), [-0.68, -0.24, 0.74], [0.68, 0.26, 1.56], coatWeights(0.86))
    } else if (kind === 'vest') {
        const vest = union(0.06, breast, egg([0, 0, 0.99], [0.15, 0.115, 0.1]))
        put('coat', folds((x, y, z) => Math.max(vest(x, y, z) - 0.006, Math.abs(x) - lerp(0.19, 0.118, ramp(z, 1.14, 1.34)), (y > 0.02 ? z - 1.47 + (0.14 - Math.min(0.14, Math.abs(x))) * 2.2 : -1)), 0.004, 9, 20), [-0.24, -0.2, 0.88], [0.24, 0.2, 1.54], coatWeights(0))
        put('sleeves', folds(union(0.03, ...sleeves, limb([-0.12, 0, 1.4], [0.12, 0, 1.4], 0.07, 0.07), limb([-0.04, 0.01, 1.46], [0.04, 0.01, 1.46], 0.055, 0.055)), 0.009, 12, 22), [-0.68, -0.14, 0.95], [0.68, 0.14, 1.54], coatWeights(0))
        // A stiff collar that stands.
        out.push(['sleeves', bound(merge([lathe([[0.072, 1.462], [0.067, 1.49], [0.0655, 1.528], [0.06, 1.53], [0.06, 1.47]], { sides: 32 }), pose3d({ at: [0, -0.006, 0.004], scale: [1, 1.02, 1] })]), ALL(B.chest))])
    } else {
        const skirt: Field = (x, y, z) => { const u = clamp((1.08 - z) / 0.98), r = 1 + 0.9 * Math.pow(u, 0.8); return Math.max((Math.hypot(x / (0.15 * r), y / (0.13 * r)) - 1) * 0.12, z - 1.14, 0.05 - z) }
        put('coat', folds(union(0.05, breast, skirt, ...sleeves, limb([-0.03, 0.01, 1.47], [0.03, 0.01, 1.47], 0.05, 0.05)), 0.008, 14, 4), [-0.68, -0.36, 0.02], [0.68, 0.36, 1.55], coatWeights(0.5))
    }
    // A head with a nose and a chin, because a head from the side is not a ball.
    const head = union(0.028, egg([0, -0.005, 1.685], [0.074, 0.094, 0.098]), egg([0, 0.035, 1.625], [0.056, 0.062, 0.075]), limb([0, 0.072, 1.585], [0, 0.06, 1.59], 0.024, 0.03), limb([0, -0.015, 1.46], [0, 0.0, 1.6], 0.056, 0.05))
    const face = union(0.012, head, limb([0, 0.092, 1.665], [0, 0.112, 1.64], 0.008, 0.012), limb([0.074, -0.005, 1.66], [0.076, -0.01, 1.64], 0.016, 0.01), limb([-0.074, -0.005, 1.66], [-0.076, -0.01, 1.64], 0.016, 0.01))
    put('skin', face, [-0.12, -0.14, 1.44], [0.12, 0.16, 1.82], (x, y, z) => [[B.head, ramp(z, 1.48, 1.56)], [B.chest, 1 - ramp(z, 1.48, 1.56)]], h * 0.72)
    const scalp = egg([0, -0.016, 1.697], [0.0835, 0.102, 0.101])
    put('hair', (x, y, z) => Math.max(scalp(x, y, z), 1.63 + y * 0.85 + 0.012 * Math.sin(x * 60) - z), [-0.12, -0.14, 1.56], [0.12, 0.14, 1.84], ALL(B.head), h * 0.72)
    if (wear.hair === 'bun') put('hair', egg([0, -0.1, 1.71], [0.05, 0.045, 0.045]), [-0.08, -0.17, 1.64], [0.08, -0.03, 1.78], ALL(B.head), h * 0.72)
    if (wear.cap) put('cap', union(0.02, (x, y, z) => Math.max(egg([0.006, -0.012, 1.734], [0.104, 0.122, 0.046])(x, y, z), 1.712 - z), egg([0, -0.005, 1.715], [0.083, 0.102, 0.03]), (x, y, z) => Math.max(egg([0, 0.075, 1.712 - Math.max(0, y - 0.08) * 0.25], [0.072, 0.085, 0.012])(x, y, z), 0.03 - y)), [-0.16, -0.18, 1.67], [0.16, 0.2, 1.82], ALL(B.head), h * 0.72)
    // Boots, mittens, and steel under the boots.
    for (const s of [-1, 1]) {
        const a = side(ANKLE, s), boot = union(0.03, limb(add3(a, [0, -0.035, -0.045]), add3(a, [0, 0.14, -0.055]), 0.042, 0.034), limb(add3(a, [0, 0, 0.11]), add3(a, [0, -0.005, -0.02]), 0.05, 0.045), limb(add3(a, [0, 0.14, -0.058]), add3(a, [0, 0.165, -0.06]), 0.033, 0.026))
        put('boots', (x, y, z) => Math.max(boot(x, y, z), a[2] - 0.09 - z), add3(a, [-0.1, -0.12, -0.11]), add3(a, [0.1, 0.24, 0.18]), ALL(s < 0 ? B.footL : B.footR), h * 0.8)
        const w = side(WRIST, s), d = side(ARM, s), bone = s < 0 ? B.foreL : B.foreR
        put(kind === 'coat' ? 'mitten' : 'skin', union(0.02, limb(add3(w, d, 0.02), add3(w, d, 0.1), 0.036, 0.03), limb(add3(add3(w, d, 0.04), [0, 0.03, 0]), add3(add3(w, d, 0.07), [0, 0.05, 0]), 0.016, 0.013)), add3(w, [-0.18, -0.1, -0.18]), add3(w, [0.18, 0.12, 0.18]), ALL(bone), h * 0.8)
        if (wear.skates) {
            // A runner of steel with a curl at the toe, and two posts.
            const low = a[2] - 0.135, runner: Field = (x, y, z) => { const v = y - a[1], rise = v > 0.17 ? Math.pow((v - 0.17) / 0.07, 2) * 0.05 : v < -0.09 ? Math.pow((v + 0.09) / 0.05, 2) * 0.01 : 0; return Math.max(Math.abs(x - a[0]) - 0.0045, Math.abs(z - low - 0.012 - rise) - 0.012, v - 0.235, -0.12 - v) }
            const posts: Field = (x, y, z) => Math.max(Math.abs(x - a[0]) - 0.014, Math.min(Math.abs(y - a[1] + 0.045), Math.abs(y - a[1] - 0.11)) - 0.014, z - a[2] + 0.075, low - z + 0.012)
            put('steel', (x, y, z) => Math.min(runner(x, y, z), posts(x, y, z)), add3(a, [-0.03, -0.15, -0.16]), add3(a, [0.03, 0.27, -0.04]), ALL(s < 0 ? B.footL : B.footR), 0.0048)
        }
    }
    if (wear.scarf) put('scarf', folds(union(0.02, (x, y, z) => { const r = Math.hypot(x, (y - 0.005) * 1.08); return Math.hypot(r - 0.078, (z - 1.505 + y * 0.12) * 0.8) - 0.032 }, limb([0.03, 0.09, 1.48], [0.05, 0.1, 1.36], 0.03, 0.026, 0.6)), 0.006, 18, 18), [-0.16, -0.16, 1.28], [0.16, 0.18, 1.58], (x, y, z) => [[B.chest, 1]], h * 0.8)
    made.set(key, out)
    return out
}
/** How far the sole of a skate is below the sole of a boot. */
export const SKATE_UP = 0.135 - ANKLE[2] + 0.0

/** A person: solids that follow a pose. `place` puts the person in the scene. */
export class Figure {
    readonly rig: Part3D
    private last = NaN
    private bones: Bones | null = null
    private readonly skins: { rest: Rest; mesh: Mesh3D }[]
    constructor(wear: Wear, cloth: Cloth, readonly body: (t: number) => Body, readonly place: (t: number) => Pose3D = () => pose3d(), extra: readonly Part3D[] = []) {
        const parts = wardrobe(wear)
        this.skins = parts.map(([, rest]) => ({ rest, mesh: { p: new Float32Array(rest.mesh.p), n: new Float32Array(rest.mesh.n), uv: new Float32Array(rest.mesh.uv), i: rest.mesh.i, closed: true } }))
        this.rig = rig3d([...parts.map(([name], k) => part3d(this.skins[k]!.mesh, cloth[name] ?? { color: '#222222', rough: 0.9 })), ...extra], (t) => { this.skin(t); return this.place(t) })
    }
    at(t: number): Bones {
        if (this.last !== t || !this.bones) { this.bones = bend(this.body(t)); this.last = t; this.dirty = true }
        return this.bones
    }
    private dirty = true
    /** Light of lamps near the person, for each point of the cloth: it goes to the texture as `u` and `v`. */
    lit: ((p: Vec3, n: Vec3) => readonly [number, number]) | null = null
    /** A point of the person in the scene. */
    joint(t: number, pick: (j: Bones['joints']) => Vec3): Vec3 {
        const p = pick(this.at(t).joints), m = this.place(t)
        return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]]
    }
    private skin(t: number): void {
        const { list } = this.at(t)
        if (!this.dirty) return
        this.dirty = false
        const { lit } = this, m = this.place(t)
        for (const { rest, mesh } of this.skins) {
            const { p, n } = rest.mesh
            for (let k = 0, o = 0; o < p.length; k++, o += 3) {
                let x = 0, y = 0, z = 0, a = 0, b = 0, c = 0
                for (let i = 0; i < 4; i++) {
                    const w = rest.weights[k * 4 + i]!
                    if (w <= 0) continue
                    const bone = list[rest.bones[k * 4 + i]!]!, r = bone.m, px = p[o]! - bone.from[0], py = p[o + 1]! - bone.from[1], pz = p[o + 2]! - bone.from[2]
                    x += w * (r[0] * px + r[1] * py + r[2] * pz + bone.to[0]); y += w * (r[3] * px + r[4] * py + r[5] * pz + bone.to[1]); z += w * (r[6] * px + r[7] * py + r[8] * pz + bone.to[2])
                    a += w * (r[0] * n[o]! + r[1] * n[o + 1]! + r[2] * n[o + 2]!); b += w * (r[3] * n[o]! + r[4] * n[o + 1]! + r[5] * n[o + 2]!); c += w * (r[6] * n[o]! + r[7] * n[o + 1]! + r[8] * n[o + 2]!)
                }
                const l = 1 / (Math.hypot(a, b, c) || 1)
                mesh.p[o] = x; mesh.p[o + 1] = y; mesh.p[o + 2] = z
                mesh.n[o] = a * l; mesh.n[o + 1] = b * l; mesh.n[o + 2] = c * l
                if (lit) {
                    const q = lit([m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]], [(m[0] * a + m[1] * b + m[2] * c) * l, (m[4] * a + m[5] * b + m[6] * c) * l, (m[8] * a + m[9] * b + m[10] * c) * l])
                    mesh.uv[k * 2] = q[0]; mesh.uv[k * 2 + 1] = q[1]
                }
            }
        }
    }
}

// ── How a skater moves ──────────────────────────────────────────────────────
/** Keys over one stride and around again, with no corner between them. */
function cycle(keys: readonly (readonly [number, ...number[]])[], p: number): number[] {
    const n = keys.length, u = ((p % 1) + 1) % 1
    let i = n - 1
    for (let k = 0; k < n; k++) if (keys[k]![0] <= u) i = k
    const at = (k: number) => { const turns = Math.floor(k / n), key = keys[((k % n) + n) % n]!; return [key[0] + turns, ...key.slice(1)] as number[] }
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), v = u < keys[0]![0] ? u + 1 : u, span = c[0]! - b[0]!, s = clamp((v - b[0]!) / span)
    return b.slice(1).map((_, q) => {
        const k = q + 1, m0 = (c[k]! - a[k]!) / (c[0]! - a[0]!) * span, m1 = (d[k]! - b[k]!) / (d[0]! - b[0]!) * span, s2 = s * s, s3 = s2 * s
        return (2 * s3 - 3 * s2 + 1) * b[k]! + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * c[k]! + (s3 - s2) * m1
    })
}
// One foot over a stride: out, forward, up, how far the toe turns out, and how far it points down.
const STRIDE = [
    [0.0, 0.05, 0.16, 0.0, 0.02, 0], [0.14, 0.06, 0.13, 0.0, 0.06, 0], [0.28, 0.09, 0.07, 0.0, 0.14, 0], [0.4, 0.21, -0.03, 0.0, 0.36, 0.02], [0.52, 0.44, -0.2, 0.012, 0.55, 0.12],
    [0.6, 0.46, -0.36, 0.1, 0.5, 0.5], [0.72, 0.27, -0.5, 0.2, 0.3, 0.85], [0.84, 0.11, -0.28, 0.15, 0.12, 0.5], [0.94, 0.05, 0.06, 0.05, 0.03, 0.08],
] as const

export interface Stride { phase: number; /** 0 stands in a glide, 1 goes fast. */ power?: number; lean?: number; /** Lean into a turn, to the right. */ tilt?: number; look?: number; arms?: 'swing' | 'stick'; /** Where the stick is on the ice, for `arms: 'stick'`. */ blade?: Vec3; height?: number }
/** The body of a skater, and which foot holds the weight. */
export function skater({ phase, power = 1, lean = 0.5, tilt = 0, look = 0, arms = 'swing', blade = [0.42, 0.95, 0.02], height = SKATE_UP }: Stride): Body {
    const foot = (s: number, p: number): Foot => {
        const [out, forward, up, toe, down] = cycle(STRIDE, p) as [number, number, number, number, number]
        const calm: readonly number[] = [0.12, s > 0 ? 0.1 : -0.06, 0, 0.05, 0], k = power
        return { at: [s * lerp(calm[0]!, out, k), lerp(calm[1]!, forward, k), ANKLE_UP + height + Math.max(0, up * k)], yaw: -s * lerp(calm[3]!, toe, k), pitch: down * k, roll: s * 0.0 }
    }
    const sway = Math.cos((phase - 0.2) * TAU), drop = Math.cos((phase * 2 - 0.36) * TAU)
    const pelvis: Vec3 = [0.085 * sway * power, -0.05 - 0.1 * lean * power, 0.885 + height - 0.1 * power + 0.018 * drop * power]
    const hips: Vec3 = [lean * 0.75, 0.05 * sway * power + tilt, -0.12 * sway * power], twist = Math.cos((phase - 0.02) * TAU)
    const chest: Vec3 = [lean * 1.05, 0.08 * sway * power + tilt * 1.1, 0.26 * twist * power], head: Vec3 = [lean * 0.25 - 0.06, 0.02 * sway + tilt * 0.4, look + 0.06 * twist]
    const trunk = turn3(...(chest as [number, number, number])), hold = (v: Vec3): Vec3 => add3(add3(pelvis, app3(turn3(...(hips as [number, number, number])), [0, 0, 0.13])), app3(trunk, v))
    let hands: [Hand, Hand]
    if (arms === 'stick') {
        // Two hands on the shaft. The line from the top hand to the blade is the stick.
        const top = hold([-0.06 + 0.05 * twist, 0.36, 0.1 + 0.03 * sway]), low = mixv(top, blade, 0.3)
        hands = [{ at: top, elbow: [-1, -0.5, -0.2] }, { at: low, elbow: [1, -0.6, -0.1] }]
    } else {
        const swing = (s: number, q: number): Hand => { const w = Math.cos((q + 0.06) * TAU); return { at: hold([s * (0.33 - 0.2 * Math.max(0, w) * power), 0.1 + 0.33 * w * power, -0.06 + 0.07 * Math.abs(w) * power + 0.06 * Math.max(0, w)]), elbow: [s * 0.6, -0.8, -0.7] } }
        hands = [swing(-1, phase), swing(1, phase + 0.5)]
    }
    return { pelvis, hips, chest, head, feet: [foot(-1, phase + 0.5), foot(1, phase)], hands }
}
/** Is a foot on the ice at a phase? 0 is in the air. */
export const onIce = (p: number) => { const u = ((p % 1) + 1) % 1; return u < 0.53 || u > 0.965 ? 1 : 0 }

/** A pose that puts a long thing, made along +y from the origin, from one point to another. */
export function along(from: Vec3, to: Vec3, up: Vec3 = [0, 0, 1]): Pose3D {
    const d = unit3(sub3(to, from)), s = unit3(cross3(d, up)), u = cross3(s, d)
    return poseOf(cols(s, d, u), from)
}
export const stand = (at: Vec3, yaw = 0, scale = 1): Pose3D => pose3d({ at, turn: [0, 0, yaw], scale })
