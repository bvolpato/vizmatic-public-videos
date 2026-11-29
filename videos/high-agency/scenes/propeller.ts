// A propeller of metal: three blades with twist, a hub, and a polished spinner. It turns around y, and it looks to -y.
// Fast blades are blurred along their own circle, so a turning propeller is a disc and not a row of copies.
import { mesh3d, solid3d, pose3d, rig3d, part3d, type Mesh3D, type Pose3D, type Part3D, type Solid3DOptions } from 'vizmatic/stage'
import { TAU, clamp, hash, lerp, type Vec3 } from '../kit'
import type { Pixels } from './ice'

const { box, capsule, lathe, loft, merge } = mesh3d

// ── The shape of a blade ────────────────────────────────────────────────────
// It goes along +x. The length is 1. The leading edge is the lower one, because the propeller turns clockwise.
const ROOT = 0.13, RING = 36
const smooth = (u: number) => { const c = clamp(u); return c * c * (3 - 2 * c) }
const keys = (list: readonly (readonly [number, number])[], x: number) => { let i = 0; while (i + 2 < list.length && list[i + 1]![0] <= x) i++; const a = list[i]!, b = list[i + 1]!; return lerp(a[1], b[1], smooth((x - a[0]) / (b[0] - a[0]))) }
const chord = (r: number) => keys([[0.1, 0.1], [0.2, 0.105], [0.5, 0.205], [0.74, 0.196], [1, 0.165]], r) * (r > 0.82 ? Math.sqrt(Math.max(0, 1 - Math.pow((r - 0.82) / 0.18, 2.5))) : 1)
const thick = (r: number) => keys([[0.1, 1], [0.2, 0.98], [0.36, 0.3], [0.6, 0.15], [0.85, 0.1], [1, 0.085]], r)
/** How far the blade is turned out of the disc. Near the hub the air comes slower, so it is turned more. */
const twist = (r: number) => Math.atan(0.62 / (TAU * Math.max(0.2, r)) * 2.1) * smooth((r - 0.12) / 0.16 + 0.35)
function section(r: number, at = (_k: number) => r): Vec3[] {
    const c = Math.max(0.0012, chord(r)), th = thick(r), b = twist(r), cs = Math.cos(b), sn = Math.sin(b), wing = smooth((r - 0.2) / 0.18), back = 0.02 * Math.sin((r - 0.15) * 2.6)
    return Array.from({ length: RING }, (_, k): Vec3 => {
        const a = k / RING * TAU, s = 0.5 - 0.5 * Math.cos(a), up = Math.sin(a) >= 0 ? 1 : -1
        // A wing section, with more air in front, that comes from a round shank.
        const t5 = 5 * th * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s * s * s - 0.1036 * s * s * s * s), camber = 0.16 * (s - s * s) * 0.55
        const q = lerp(-Math.cos(a) * 0.5, s - 0.36, wing) * c + back * wing, n = lerp(Math.sin(a) * 0.5 * th, camber + up * t5, wing) * c
        return [at(k), q * sn - n * cs, q * cs + n * sn]
    })
}
const STATIONS = [...Array.from({ length: 36 }, (_, i) => lerp(ROOT, 0.8, i / 36)), ...Array.from({ length: 22 }, (_, i) => 0.8 + 0.2 * Math.sin((i / 21) * Math.PI / 2))]
const flip = (rings: Vec3[][]) => rings.map((ring) => [...ring].reverse())
/** The mesh, with the place along the blade in the texture: from the hub to the tip. */
function skin(rings: Vec3[][]): Mesh3D {
    const mesh = loft(flip(rings)), uv = new Float32Array(mesh.uv)
    for (let k = 0; k < uv.length / 2; k++) uv[k * 2 + 1] = mesh.p[k * 3]!
    return { ...mesh, uv }
}
const WHOLE = skin(STATIONS.map((r) => section(r)))
// Where it breaks, the metal tears: each point of the ring has its own place.
const BREAK = 0.3
const tear = (k: number) => BREAK + 0.055 * (hash(Math.floor(k / 2) + 7) - 0.5) + 0.03 * Math.sin(k / RING * TAU * 2 + 1) + 0.018 * (hash(k + 50) - 0.5)
const STUB = skin([...STATIONS.filter((r) => r < BREAK - 0.06).map((r) => section(r)), section(BREAK - 0.045), section(BREAK, tear)])
const OUTER = skin([section(BREAK, tear), section(BREAK + 0.045), ...STATIONS.filter((r) => r > BREAK + 0.06).map((r) => section(r))])
/** A strip of steel around the leading edge, as a wooden or metal blade has against stones and rain. */
const EDGE = (() => {
    const list = STATIONS.filter((r) => r > 0.445 && r < 0.97), rings = list.map((r, i) => {
        // It gets narrow at its two ends, and goes into the blade there.
        const full = section(r), w = 5, out: Vec3[] = [], wide = smooth(Math.min(1, (r - 0.44) / 0.09, (0.972 - r) / 0.1)), grow = 0.0022 * Math.min(1, wide * 2), near = (k: number) => { const q = k * wide, a = Math.floor(q), f = q - a, u = full[(a + RING) % RING]!, v = full[(a + 1 + RING) % RING]!; return [lerp(u[0], v[0], f), lerp(u[1], v[1], f), lerp(u[2], v[2], f)] as Vec3 }
        for (let k = -w; k <= w; k++) { const p = near(k), m = full[(RING / 2 + RING) % RING]!, d = Math.hypot(p[1] - m[1], p[2] - m[2]) || 1; out.push([p[0], p[1] + (p[1] - m[1]) / d * grow - (k > 0 ? grow : k < 0 ? -grow : 0), p[2] + (p[2] - m[2]) / d * grow]) }
        // Back along the inside, so that the strip is closed.
        for (let k = w - 1; k > -w; k--) { const p = near(k), m = full[RING / 2]!; out.push([p[0], lerp(p[1], m[1], 0.02), lerp(p[2], m[2], 0.02)]) }
        return out
    })
    return loft(flip(rings))
})()

