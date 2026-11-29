// The machine of 1961 and what it is worn on: the case with twelve transistors, a pack of cigarettes beside it, a shoe
// that is cut open, an ear with a speaker, and chips on felt. One unit is 10 centimeters.
import { mesh3d, pose3d, rig3d, part3d, type Mesh3D, type Pose3D, type Part3D, type Material3D, type Vec3 } from 'vizmatic/stage'
import { C, TAU, clamp, hash, lerp, smoothstep } from '../kit'
import { RED, figures, tile } from './wheel'

const { ball: sphere, box, lathe, loft, merge, sheet: surface, tube } = mesh3d

// ── Solids from a field ─────────────────────────────────────────────────────

/** How far a place is from a surface: less than 0 inside. */
export type Field = (x: number, y: number, z: number) => number
export const blend = (a: number, b: number, k: number) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h) }
const ballOf = (x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry = rx, rz = rx) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.hypot(a, b, c), g = Math.hypot(a / rx, b / ry, c / rz); return k < 1e-6 ? -Math.min(rx, ry, rz) : k * (k - 1) / g }
const limb = (x: number, y: number, z: number, a: Vec3, b: Vec3, ra: number, rb: number) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz))
    return Math.hypot(px - ux * h, py - uy * h, pz - uz * h) - (ra + (rb - ra) * h)
}
/** A mesh of the surface of a field. `uv` gives the texture place of a point. */
export function carve(f: Field, low: Vec3, high: Vec3, cell: number, uv: (x: number, y: number, z: number) => readonly [number, number] = (x, _y, z) => [x, z]): Mesh3D {
    const [nx, ny, nz] = [0, 1, 2].map((k) => Math.ceil((high[k]! - low[k]!) / cell) + 1) as [number, number, number]
    const v = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), p: number[] = [], i: number[] = []
    for (let k = 0, o = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let h = 0; h < nx; h++, o++) v[o] = f(low[0] + h * cell, low[1] + j * cell, low[2] + k * cell)
    const sx = 1, sy = nx, sz = nx * ny
    for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let h = 0; h + 1 < nx; h++) {
        const o = h + j * sy + k * sz
        let inside = 0
        for (let c = 0; c < 8; c++) if (v[o + (c & 1) * sx + ((c >> 1) & 1) * sy + (c >> 2) * sz]! < 0) inside++
        if (inside === 0 || inside === 8) continue
        let x = 0, y = 0, z = 0, n = 0
        for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) {
            if (c & bit) continue
            const d = c | bit, a = v[o + (c & 1) * sx + ((c >> 1) & 1) * sy + (c >> 2) * sz]!, b = v[o + (d & 1) * sx + ((d >> 1) & 1) * sy + (d >> 2) * sz]!
            if (a < 0 === b < 0) continue
            const t = a / (a - b)
            x += (c & 1) + (bit === 1 ? t : 0); y += ((c >> 1) & 1) + (bit === 2 ? t : 0); z += (c >> 2) + (bit === 4 ? t : 0); n++
        }
        id[o] = p.length / 3
        p.push(low[0] + (h + x / n) * cell, low[1] + (j + y / n) * cell, low[2] + (k + z / n) * cell)
    }
    for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let h = 1; h + 1 < nx; h++) {
        const o = h + j * sy + k * sz, a = v[o]! < 0
        for (const [step, s, t] of [[sx, sy, sz], [sy, sz, sx], [sz, sx, sy]] as const) {
            if (a === v[o + step]! < 0) continue
            const q = [id[o]!, id[o - s]!, id[o - s - t]!, id[o - t]!]
            if (q.some((w) => w < 0)) continue
            if (a) i.push(q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!)
            else i.push(q[0]!, q[2]!, q[1]!, q[0]!, q[3]!, q[2]!)
        }
    }
    const n = new Float32Array(p.length), t = new Float32Array(p.length / 3 * 2), e = cell * 0.35
    for (let k = 0; k < p.length; k += 3) {
        const x = p[k]!, y = p[k + 1]!, z = p[k + 2]!, gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = 1 / (Math.hypot(gx, gy, gz) || 1)
        n[k] = gx * l; n[k + 1] = gy * l; n[k + 2] = gz * l
        const w = uv(x, y, z)
        t[k / 3 * 2] = w[0]; t[k / 3 * 2 + 1] = w[1]
    }
    return { p: Float32Array.from(p), n, uv: t, i: Uint32Array.from(i), closed: false }
}
/** A smooth way through points. */
export function way(points: readonly Vec3[], pieces = 10): Vec3[] {
    const out: Vec3[] = []
    for (let k = 0; k + 1 < points.length; k++) for (let j = 0; j < pieces; j++) {
        const [a, b, c, d] = [points[Math.max(0, k - 1)]!, points[k]!, points[k + 1]!, points[Math.min(points.length - 1, k + 2)]!], t = j / pieces
        out.push([0, 1, 2].map((n) => 0.5 * (2 * b[n]! + (c[n]! - a[n]!) * t + (2 * a[n]! - 5 * b[n]! + 4 * c[n]! - d[n]!) * t * t + (3 * b[n]! - a[n]! - 3 * c[n]! + d[n]!) * t * t * t)) as unknown as Vec3)
    }
    out.push(points[points.length - 1]!)
    return out
}
const moved = (mesh: Mesh3D, at: Vec3, turn: Vec3 = [0, 0, 0], scale: number | Vec3 = 1): readonly [Mesh3D, Pose3D] => [mesh, pose3d({ at, turn, scale })]

/** A light that runs along a wire. `head` says where it is for a time, from 0 to 1 along the wire, or below 0 for none. */
export interface Pulse { (time: number): readonly { at: number; power: number }[] }
/** A wire, and a light around it that runs. */
export function wire(points: readonly Vec3[], radius: number, color: string, clockOf: { time: number }, pulse?: Pulse, light: string = C.spark): Part3D[] {
    const body = part3d(tube(points, radius, { sides: 8 }), { color, rough: 0.5 })
    if (!pulse) return [body]
    const glow = part3d(tube(points, radius * 2.1, { sides: 10, caps: false }), { color: light, rough: 1, metal: 1, glow: 3, shadow: false, clear: (_u, v, t) => { let sum = 0; for (const q of pulse(t)) sum += q.power * Math.exp(-(((v - q.at) / 0.09) ** 2)); return Math.min(0.6, sum) } })
    glow.visible = (t) => pulse(t).some((q) => q.power > 0.01)
    return [body, glow]
}

// ── The computer ────────────────────────────────────────────────────────────

const BOX = { w: 0.6, h: 0.88, d: 0.27 }
const METAL: Material3D = { color: '#e6e2d8', metal: 1, rough: 0.26 }, DARK: Material3D = { color: '#1c1a1a', rough: 0.45 }, CERAMIC: Material3D = { color: '#c4552a', rough: 0.5 }, TAN: Material3D = { color: '#8a5a38', rough: 0.5 }
/** The twelve transistors: where each one stands on the board. */
export const TRANSISTORS: readonly (readonly [number, number, number])[] = [
    [-0.02, 0.33, 0], [0.12, 0.34, 1], [0.235, 0.3, 0], [0.03, 0.2, 2], [0.175, 0.185, 0], [0.24, 0.06, 1], [-0.035, 0.065, 0], [0.095, 0.03, 0], [0.2, -0.075, 2], [0.01, -0.12, 0], [0.12, -0.2, 0], [0.235, -0.23, 1],
]
/**
 * The case stands on its foot and looks to -y. Its walls are clear, so all that is in it shows.
 * @param lit how much each of the twelve transistors shines
 */
export function computer(roomOf: { time: number; eye: Vec3 }, lit: (index: number, time: number) => number, place: (time: number) => Pose3D): Part3D {
    const { w, h, d } = BOX, z0 = h / 2
    const stand = (mesh: Mesh3D, x: number, z: number, out: number, spin = 0): readonly [Mesh3D, Pose3D] => [mesh, pose3d({ at: [x, d / 2 - 0.035 - out, z + z0], turn: [Math.PI / 2, spin, 0] })]
    const can = merge([lathe([[0.0, 0.074], [0.034, 0.073], [0.0385, 0.068], [0.0395, 0.012], [0.047, 0.01], [0.0475, 0.0], [0.0, 0.0]].slice().reverse() as [number, number][], { sides: 24 }), pose3d({})])
    const cap = lathe([[0.0, 0.0], [0.034, 0.0], [0.039, 0.004], [0.039, 0.062], [0.034, 0.07], [0.0, 0.071]], { sides: 22 })
    const kinds = [0, 1, 2].map((kind) => merge(...TRANSISTORS.filter((q) => q[2] === kind).map(([x, z]) => stand(kind === 1 ? cap : can, x, z, 0.03))))
    const glows = TRANSISTORS.map(([x, z], i) => {
        const top = part3d(lathe([[0.0, 0.0], [0.052, 0.0]], { sides: 20 }), { color: C.spark, rough: 1, metal: 1, glow: 3.2, shadow: false, clear: (_u, v, t) => lit(i, t) * 0.8 * Math.pow(1 - v, 1.5) }, pose3d({ at: [x, d / 2 - 0.035 - 0.107, z + z0], turn: [Math.PI / 2, 0, 0] }))
        const pool = part3d(lathe([[0.03, 0.0], [0.12, 0.0]], { sides: 20 }), { color: C.ember, rough: 1, metal: 1, glow: 2, shadow: false, clear: (_u, v, t) => lit(i, t) * 0.5 * Math.pow(1 - v, 2) }, pose3d({ at: [x, d / 2 - 0.042, z + z0], turn: [Math.PI / 2, 0, 0] }))
        top.visible = pool.visible = (t) => lit(i, t) > 0.01
        return [top, pool]
    }).flat()
    const legs = merge(...TRANSISTORS.flatMap(([x, z], i) => [-0.02, 0, 0.02].map((o, k) => moved(tube([[x + o, d / 2 - 0.066, z + z0 - 0.02], [x + o * 1.3, d / 2 - 0.05, z + z0 - 0.045], [x + o * 1.6, d / 2 - 0.034, z + z0 - 0.05 - 0.006 * ((i + k) % 2)]], 0.0034, { sides: 5 }), [0, 0, 0]))))
    // Two cells stand at the left side, with their clips.
    const cell = lathe([[0, -0.2], [0.05, -0.2], [0.053, -0.195], [0.053, 0.185], [0.049, 0.195], [0.02, 0.196], [0.018, 0.21], [0, 0.21]], { sides: 28 })
    const cells = merge([cell, pose3d({ at: [-0.212, 0.02, z0 + 0.2] })], [cell, pose3d({ at: [-0.212, 0.02, z0 - 0.228] })])
    const clips = merge(...[0.425, -0.005, -0.435].map((z) => moved(box(0.1, 0.1, 0.012, 0.003), [-0.212, 0.03, z0 + z - (z > 0.4 ? 0.008 : 0)])))
    const disc = lathe([[0, -0.012], [0.03, -0.011], [0.04, -0.004], [0.04, 0.004], [0.03, 0.011], [0, 0.012]], { sides: 22 })
    const discs = merge(...([[-0.1, 0.36, 0.4], [-0.09, 0.145, -0.2], [0.1, 0.115, 0.5], [0.3 - 0.03, 0.185, 0.1], [-0.085, -0.03, 0.3], [0.15, -0.135, -0.5], [-0.07, -0.19, 0.2]] as const).map(([x, z, a]) => stand(disc, x, z, 0.06, a)))
    const bar = (x: number, z: number, a: number, long = 0.1, r = 0.016): readonly [Mesh3D, Pose3D] => [tube([[-long / 2, 0, 0], [-long / 2 + 0.006, 0, 0], [long / 2 - 0.006, 0, 0], [long / 2, 0, 0]], (u) => (u < 0.1 || u > 0.9 ? r * 0.8 : r), { sides: 12 }), pose3d({ at: [x, d / 2 - 0.062, z + z0], turn: [0, a, 0] })]
    const bars: readonly (readonly [number, number, number])[] = [[0.07, 0.27, 0.2], [0.19, 0.245, 1.4], [0.11, 0.1, -0.3], [0.17, 0.0, 0.9], [0.05, -0.045, 1.5], [0.11, -0.08, 0.2], [-0.02, -0.21, 0.1], [0.07, -0.3, -0.1], [0.2, -0.32, 0.3], [-0.06, 0.26, 1.2]]
    const bands = merge(...bars.flatMap(([x, z, a]) => [-0.024, -0.006, 0.013].map((o) => [tube([[o - 0.004, 0, 0], [o + 0.004, 0, 0]], 0.0168, { sides: 12 }), pose3d({ at: [x, d / 2 - 0.062, z + z0], turn: [0, a, 0] })] as const)))
    const leads = merge(...bars.map(([x, z, a]) => [tube(way([[-0.085, 0.03, 0], [-0.075, 0.0, 0], [-0.05, 0, 0], [0.05, 0, 0], [0.075, 0, 0], [0.085, 0.03, 0]], 3), 0.0036, { sides: 5 }), pose3d({ at: [x, d / 2 - 0.062, z + z0], turn: [0, a, 0] })] as const))
    // A coil: wire around a ring.
    const ring = tube(Array.from({ length: 41 }, (_, k) => { const a = k / 40 * TAU; return [Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05] as Vec3 }), 0.02, { sides: 10, caps: false })
    const turns = tube(Array.from({ length: 24 * 14 + 1 }, (_, k) => { const a = k / (24 * 14) * TAU * 0.86, b = k / 14 * TAU, r = 0.05 + Math.cos(b) * 0.024; return [Math.cos(a) * r, Math.sin(b) * 0.024, Math.sin(a) * r] as Vec3 }), 0.0055, { sides: 5 })
    const coil = (m: Mesh3D): readonly [Mesh3D, Pose3D] => [m, pose3d({ at: [0.2 - 0.075, d / 2 - 0.08, z0 - 0.375], turn: [0.1, 0.3, 0] })]
    const hook = (points: readonly Vec3[], color: string) => part3d(tube(way(points.map(([x, y, z]) => [x, d / 2 - y, z + z0] as Vec3), 8), 0.0075, { sides: 7 }), { color, rough: 0.5 })
    const wires = [
        hook([[-0.2, 0.06, 0.42], [-0.13, 0.17, 0.43], [-0.03, 0.18, 0.4], [0.06, 0.1, 0.4]], '#b3281f'), hook([[0.14, 0.06, 0.28], [0.16, 0.18, 0.2], [0.2, 0.19, 0.08], [0.17, 0.08, 0.04]], '#2456a8'), hook([[-0.12, 0.05, 0.3], [-0.1, 0.17, 0.2], [-0.12, 0.17, 0.08], [-0.06, 0.06, 0.0]], '#b3281f'),
        hook([[-0.14, 0.06, -0.06], [-0.12, 0.18, -0.16], [-0.02, 0.19, -0.26], [0.06, 0.07, -0.26]], '#d8d2c4'), hook([[-0.21, 0.07, -0.42], [-0.12, 0.16, -0.4], [-0.02, 0.17, -0.33], [0.02, 0.06, -0.36]], '#15130f'), hook([[0.26, 0.06, -0.16], [0.27, 0.16, -0.22], [0.27, 0.17, -0.34], [0.25, 0.07, -0.4]], '#d0a13a'),
    ]
    const board = part3d(box(w - 0.03, 0.022, h - 0.03, 0.004), { color: '#3a2519', rough: 0.6, texture: (u, v) => 0.8 + 0.3 * tile(u * 3, v * 5) }, pose3d({ at: [0, d / 2 - 0.024, z0] }))
    // The walls: clear plastic. Its edges are where the light is.
    const edge = (a: Vec3, b: Vec3, r = 0.008) => tube([a, b], r, { sides: 8 })
    const X = w / 2, Y = d / 2, corners: [Vec3, Vec3][] = []
    for (const x of [-X, X]) for (const y of [-Y, Y]) corners.push([[x, y, 0], [x, y, h]])
    for (const z of [0, h]) { for (const y of [-Y, Y]) corners.push([[-X, y, z], [X, y, z]]); for (const x of [-X, X]) corners.push([[x, -Y, z], [x, Y, z]]) }
    const edges = part3d(merge(...corners.map(([a, b]) => edge(a, b))), { color: '#e9ddc0', rough: 0.15, glow: 0.1, shadow: false, clear: () => 0.55 })
    const pane = (at: Vec3, turn: Vec3, a: number, b: number, seed: number) => part3d(surface((u, v): Vec3 => [(u - 0.5) * a, 0, (v - 0.5) * b], 8, 8), { color: '#fff3dc', rough: 0.12, shadow: false, glow: 0.2, clear: (u, v) => {
        // Old plastic: haze at the edges, fine scratches, and a soft band of the lamp across it.
        const rimmed = Math.pow(Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2, 14), scratch = tile(u * 0.9 + seed, v * 7 + u * 2.3) > 0.93 ? 0.035 : 0, q = u + v * 0.55 + seed * 0.37, band = Math.exp(-(((q - 0.62) / 0.12) ** 2)) * 0.15 + Math.exp(-(((q - 0.92) / 0.035) ** 2)) * 0.1
        return 0.012 + 0.14 * rimmed + scratch * 0.7 + band * 0.55
    } }, pose3d({ at, turn }))
    const panes = [pane([0, -Y, z0], [0, 0, 0], w - 0.019, h - 0.019, 0.1), pane([X, 0, z0], [0, 0, Math.PI / 2], d - 0.019, h - 0.019, 0.4), pane([-X, 0, z0], [0, 0, Math.PI / 2], d - 0.019, h - 0.019, 0.8), pane([0, 0, h], [Math.PI / 2, 0, 0], w - 0.019, d - 0.019, 0.6)]
    // Paper tape that lets go at the corners.
    const strip = (at: Vec3, turn: Vec3, long: number, wide: number, curl: number) => part3d(surface((u, v): Vec3 => { const a = Math.pow(u, 2.2) * curl; return [Math.sin(a) / Math.max(curl, 1e-3) * long * (u < 1e-3 ? 0 : 1) * 1.0 + long * u * 0.2, -(1 - Math.cos(a)) * long * 0.5 - 0.006, (v - 0.5) * wide + 0.012 * Math.sin(v * 9 + u * 3) * u] }, 18, 6), { color: '#e3d3ae', rough: 0.9, through: 0.3, texture: (u, v) => 0.78 + 0.3 * tile(u * 1.3 + long, v * 2) }, pose3d({ at, turn }))
    const tape = [strip([-X - 0.005, -Y - 0.002, h - 0.06], [0, 0, 0.2], -0.13, 0.15, 1.3), strip([X - 0.06, -Y - 0.002, 0.075], [0, 0.1, 0], 0.13, 0.11, 1.1), strip([-X - 0.004, -Y - 0.002, 0.09], [0, -0.15, 0], 0.1, 0.1, 0.9)]
    const knob = part3d(merge(moved(lathe([[0.05, 0], [0.05, 0.02], [0.042, 0.026], [0, 0.027]], { sides: 24 }), [0.0 - 0.1, 0, h + 0.004]), moved(lathe([[0.03, 0], [0.03, 0.05], [0.026, 0.056], [0, 0.056]], { sides: 20 }), [0.0 - 0.1, 0, h + 0.02])), DARK)
    return rig3d([
        board, part3d(kinds[0]!, METAL), part3d(kinds[1]!, DARK), part3d(kinds[2]!, { color: '#b9b0a0', metal: 1, rough: 0.42 }), ...glows, part3d(legs, METAL),
        part3d(cells, { color: '#b8b4aa', metal: 1, rough: 0.36, texture: (u, v) => (0.9 + 2.4 * Math.exp(-(((u - 0.7) / 0.03) ** 2)) + 1.2 * Math.exp(-(((u - 0.82) / 0.03) ** 2))) * (v > 0.2 && v < 0.5 ? 0.92 : 1) }), part3d(clips, METAL),
        part3d(discs, CERAMIC), part3d(merge(...bars.map(([x, z, a]) => bar(x, z, a))), TAN), part3d(bands, { color: '#e0b23c', rough: 0.5 }), part3d(leads, METAL),
        part3d(merge(coil(ring)), { color: '#3b4a3a', rough: 0.6 }), part3d(merge(coil(turns)), { color: '#b5502a', rough: 0.35 }), ...wires, knob,
        edges, ...panes, ...tape,
    ], place)
}