// ── How it looks ────────────────────────────────────────────────────────────
const LIN = (hex: string): Vec3 => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2)) as unknown as Vec3
export interface BladeLook { color: string; /** 0 sleeps, 1 is awake. */ on: (t: number) => number; /** How far the light of waking has come, from the hub at 0 to over the tip at 1.4. */ wave: (t: number) => number; gold: (t: number) => number }
const DARK = LIN('#39404f'), GOLD = LIN('#ffc869')
/** A blade changes its color as it wakes. The color goes to the texture, because a material has one color. */
function bladeMaterial(look: BladeLook) {
    const own = LIN(look.color), state = { at: NaN, on: 0, wave: 0, c: DARK }
    const read = (t: number) => { if (state.at !== t) { state.at = t; state.on = look.on(t); state.wave = look.wave(t); const g = look.gold(t); state.c = [0, 1, 2].map((k) => lerp(own[k]!, GOLD[k]!, g)) as unknown as Vec3 } return state }
    return {
        color: '#ffffff', rough: 0.27, metal: 0.74, glow: 0.06, shadow: true,
        texture: (u: number, v: number, t: number): [number, number, number] => {
            const { on, wave, c } = read(t), reached = wave >= 1.35 ? on : smooth((wave - v) / 0.22) * on, front = Math.exp(-Math.pow((v - wave) / 0.07, 2)) * (wave < 1.35 ? on : 0)
            // Fine marks of the polish along the blade, and a band near the tip.
            const grain = 0.94 + 0.06 * Math.sin(u * 210 + Math.sin(v * 3) * 2) * Math.sin(u * 77), band = v > 0.885 && v < 0.925 ? 1 : 0, cuff = v < 0.2 ? 0.3 : 1
            const out = [0, 1, 2].map((k) => (lerp(DARK[k]!, c[k]!, reached * cuff) * (band ? 0.25 : 1) + band * lerp(0.2, 0.8, reached)) * grain + front * 7 * (0.35 + c[k]!)) as [number, number, number]
            return out
        },
    }
}
export interface Propeller { scene: Part3D[]; blades: Part3D[]; front: Part3D[]; back: Part3D[]; outer: Part3D }
/** `turn` is the place of the first blade, and `broken` says when the third one is off. */
export function propeller(looks: readonly BladeLook[], turn: (t: number) => number, broken: (t: number) => boolean, cone: (t: number) => Pose3D, thrown: (t: number) => Pose3D | null, tilt: (t: number) => Pose3D): Propeller {
    const steel = { color: '#d5dae2', rough: 0.2, metal: 1 }, dark = { color: '#343b49', rough: 0.35, metal: 0.8 }, iron = { color: '#565e6c', rough: 0.4, metal: 0.85 }
    const turned = (i: number) => (t: number) => pose3d({ turn: [0, turn(t) + i * TAU / 3, 0] })
    const mats = looks.map((look) => bladeMaterial(look))
    const aroundX = (profile: readonly (readonly [number, number])[], sides = 28) => merge([lathe(profile.map(([r, h]) => [r, h] as const), { sides }), pose3d({ turn: [0, Math.PI / 2, 0] })])
    // A collar holds each blade, with bolts.
    const collar = merge(aroundX([[0.05, 0.09], [0.072, 0.095], [0.072, 0.17], [0.064, 0.178], [0.064, 0.2], [0.05, 0.208]]), ...[0, 1, 2, 3].map((k) => [capsule([0, 0, 0], [0.014, 0, 0], 0.009, 0.009, { sides: 8, rings: 2 }), pose3d({ at: [0.135, Math.cos(k * TAU / 4 + 0.6) * 0.07, Math.sin(k * TAU / 4 + 0.6) * 0.07] })] as const))
    const blade = (i: number): Part3D => {
        const parts = [part3d(collar, iron)], whole = part3d(WHOLE, mats[i]!), edge = part3d(EDGE, steel)
        if (i === 2) { whole.visible = edge.visible = (t) => !broken(t); const stub = part3d(STUB, mats[2]!); stub.visible = broken; parts.push(stub) }
        return rig3d([...parts, whole, edge], turned(i))
    }
    const outer = rig3d([part3d(OUTER, mats[2]!), part3d(EDGE, steel)], (t) => thrown(t) ?? pose3d({ scale: 0.0001 }))
    outer.visible = (t) => thrown(t) !== null
    const around = (profile: readonly (readonly [number, number])[], sides = 72) => merge([lathe(profile, { sides }), pose3d({ turn: [Math.PI / 2, 0, 0] })])
    // The spinner is a nose of thin metal. Its profile is a smooth ogive, with a seam and a ring at its base.
    const nose = around([[0.192, -0.015], [0.2, -0.012], [0.202, 0.0], [0.2, 0.014], [0.1955, 0.016], [0.1955, 0.02], ...Array.from({ length: 22 }, (_, i) => { const u = i / 21; return [0.1945 * Math.pow(1 - Math.pow(u, 1.62), 0.66) + 0.0001, 0.02 + u * 0.46] as const })])
    const screws = merge(...Array.from({ length: 9 }, (_, k) => [capsule([0, 0, 0], [0.004, 0, 0], 0.0085, 0.007, { sides: 10, rings: 3 }), pose3d({ at: [Math.cos(k / 9 * TAU + 0.2) * 0.193, -0.045, Math.sin(k / 9 * TAU + 0.2) * 0.193], turn: [0, -(k / 9 * TAU + 0.2), 0] })] as const))
    const swirl = (u: number, v: number) => 0.97 + 0.03 * Math.sin(v * 240 + u * 12)
    const spinner = rig3d([part3d(nose, { ...steel, texture: swirl }), part3d(screws, dark)], cone)
    const hub = rig3d([part3d(around([[0.0, -0.03], [0.13, -0.03], [0.14, -0.02], [0.14, 0.06], [0.0, 0.06]]), iron), part3d(merge(...Array.from({ length: 6 }, (_, k) => [capsule([0, -0.07, 0], [0, 0.02, 0], 0.014, 0.014, { sides: 10, rings: 3 }), pose3d({ at: [Math.cos(k / 6 * TAU) * 0.1, 0, Math.sin(k / 6 * TAU) * 0.1] })] as const)), steel)], (t) => pose3d({ turn: [0, turn(t), 0] }))
    // Behind it, the plate of the hub and the nose of an engine: rings of metal that go back into the dark.
    const plate = part3d(around([[0.0, -0.085], [0.2, -0.085], [0.207, -0.075], [0.207, -0.05], [0.2, -0.04], [0.0, -0.04]]), dark, (t) => pose3d({ turn: [0, turn(t), 0] }))
    const engine = part3d(around([[0.3, -0.62], [0.3, -0.5], [0.275, -0.41], [0.25, -0.38], [0.262, -0.37], [0.262, -0.34], [0.238, -0.32], [0.25, -0.31], [0.25, -0.28], [0.225, -0.26], [0.235, -0.25], [0.235, -0.22], [0.21, -0.18], [0.15, -0.16], [0.15, -0.1], [0.1, -0.08]]), { color: '#3c4558', rough: 0.4, metal: 0.8 })
    const bolts = part3d(merge(...Array.from({ length: 12 }, (_, k) => [box(0.02, 0.02, 0.02, 0.004), pose3d({ at: [Math.cos(k / 12 * TAU) * 0.222, 0.2, Math.sin(k / 12 * TAU) * 0.222], turn: [0, -k / 12 * TAU, 0] })] as const)), iron)
    const blades = [0, 1, 2].map(blade)
    return { scene: [rig3d([engine, bolts, plate, ...blades, hub, spinner], tilt), outer], blades: [rig3d(blades, tilt)], front: [rig3d([hub, spinner], tilt)], back: [rig3d([engine, bolts, plate], tilt)], outer }
}