/** The waist of a man: a shirt, a belt, trousers and an open jacket. The machine hangs on the belt at the origin. */
export function waist(): Part3D {
    const R = 1.5, around = (a: number, r: number, z: number): Vec3 => [Math.sin(a) * r * 1.25, R + 0.2 - Math.cos(a) * r, z]
    const cloth = surface((u, v): Vec3 => { const a = (u - 0.5) * 1.9, z = lerp(-1.3, 1.5, v), fold = 0.03 * Math.sin(u * 31 + Math.sin(z * 3) * 0.8) * smoothstep(clamp((z - 0.55) / 0.3)) + 0.018 * Math.sin(u * 23 + z * 2) * smoothstep(clamp((0.2 - z) / 0.3)); return around(a, R + fold + 0.05 * smoothstep(clamp((z - 0.56) / 0.12)), z) }, 90, 60)
    const belt = surface((u, v): Vec3 => around((u - 0.5) * 1.9, R + 0.045 + 0.012 * Math.sin(v * Math.PI), lerp(0.33, 0.53, v)), 60, 6)
    const loops = merge(...[-0.5, 0.34].map((a) => { const [x, y] = around(a, R + 0.07, 0); return moved(box(0.07, 0.02, 0.3, 0.006), [x, y, 0.43], [0, 0, a]) }))
    const flap = (s: number) => surface((u, v): Vec3 => { const z = lerp(-1.3, 1.5, v), a = s * (lerp(0.31, 0.95, u) + 0.03 * Math.sin(z * 1.7) - 0.05 * (1 - v) * (1 - u)); return around(a, R + 0.14 + 0.06 * Math.sin(u * 5 + z) - 0.1 * (1 - u) * (1 - u) * 0.4, z) }, 24, 30)
    return rig3d([
        part3d(cloth, { color: '#e8e2d6', rough: 0.95, texture: (u, v) => { const z = lerp(-1.3, 1.5, v); return z > 0.4 ? 0.3 + 0.05 * tile(u * 18, v * 18) - 0.04 * (Math.abs((u * 44) % 1 - 0.5) < 0.05 ? 1 : 0) : [0.028, 0.032, 0.042] } }),
        part3d(belt, { color: '#2c1710', rough: 0.4, texture: (u, v) => (Math.min(v, 1 - v) < 0.09 && Math.abs((u * 160) % 1 - 0.5) < 0.3 ? 2.2 : 0.85 + 0.3 * tile(u * 9, v)) }), part3d(loops, { color: '#23262e', rough: 0.95 }),
        part3d(flap(-1), { color: '#23262e', rough: 0.95, texture: (u, v) => 0.8 + 0.3 * tile(u * 9, v * 30) }), part3d(flap(1), { color: '#23262e', rough: 0.95, texture: (u, v) => 0.8 + 0.3 * tile(u * 9, v * 30) }),
    ])
}
/** The wires that hang from the machine, three around each other. */
export function cord(clockOf: { time: number }, points: readonly Vec3[], pulse: Pulse, turns = 9, radius = 0.011): Part3D[] {
    const line = way(points, 22)
    return (['#d8402c', '#f0e9da', '#191716'] as const).flatMap((color, i) => wire(line.map(([x, y, z], k) => { const a = k / line.length * turns * TAU + i * TAU / 3; return [x + Math.cos(a) * radius * 1.3, y + Math.sin(a) * radius * 1.3, z] as Vec3 }), radius, color, clockOf, i === 0 ? pulse : undefined, C.clear))
}

// ── A pack of cigarettes, of no brand ───────────────────────────────────────

export function pack(place: (time: number) => Pose3D): Part3D {
    const { w, h, d } = BOX
    // A soft pack: a rounded box of paper, a little crushed.
    const ringAt = (z: number): Vec3[] => Array.from({ length: 40 }, (_, k) => {
        const a = k / 40 * TAU, c = Math.cos(a), s = Math.sin(a), q = Math.pow(Math.pow(Math.abs(c), 7) + Math.pow(Math.abs(s), 7), -1 / 7), crush = 1 - 0.02 * tile(z * 0.7 + 0.2, a * 0.16)
        return [c * q * w / 2 * crush, s * q * d / 2 * (crush - 0.025 * Math.sin(z / h * Math.PI)), z]
    })
    const heights = [0, 0.006, 0.02, 0.12, 0.25, 0.4, 0.55, 0.7, 0.8, h - 0.02, h - 0.006, h]
    const body = part3d(loft(heights.map((z, i) => { const k = i === 0 || i === heights.length - 1 ? 0.95 : i === 1 || i === heights.length - 2 ? 0.985 : 1; return ringAt(z).map(([x, y, q]) => [x * k, y * k, q] as Vec3) })), { color: '#ddd2b8', rough: 0.6, texture: (_u, v) => {
        const q = v * (heights.length - 1), i = Math.min(heights.length - 2, q | 0), z = lerp(heights[i]!, heights[i + 1]!, q - i) / h
        const old = 0.93 + 0.1 * tile(_u * 5, z * 2)
        // A band of teal, two lines, and the foil of the top.
        if (z > 0.9) { const f = 0.8 + 0.5 * tile(_u * 9, z * 14); return [f * 0.92, f * 0.95, f * 1.05] }
        if (z > 0.882) return [0.5, 0.5, 0.5]
        if (z > 0.3 && z < 0.62) return [0.05 * old, 0.24 * old, 0.29 * old]
        if ((z > 0.26 && z < 0.276) || (z > 0.644 && z < 0.66)) return [0.72 * old, 0.2 * old, 0.1 * old]
        return old
    } })
    const letters = (words: string, size: number, z: number) => { const k = size / 100; return part3d(merge(...figures(words, 100, 0.2).map((g) => [g.mesh, pose3d({ at: [0, -d / 2 - 0.0005, z], turn: [Math.PI / 2, 0, 0], scale: [k, k, 0.004] })] as const)), { color: '#f6ecd6', rough: 0.5, shadow: false }) }
    const stamp = part3d(surface((u, v): Vec3 => { const s = (u - 0.5) * 0.46; const over = Math.max(0, Math.abs(s) - d / 2 + 0.006); return [(v - 0.5) * 0.17 - 0.02, clamp(s, -d / 2 - 0.004, d / 2 + 0.004), h + 0.004 - over] }, 30, 4), { color: '#8fb0c4', rough: 0.7, texture: (u, v) => 0.82 + 0.2 * (Math.sin(v * 60) * Math.sin(u * 120) > 0 ? 1 : 0.6) })
    const stick = (x: number, y: number, up: number, lean: number, i: number) => rig3d([
        part3d(tube([[0, 0, 0], [0, 0, up]], 0.038, { sides: 20 }), { color: '#fbf6ea', rough: 0.7, texture: (u, v) => 0.95 + 0.06 * tile(u * 3 + i, v * 2) }),
        part3d(lathe([[0.034, up + 0.0006], [0, up + 0.0016]], { sides: 18 }), { color: '#a8763a', rough: 1, texture: (u, v) => 0.55 + 0.7 * tile(u * 2 + i, v * 1.5) }),
    ], pose3d({ at: [x, y, h - 0.06], turn: [lean * 0.4, lean, 0] }))
    const foil = part3d(merge(...[0, 1, 2, 3, 4].map((k) => moved(surface((u, v): Vec3 => [(u - 0.5) * 0.1 + 0.02 * Math.sin(v * 5 + k), 0.03 * Math.sin(u * 4 + k * 2) * v, v * (0.05 + 0.03 * hash(k))], 6, 4), [0.06 + (k % 3) * 0.09, (k < 3 ? -1 : 1) * 0.085, h - 0.008], [k < 3 ? -0.3 : 0.3, 0.1, 0]))), { color: '#d8dadd', metal: 0.9, rough: 0.35 })
    const top = part3d(surface((u, v): Vec3 => { const a = u * TAU, c = Math.cos(a), q = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 7) + Math.pow(Math.abs(q), 7), -1 / 7) * (0.945 - 0.945 * v); return [c * k * w / 2, q * k * d / 2, h + 0.0015 + 0.003 * tile(u * 5, v * 3)] }, 48, 8), { color: '#cfd2d6', metal: 0.85, rough: 0.35, texture: (u, v) => 0.75 + 0.4 * tile(u * 11, v * 6) })
    return rig3d([body, top, letters('CIGARETTES', 0.105, 0.405), stamp, foil, stick(0.2, -0.04, 0.2, 0.06, 0), stick(0.115, -0.03, 0.13, 0.02, 1), stick(0.19, 0.045, 0.1, 0.05, 2)], place)
}