// ── The blur of a turn ──────────────────────────────────────────────────────
const TO = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2))
const FROM = Uint8ClampedArray.from({ length: 4097 }, (_, i) => Math.round(Math.pow(i / 4096, 1 / 2.2) * 255))
let polar = new Float32Array(0), sums = new Float32Array(0)
/** Where a point of the disc is on the stage, from its place along x and z. */
export type Disc = (x: number, z: number) => readonly [number, number]
/**
 * The blades, with the light that they leave while the shutter is open. `arc` is how far they turn in that time.
 * Each of a few pictures in that time is spread along the circle, so that the light stays where the light is.
 */
export function blurred(parts: readonly Part3D[], options: Solid3DOptions, spread: (k: number, n: number) => number, arc: number, disc: Disc, pictures: number, detail: number, box: { x: number; y: number; r: number }): Pixels | null {
    const NA = 2048, R = Math.ceil(box.r * detail) + 2, NR = R, size = 2 * R, reach = 1.03
    if (polar.length < NR * NA * 4) { polar = new Float32Array(NR * NA * 4); sums = new Float32Array((NA + 1) * 4) }
    polar.fill(0, 0, NR * NA * 4)
    const scene = solid3d({ tone: 'film', ...options, detail, smooth: 2, corners: 0.4, width: 1920 * 2, height: 1080 * 2 }).add(...parts)
    for (let p = 0; p < pictures; p++) {
        const shot = scene.pictureAt(spread(p, pictures))
        if (!shot) continue
        const { data, width: w, height: h } = shot.pixels
        for (let r = 0; r < NR; r++) for (let a = 0; a < NA; a++) {
            const g = a / NA * TAU, rr = (r + 0.5) / NR * reach, [sx, sy] = disc(Math.cos(g) * rr, -Math.sin(g) * rr), x = (sx - shot.x) * detail - 0.5, y = (sy - shot.y) * detail - 0.5, xi = Math.floor(x), yi = Math.floor(y)
            if (xi < 0 || yi < 0 || xi + 1 >= w || yi + 1 >= h) continue
            const fx = x - xi, fy = y - yi, o = (r * NA + a) * 4
            const q = (yi * w + xi) * 4, k0 = (1 - fx) * (1 - fy) * data[q + 3]! / 255, k1 = fx * (1 - fy) * data[q + 7]! / 255, k2 = (1 - fx) * fy * data[q + w * 4 + 3]! / 255, k3 = fx * fy * data[q + w * 4 + 7]! / 255, al = k0 + k1 + k2 + k3
            if (al <= 0) continue
            for (let c = 0; c < 3; c++) polar[o + c]! += TO[data[q + c]!]! * k0 + TO[data[q + 4 + c]!]! * k1 + TO[data[q + w * 4 + c]!]! * k2 + TO[data[q + w * 4 + 4 + c]!]! * k3
            polar[o + 3]! += al
        }
    }
    // The mean along the circle.
    // Two times, so that a blade has a soft edge: the light comes and goes as the shutter opens and closes.
    const wide = Math.max(1, arc / pictures / TAU * NA * 0.72), half = wide / 2
    for (let r = 0; r < NR; r++) for (let pass = 0; pass < 2; pass++) {
        const base = r * NA * 4
        for (let c = 0; c < 4; c++) { let sum = 0; for (let a = 0; a < NA; a++) { sums[a * 4 + c] = sum; sum += polar[base + a * 4 + c]! } sums[NA * 4 + c] = sum }
        const at = (x: number, c: number) => { const turns = Math.floor(x / NA), u = x - turns * NA, i = Math.floor(u), f = u - i, s = sums[i * 4 + c]!, e = sums[(i + 1) * 4 + c]!; return turns * sums[NA * 4 + c]! + s + (e - s) * f }
        for (let a = 0; a < NA; a++) for (let c = 0; c < 4; c++) polar[base + a * 4 + c] = (at(a + 0.5 + half, c) - at(a + 0.5 - half, c)) / wide / (pass === 0 ? pictures : 1)
    }
    // Back to the picture. The inverse of the way from the disc to the stage comes from three points of it.
    const inv = inverse(disc)
    const data = new Uint8ClampedArray(size * size * 4)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const [a, b] = inv(box.x - box.r + (x + 0.5) / detail, box.y - box.r + (y + 0.5) / detail), rr = Math.hypot(a, b)
        if (rr >= reach) continue
        const r = Math.max(0, rr / reach * NR - 0.5), g = (Math.atan2(-b, a) / TAU + 1) % 1 * NA, r0 = Math.min(NR - 2, r | 0), g0 = g | 0, fr = r - r0, fg = g - g0, g1 = (g0 + 1) % NA
        const p = (r0 * NA + g0 % NA) * 4, q = (r0 * NA + g1) * 4, s = p + NA * 4, t = q + NA * 4, k0 = (1 - fr) * (1 - fg), k1 = (1 - fr) * fg, k2 = fr * (1 - fg), k3 = fr * fg
        const al = polar[p + 3]! * k0 + polar[q + 3]! * k1 + polar[s + 3]! * k2 + polar[t + 3]! * k3
        if (al < 0.002) continue
        const o = (y * size + x) * 4, n = ((x * 7 + y * 11) & 15) / 16 - 0.5
        for (let c = 0; c < 3; c++) data[o + c] = FROM[Math.min(4096, Math.max(0, (polar[p + c]! * k0 + polar[q + c]! * k1 + polar[s + c]! * k2 + polar[t + c]! * k3) / al * 4096)) | 0]!
        data[o + 3] = Math.min(255, Math.max(0, al * 255 + n))
    }
    return { data, width: size, height: size, x: box.x - box.r, y: box.y - box.r, scale: 1 / detail }
}
function inverse(disc: Disc): (x: number, y: number) => readonly [number, number] {
    // x = (A a + B b + C) / (G a + H b + 1): the numbers come from the middle and four points.
    const [cx, cy] = disc(0, 0), p = disc(1, 0), q = disc(-1, 0), r = disc(0, 1), s = disc(0, -1)
    const solve = (u: readonly [number, number], v: readonly [number, number]) => { const dx = u[0] - cx, dy = u[1] - cy, ex = v[0] - cx, ey = v[1] - cy, n = Math.hypot(dx, dy), m = Math.hypot(ex, ey); return (m - n) / (m + n || 1) }
    const G = solve(p, q), H = solve(r, s), A = p[0] * (1 + G) - cx, D = p[1] * (1 + G) - cy, B = r[0] * (1 + H) - cx, E = r[1] * (1 + H) - cy
    return (x, y) => {
        const a1 = A - x * G, b1 = B - x * H, c1 = x - cx, a2 = D - y * G, b2 = E - y * H, c2 = y - cy, k = 1 / (a1 * b2 - a2 * b1)
        return [(c1 * b2 - c2 * b1) * k, (a1 * c2 - a2 * c1) * k]
    }
}