// ── A shoe, cut open ────────────────────────────────────────────────────────

export const SHOE = { toe: 1.62, heel: -1.42 }
/** Half the width of the shoe, and the height of its top, for a place along it. */
const halfWide = (x: number) => { const k = [[-1.47, 0.03], [-1.43, 0.16], [-1.35, 0.26], [-1.15, 0.345], [-0.7, 0.345], [-0.2, 0.34], [0.35, 0.43], [0.75, 0.475], [1.1, 0.43], [1.4, 0.29], [1.56, 0.15], [1.62, 0.03]] as const; return curve(k, x) }
const topOf = (x: number) => curve([[-1.42, 0.9], [-1.2, 1.06], [-0.9, 1.06], [-0.55, 1.1], [-0.2, 1.03], [0.1, 0.9], [0.5, 0.77], [0.9, 0.69], [1.2, 0.63], [1.45, 0.5], [1.62, 0.22]] as const, x)
const lowOf = (x: number) => curve([[-1.42, 0.3], [-0.8, 0.29], [-0.3, 0.2], [0.2, 0.12], [0.8, 0.1], [1.2, 0.12], [1.62, 0.17]] as const, x)
function curve(points: readonly (readonly [number, number])[], x: number): number {
    if (x <= points[0]![0]) return points[0]![1]
    for (let i = 1; i < points.length; i++) if (x <= points[i]![0]) {
        const [a, b] = [points[i - 1]!, points[i]!], p = points[Math.max(0, i - 2)]!, q = points[Math.min(points.length - 1, i + 1)]!, w = b[0] - a[0], t = (x - a[0]) / w
        const ma = (b[1] - p[1]) / (b[0] - p[0] || 1) * w, mb = (q[1] - a[1]) / (q[0] - a[0] || 1) * w, t2 = t * t, t3 = t2 * t
        return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * mb
    }
    return points[points.length - 1]![1]
}
/** The outside of the upper. */
const last: Field = (x, y, z) => {
    const xc = clamp(x, -1.47, 1.615), w = Math.max(0.03, halfWide(xc)), top = topOf(xc), low = lowOf(xc), mid = low + (top - low) * 0.36, hz = z > mid ? top - mid : mid - low + 0.06, a = Math.abs(y - 0.03 * Math.max(0, xc)) / w, b = Math.abs(z - mid) / hz, p = z > mid ? 2.2 : 3.4
    const k = Math.pow(Math.pow(a, p) + Math.pow(b, p), 1 / p), d = (k - 1) * Math.min(w, hz) * 0.85
    return Math.max(Math.hypot(Math.max(0, Math.abs(x - 0.08) - 1.55), Math.max(0, d)) + Math.min(0, d), low - 0.02 - z)
}
/** The window that the cut makes in the side of the shoe. */
const cutOut: Field = (x, y, z) => { const p = 2.6, a = Math.pow(Math.pow(Math.abs((x - 0.72) / 0.86), p) + Math.pow(Math.abs((z - 0.42) / (0.36 + 0.06 * clamp(1 - x))), p), 1 / p); return Math.max((a - 1) * 0.36, y - 0.1) }
const mouth: Field = (x, _y, z) => (Math.hypot((x + 0.82) / 0.4, (z - 1.22) / 0.36) - 1) * 0.36

const TOE: Vec3 = [0.74, -0.17, 0.43]
export interface Taps { (time: number): number }
/**
 * A man's shoe, cut open on the side of the big toe, with the foot in it and the switch under the toe. It looks to +x.
 * @param press how far the toe is down, from 0 to 1 @param pulse the light that runs up the wire
 */
export function shoe(clockOf: { time: number }, press: Taps, pulse: Pulse): Part3D {
    const most = (a: number, b: number, k: number) => -blend(-a, -b, k)
    const shell: Field = (x, y, z) => most(most(Math.abs(last(x, y, z) + 0.032) - 0.032, -cutOut(x, y, z), 0.022), -mouth(x, y, z), 0.022)
    const upper = carve(shell, [-1.55, -0.6, 0.02], [1.75, 0.6, 1.25], 0.02, (x, y, z) => [Math.max(-cutOut(x, y, z), -mouth(x, y, z) * 0.6), last(x, y, z) < -0.035 ? -10 + x : x])
    const sole: Field = (x, y, z) => {
        const xc = clamp(x, -1.45, 1.66), w = halfWide(clamp(xc * 0.985, -1.42, 1.615)) + 0.045, side = Math.max(Math.abs(y - 0.03 * Math.max(0, xc)) - w, Math.abs(x - 0.1) - 1.56), low = lowOf(clamp(xc, -1.42, 1.62)), heel = x < -0.62 ? 0 : low - 0.1
        return most(most(side, z - low + 0.005, 0.03), heel - z, 0.03)
    }
    const under = carve(sole, [-1.6, -0.62, -0.04], [1.76, 0.62, 0.42], 0.03, (x, y, z) => [x, z])
    // The foot: the sock ends where the cut begins.
    const body: Field = (x, y, z) => {
        let q = limb(x, y, z, [-1.04, 0.0, 0.58], [-0.2, 0.0, 0.6], 0.2, 0.22)
        q = blend(q, limb(x, y, z, [-0.84, 0, 0.7], [-0.85, 0, 2.2], 0.2, 0.28), 0.22)
        q = blend(q, limb(x, y, z, [-0.6, 0, 0.74], [0.55, 0.02, 0.48], 0.21, 0.17), 0.2)
        q = blend(q, ballOf(x, y, z, 0.64, -0.15, 0.43, 0.27, 0.19, 0.18), 0.12)
        return blend(q, ballOf(x, y, z, 0.56, 0.16, 0.42, 0.28, 0.18, 0.15), 0.12)
    }
    const toes: Field = (x, y, z) => {
        let q = 9
        for (const [y0, x1, r] of [[0.03, 1.28, 0.085], [0.14, 1.2, 0.078], [0.235, 1.1, 0.072], [0.31, 0.98, 0.066]] as const) q = Math.min(q, blend(limb(x, y, z, [0.7, y0 * 0.9, 0.43], [x1 - 0.16, y0, 0.44], r, r * 0.9), limb(x, y, z, [x1 - 0.16, y0, 0.44], [x1, y0, 0.36], r * 0.9, r), 0.05))
        return blend(q, body(x, y, z), 0.06)
    }
    const skinFront: Field = (x, y, z) => Math.max(toes(x, y, z), 0.3 - x)
    const inner: Field = (x, y, z) => Math.max(body(x, y, z) - 0.026, z < 1.0 ? last(x, y, z) + 0.075 : -9)
    const sockBack: Field = (x, y, z) => Math.max(inner(x, y, z) + 0.006 * Math.sin(Math.atan2(y, x + 0.85) * 34) * (z > 0.95 ? 1 : 0.4), x - 0.44 - 0.05 * Math.sin(z * 11))
    const skin: Material3D = { color: '#b98a76', rough: 0.55, through: 0.06, texture: (u, v) => { const q = 0.9 + 0.14 * tile(u * 1.3, v * 1.5) + 0.05 * (tile(u * 9, v * 9) - 0.5), red = 0.12 * smoothstep(clamp((u - 0.35) / 0.3)); return [q, q * (0.97 - red), q * (0.95 - red)] } }
    const toe1: Field = (x, y, z) => {
        const q = blend(limb(x, y, z, [0, 0, 0], [0.36, 0, 0.0], 0.14, 0.112), ballOf(x, y, z, 0.49, 0, -0.012, 0.19, 0.138, 0.12), 0.09)
        return blend(q, ballOf(x, y, z, -0.02, 0, -0.01, 0.2, 0.145, 0.15), 0.1)
    }
    const toeMesh = carve(toe1, [-0.3, -0.26, -0.26], [0.8, 0.26, 0.26], 0.0165)
    const nail = carve((x, y, z) => Math.max(toe1(x, y, z) - 0.009, (Math.hypot((x - 0.585) / 1.3, y) - 0.086) * 0.9, 0.05 - z), [0.4, -0.14, 0.02], [0.8, 0.14, 0.2], 0.0105)
    const hinge = (t: number) => pose3d({ at: TOE, turn: [0, lerp(-0.1, 0.115, press(t)), 0] })
    // The switch: a small dark case with a lever of spring steel.
    const sw = { x: 1.18, y: -0.17, z: 0.175 }
    const caseOf = part3d(merge(moved(box(0.36, 0.16, 0.12, 0.012), [sw.x, sw.y, sw.z]), moved(box(0.05, 0.16, 0.05, 0.006), [sw.x - 0.15, sw.y, sw.z + 0.07])), { color: '#22242b', rough: 0.32 })
    const screws = part3d(merge(...[-0.12, 0.12].map((o) => moved(lathe([[0.03, 0], [0.03, 0.01], [0.022, 0.016], [0, 0.016]], { sides: 16 }), [sw.x + o, sw.y - 0.079, sw.z - 0.01], [Math.PI / 2, 0, 0]))), METAL)
    const lever = part3d(merge(moved(box(0.38, 0.1, 0.01, 0.003), [0.19, 0, 0]), moved(tube([[0.36, -0.05, 0.014], [0.36, 0.05, 0.014]], 0.026, { sides: 14 }), [0, 0, 0])), { color: '#efe8da', metal: 1, rough: 0.22 }, (t) => pose3d({ at: [sw.x - 0.16, sw.y, sw.z + 0.092], turn: [0, lerp(-0.23, -0.03, press(t)), 0] }))
    const lamp = part3d(sphere(0.03, { sides: 14, rings: 8 }), { color: C.clear, rough: 1, metal: 1, glow: 4, shadow: false }, pose3d({ at: [sw.x, sw.y - 0.084, sw.z - 0.01] }))
    lamp.visible = (t) => press(t) > 0.5
    // The wire: from the switch, back under the arch, up inside the heel and into the trousers.
    const path = (o: number) => way([[sw.x - 0.17, -0.2 + o, 0.17], [0.86, -0.27 + o, 0.2 + o], [0.5, -0.3, 0.25 + o], [0.1, -0.24, 0.34 + o], [-0.3, -0.22 - o, 0.5], [-0.58, -0.235, 0.72 + o], [-0.72, -0.25 + o, 0.98], [-0.78, -0.275, 1.2], [-0.8, -0.3 + o, 1.42], [-0.82, -0.33, 2.4]], 12)
    const cords = [wire(path(0), 0.017, '#d8402c', clockOf, pulse, C.clear), wire(path(0.034), 0.015, '#f0e9da', clockOf), wire(path(-0.032), 0.015, '#191716', clockOf)].flat()
    // The laces, and the line of the toe cap.
    const roof = (x: number, y: number) => { let z = 1.3; for (; z > 0.2 && last(x, y, z) > 0.012; z -= 0.008); return z }
    const laces: Mesh3D[] = []
    for (let k = 0; k < 5; k++) { const x = -0.36 + k * 0.135, w = 0.1 + k * 0.004; for (const s of [-1, 1]) laces.push(tube(Array.from({ length: 11 }, (_, j) => { const u = j / 10, y = lerp(-w, w, u) * s, xx = x + u * 0.1 * 1.0; return [xx, y, roof(xx, y) + 0.012 + 0.016 * Math.sin(u * Math.PI)] as Vec3 }), 0.02, { sides: 8, flat: 0.6 })) }
    const bow = [1, -1].map((s) => tube(way([[-0.38, 0, roof(-0.38, 0) + 0.04], [-0.46, 0.16 * s, roof(-0.46, 0.12 * s) + 0.07], [-0.34, 0.27 * s, roof(-0.34, 0.2 * s) + 0.0], [-0.26, 0.14 * s, roof(-0.26, 0.12 * s) + 0.05], [-0.38, 0.0, roof(-0.38, 0) + 0.05]], 6), 0.02, { sides: 8, flat: 0.6 }))
    const leather: Material3D = { color: '#2d1812', rough: 0.42, texture: (u, v) => {
        if (u > -0.012) return [12, 17, 13] // the raw edge of the leather
        const inside = v < -5, x = inside ? v + 10 : v, k = 0.86 + 0.28 * tile(x * 2.3, u * 0.6 + x * 0.7)
        if (inside) return [3.6 * k, 2.9 * k, 2.3 * k]
        const seam = Math.min(Math.abs(x - 0.98), Math.abs(x - 1.01)) < 0.006 ? 0.45 : 1
        return k * seam
    } }
    const trouser = (() => {
        const ringOf = (z: number, k: number): Vec3[] => Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU, fold = 1 + 0.035 * Math.sin(a * 5 + z * 6) * k + 0.05 * Math.sin(a * 3 - z * 9) * Math.exp(-((z - 1.4) ** 2) / 0.04) + 0.06 * Math.exp(-((a - Math.PI * 1.5) ** 2) / 0.02); return [-0.82 + Math.cos(a) * (0.43 + 0.05 * (z - 1.3)) * fold, Math.sin(a) * (0.38 + 0.05 * (z - 1.3)) * fold, z + 0.05 * Math.cos(a) * k] })
        const list = [1.3, 1.31, 1.36, 1.44, 1.52, 1.6, 1.75, 1.95, 2.2, 2.5, 2.9, 3.4].map((z) => ringOf(z, z < 1.8 ? 1 : 0.5))
        return loft(list, { caps: false })
    })()
    return rig3d([
        part3d(upper, leather),
        part3d(under, { color: '#1b100b', rough: 0.45, texture: (u, v) => (Math.abs(v - lowOf(u) + 0.05) < 0.012 ? 1.9 : 1) * (0.85 + 0.3 * tile(u * 2, v * 6)) }),
        part3d(carve(skinFront, [0.28, -0.5, 0.06], [1.5, 0.5, 0.8], 0.024, (x, _y, z) => [x - 0.74, z]), skin),
        part3d(carve(sockBack, [-1.5, -0.5, 0.2], [0.6, 0.5, 1.8], 0.03), { color: '#3a424d', rough: 0.95, texture: (u, v) => 0.8 + 0.3 * tile(u * 9, v * 6) }),
        rig3d([part3d(toeMesh, skin), part3d(nail, { color: '#c9a08c', rough: 0.22 })], hinge),
        caseOf, screws, lever, lamp, ...cords,
        part3d(merge(...laces, ...bow), { color: '#120b09', rough: 0.7 }),
        part3d(trouser, { color: '#353b48', rough: 0.95, texture: (u, v) => 0.8 + 0.25 * tile(u * 14, v * 22) + (Math.abs((u * 34) % 1 - 0.5) < 0.04 ? 0.25 : 0) }),
    ])
}

// ── An ear ──────────────────────────────────────────────────────────────────

/** The head of a man from the side, as far as the light reaches. He looks to +x. The ear is at the origin, and it looks to -y. */
export function ear(clockOf: { time: number }, pulse: Pulse): Part3D {
    const skull: Field = (x, y, z) => {
        let q = ballOf(x, y, z, 0.0, 0.86, 0.22, 1.0, 0.8, 1.08)
        q = blend(q, limb(x, y, z, [0.14, 0.52, -0.5], [0.7, 0.66, -0.8], 0.4, 0.28), 0.34)                    // the jaw
        q = blend(q, limb(x, y, z, [-0.28, 0.92, -0.5], [-0.36, 0.96, -2.0], 0.6, 0.68), 0.26)                // the neck
        q = blend(q, limb(x, y, z, [-0.02, 0.3, -0.5], [0.26, 0.86, -1.9], 0.15, 0.18), 0.26)                  // the muscle behind the jaw
        return blend(q, limb(x, y, z, [0.34, 0.3, 0.02], [0.75, 0.4, 0.1], 0.15, 0.12), 0.26)                  // the cheekbone
    }
    // Hair of 1961: short at the sides, with a whisker before the ear, and clear skin around the ear.
    const hairless = (x: number, z: number) => {
        const around = Math.hypot((x + 0.045) / 0.215, (z - 0.06) / 0.325) - 1
        const front = (z > 0.36 ? 0.36 + (z - 0.36) * 0.42 : lerp(0.2, 0.36, clamp((z + 0.02) / 0.38))) - x, low = x > 0.02 ? z + 0.04 + 0.4 * Math.max(0, 0.16 - x) : z + 0.44 - 0.75 * (x + 0.3)
        return Math.min(around * 0.26, front, low * 0.8)
    }
    const ragged = (x: number, z: number) => hairless(x, z) + 0.035 * (tile(x * 2.1 + z * 0.4, z * 0.9 - x * 0.5) - 0.5) + 0.03 * (tile(x * 7 + z * 2, z * 1.7 - x) - 0.5)
    const thick = (x: number, z: number) => { const m = hairless(x, z); return m <= 0 ? 0 : 0.055 * smoothstep(clamp(m / 0.3)) + 0.016 * clamp(m / 0.05) * (tile(x * 2.4 + z * 0.9, z * 0.45 - x * 0.2) - 0.4) }
    // The places of the ear in its own plane: x forward, z up, y toward the camera.
    const helix = way([[0.075, 0.02, 0.0], [0.1, -0.05, 0.07], [0.115, -0.1, 0.16], [0.085, -0.14, 0.25], [0.0, -0.17, 0.3], [-0.1, -0.19, 0.27], [-0.165, -0.2, 0.17], [-0.175, -0.19, 0.05], [-0.145, -0.16, -0.08], [-0.095, -0.12, -0.18]], 4)
    const anti = way([[0.03, -0.1, 0.2], [-0.045, -0.13, 0.16], [-0.085, -0.135, 0.07], [-0.085, -0.13, -0.03], [-0.05, -0.12, -0.12], [0.0, -0.1, -0.15]], 4)
    const string = (list: readonly Vec3[], x: number, y: number, z: number, r: number) => { let q = 9; for (let k = 0; k + 1 < list.length; k++) { const d = limb(x, y, z, list[k]!, list[k + 1]!, r, r); if (d < q) q = d } return q }
    const pinna: Field = (x, y, z) => {
        // A dish between the helix and the head.
        const lean = -0.11 - 0.4 * (0.06 - x)
        let q = Math.max(ballOf(x, y - lean, z, -0.04, 0.03, 0.05, 0.16, 0.055, 0.27))
        q = blend(q, string(helix, x, y, z, 0.03), 0.028)
        q = blend(q, string(anti, x, y - -0.018, z, 0.036), 0.026)
        q = blend(q, limb(x, y, z, [-0.085, -0.148, 0.07], [-0.01, -0.125, 0.24], 0.03, 0.02), 0.026)
        q = blend(q, ballOf(x, y, z, -0.035, -0.085, -0.215, 0.085, 0.045, 0.095), 0.05)                       // the lobe
        q = blend(q, limb(x, y, z, [0.085, -0.02, -0.03], [0.058, -0.085, -0.045], 0.05, 0.03), 0.035)         // the tragus
        q = blend(q, limb(x, y, z, [-0.1, 0.12, 0.2], [-0.1, 0.12, -0.12], 0.1, 0.09), 0.08)                   // to the head
        q = -blend(-q, ballOf(x, y, z, -0.005, -0.14, -0.035, 0.07, 0.11, 0.085), 0.03)                        // the bowl
        return -blend(-q, ballOf(x, y, z, 0.03, -0.03, -0.035, 0.045, 0.09, 0.045), 0.02)                      // the canal
    }
    const all: Field = (x, y, z) => {
        const h = skull(x, y, z) - thick(x, z)
        return x < -0.32 || x > 0.26 || z < -0.42 || z > 0.44 || y > 0.4 ? h : blend(pinna(x, y, z), h, 0.05)
    }
    const look: Material3D = { color: '#b08a78', rough: 0.52, through: 0.05, texture: (x, z) => {
        const m = ragged(x, z)
        const grey = tile(x * 3.4 + z * 1.3, z * 0.55 - x * 0.35), hairy = smoothstep(clamp(m / 0.03))
        const q = 0.9 + 0.1 * tile(x * 1.7, z * 1.7) + 0.07 * (tile(x * 11, z * 11) - 0.5), warm = Math.exp(-((x / 0.22) ** 2 + ((z - 0.03) / 0.34) ** 2)), beard = 0.1 * smoothstep(clamp((x - 0.12) / 0.3)) * smoothstep(clamp((-0.1 - z) / 0.25)), stubble = m < 0 ? 0.35 * Math.exp(m / 0.035) * tile(x * 13, z * 6) : 0
        const k = 1 - beard - stubble, s0 = q * k * (1 + 0.06 * warm), s1 = q * k * (0.98 - 0.09 * warm), s2 = q * k * (0.97 - 0.09 * warm), dark = 0.022 + 0.085 * grey * grey
        return [lerp(s0, dark * 1.05, hairy), lerp(s1, dark * 0.95, hairy), lerp(s2, dark * 0.95, hairy)]
    } }
    const collarRing = (z: number, r: number): Vec3[] => Array.from({ length: 44 }, (_, i) => { const a = i / 44 * TAU; return [-0.3 + Math.cos(a) * r * 1.06, 0.95 + Math.sin(a) * r, z - 0.17 * Math.cos(a) + 0.06 * Math.max(0, -Math.sin(a))] })
    const collar = loft([collarRing(-1.5, 0.9), collarRing(-1.0, 0.79), collarRing(-0.965, 0.775), collarRing(-1.0, 0.76), collarRing(-1.4, 0.8)], { caps: false })
    const jacket = loft([collarRing(-2.4, 2.2), collarRing(-1.75, 1.5), collarRing(-1.36, 1.03), collarRing(-1.16, 0.91), collarRing(-1.13, 0.88), collarRing(-1.28, 0.86)], { caps: false })
    // The speaker in the canal, and a steel wire as thin as a hair that is glued down behind the jaw.
    const [sx, sy, sz] = [0.02, -0.045, -0.04]
    const speaker = part3d(merge(moved(lathe([[0.0, 0], [0.044, 0], [0.051, 0.008], [0.051, 0.05], [0.044, 0.06], [0.036, 0.062]], { sides: 32 }), [sx, sy, sz], [Math.PI / 2, 0, 0.2])), { color: '#c9a888', rough: 0.35 })
    const grill = part3d(merge(moved(lathe([[0.04, 0.052], [0.0, 0.058]], { sides: 28 }), [sx, sy, sz], [Math.PI / 2, 0, 0.2])), { color: '#8d8578', metal: 0.8, rough: 0.35, texture: (u, v) => ((Math.sin(u * TAU * 8) > 0) === (Math.sin(v * 20) > 0) ? 1 : 0.2) })
    const onSkin = (x: number, z: number) => { let q = -0.5; while (q < 0.9 && all(x, q, z) > 0.006) q += 0.004; return q - 0.01 }
    const thread = way([[0.005, -0.115, -0.085], [0.0, -0.125, -0.13], [-0.005, onSkin(-0.005, -0.2), -0.2], [-0.02, onSkin(-0.02, -0.3), -0.3], [-0.05, onSkin(-0.05, -0.42), -0.42], [-0.09, onSkin(-0.09, -0.6), -0.6], [-0.14, onSkin(-0.14, -0.8), -0.8], [-0.17, 0.2, -1.04]], 8)
    return rig3d([
        part3d(carve(all, [-0.72, -0.34, -1.0], [0.62, 0.36, 0.72], 0.0145), look),
        part3d(carve((x, y, z) => skull(x, y, z) - thick(x, z) + 0.012, [-1.15, -0.1, -1.6], [1.2, 1.1, 1.5], 0.05), look),
        part3d(collar, { color: '#f2ede2', rough: 0.85 }), part3d(jacket, { color: '#23262e', rough: 0.95, texture: (u, v) => 0.8 + 0.3 * tile(u * 20, v * 9) }),
        speaker, grill, ...wire(thread, 0.0055, '#e0d0bc', clockOf, pulse),
    ])
}

// ── Chips on the felt ───────────────────────────────────────────────────────

const CHIP = { r: 0.195, h: 0.033 }
/** A chip of ten cents. */
export function chip(color: string): Part3D {
    const { r, h } = CHIP
    const edge = lathe([[r - 0.01, 0], [r, 0.004], [r, h - 0.004], [r - 0.01, h]], { sides: 64 }), face = lathe([[r - 0.01, 0], [r * 0.72, 0], [r * 0.7, 0.001], [r * 0.5, 0.001], [0.0, 0.001]], { sides: 64 })
    const spots = (u: number) => Math.abs((u * 8) % 1 - 0.5) < 0.17
    const cream = [5.6, 5.0, 4.2] as const
    const side: Material3D = { color, rough: 0.5, texture: (u) => (spots(u) ? cream : 1) }
    const top: Material3D = { color, rough: 0.85, texture: (u, v) => { const q = v * 4; if (q < 1) return spots(u) ? cream : 1; if (q > 2.1 && q < 2.3) return cream; if (q >= 2.3) return [4.6, 4.1, 3.4]; return 0.92 } }
    const mark = part3d(merge(...figures('10¢', 100, 0.2).map((g) => [g.mesh, pose3d({ at: [0, 0, h + 0.0016], scale: [0.00125, 0.00125, 0.004] })] as const)), { color: '#1d1512', rough: 0.6, shadow: false })
    return rig3d([part3d(edge, side), part3d(face, top, pose3d({ at: [0, 0, h] })), mark])
}
/** A part of the layout of the table: the cells of the numbers, in three rows, with felt around them. Numbers go along x. */
export const CELL = { w: 0.52, d: 0.66 }
export const cellAt = (n: number): Vec3 => [(Math.floor((n - 1) / 3) - 5.5) * CELL.w, ((n - 1) % 3 - 1) * CELL.d, 0]
export function layout(from = 1, to = 36): Part3D {
    const lines: Mesh3D[] = [], reds: (readonly [Mesh3D, Pose3D])[] = [], blacks: (readonly [Mesh3D, Pose3D])[] = [], ink: (readonly [Mesh3D, Pose3D])[] = []
    const line = (x0: number, y0: number, x1: number, y1: number, w = 0.012): Mesh3D => { const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2; return surface((u, v): Vec3 => [lerp(x0, x1, u) + nx * (v * 2 - 1), lerp(y0, y1, u) + ny * (v * 2 - 1), 0.002], 12, 1) }
    const c0 = Math.floor((from - 1) / 3), c1 = Math.floor((to - 1) / 3), X0 = (c0 - 6) * CELL.w, X1 = (c1 - 5) * CELL.w
    for (let k = 0; k <= 3; k++) lines.push(line(X0, (k - 1.5) * CELL.d, X1, (k - 1.5) * CELL.d))
    for (let k = c0; k <= c1 + 1; k++) lines.push(line((k - 6) * CELL.w, -1.5 * CELL.d, (k - 6) * CELL.w, 1.5 * CELL.d))
    const oval = lathe([[0.21, 0], [0.0, 0.0005]], { sides: 40 })
    for (let n = from; n <= to; n++) {
        const [x, y] = cellAt(n), at = pose3d({ at: [x, y, 0.0016], scale: [0.92, 1.18, 1] });
        (RED.has(String(n)) ? reds : blacks).push([oval, at])
        for (const g of figures(String(n), 100, 0.2)) ink.push([g.mesh, pose3d({ at: [x, y - 0.0, 0.0036], turn: [0, 0, Math.PI / 2], scale: [0.0021, 0.0021, 0.004] })])
    }
    const flat = (color: string): Material3D => ({ color, rough: 0.95, shadow: false })
    return rig3d([part3d(merge(...lines), flat('#e8dcae')), part3d(merge(...reds), flat('#94141c')), part3d(merge(...blacks), flat('#101011')), part3d(merge(...ink), flat('#f3e9d2'))])
}
