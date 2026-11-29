// A casino wheel as a solid, and a ball that moves as a ball moves. One unit is 20 centimeters.
import { mesh3d, assertEqual, pose3d, rig3d, part3d, type Mesh3D, type Pose3D, type Part3D, type Material3D, type Vec3 } from 'vizmatic/stage'
import { C, TAU, clamp, glyphs, hash, lerp, poster, smoothstep } from '../kit'

const { ball: sphere, box, extrude, lathe, merge, sheet: surface, tube } = mesh3d

// ── The numbers ─────────────────────────────────────────────────────────────

// The order of an American wheel, clockwise.
export const ORDER = '0 28 9 26 30 11 7 20 32 17 5 22 34 15 3 24 36 13 1 00 27 10 25 29 12 8 19 31 18 6 21 33 16 4 23 35 14 2'.split(' ')
assertEqual(ORDER.length, 38, 'an American wheel has 38 pockets')
assertEqual(new Set(ORDER).size, 38, 'each pocket once')
export const RED = new Set('1 3 5 7 9 12 14 16 18 19 21 23 25 27 30 32 34 36'.split(' '))
assertEqual(RED.size, 18, '18 red pockets')
export const POCKET = TAU / 38
/** The pocket that the ball falls into, and the eighth of the wheel that the last tone names: five numbers around it. */
export const WIN = 13
export const FAVORED = [10, 11, 12, 13, 14]
assertEqual(FAVORED.includes(WIN), true, 'the ball falls into the favored eighth')
// ORDER runs clockwise from above, and an angle grows the other way around.
export const pocketAngle = (i: number) => -i * POCKET

// ── Wood, metal, light ──────────────────────────────────────────────────────

const N = 256
const TILE = (() => {
    const out = new Float32Array(N * N)
    for (let o = 0; o < 5; o++) {
        const cells = 8 << o, a = Math.pow(0.55, o)
        const at = (i: number, j: number) => hash(((i % cells) + cells) % cells * 1.37 + (((j % cells) + cells) % cells) * 91.7 + o * 513.1)
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const u = x / N * cells, v = y / N * cells, i = Math.floor(u), j = Math.floor(v), s = smoothstep(u - i), t = smoothstep(v - j)
            out[y * N + x]! += a * lerp(lerp(at(i, j), at(i + 1, j), s), lerp(at(i, j + 1), at(i + 1, j + 1), s), t)
        }
    }
    let low = Infinity, high = -Infinity
    for (const q of out) { if (q < low) low = q; if (q > high) high = q }
    return out.map((q) => (q - low) / (high - low))
})()
/** Smooth noise that repeats after 1, from 0 to 1. */
export function tile(x: number, y: number): number {
    const u = (x - Math.floor(x)) * N, v = (y - Math.floor(y)) * N, i = u | 0, j = v | 0, s = u - i, t = v - j, i1 = (i + 1) & 255, j1 = ((j + 1) & 255) * N, j0 = (j & 255) * N
    const a = TILE[j0 + (i & 255)]!, b = TILE[j0 + i1]!, c = TILE[j1 + (i & 255)]!, d = TILE[j1 + i1]!
    return a + (b - a) * s + (c - a + (a - b - c + d) * s) * t
}
/** The grain of a board: `x` along it, `y` across it, both in units. */
export function grain(x: number, y: number): [number, number, number] {
    const warp = tile(x * 0.11, y * 0.21) * 2.2, band = tile(x * 0.06 + 0.3, y * 1.5 + warp * 0.22), fine = tile(x * 0.5, y * 9.5 + warp * 0.6)
    const k = 0.42 + 0.95 * band + 0.34 * (fine - 0.5), pore = tile(x * 1.7 + 0.5, y * 23) > 0.73 ? 0.82 : 1
    const v = Math.max(0.1, k) * pore
    return [v, v * (0.84 + 0.16 * v), v * (0.74 + 0.26 * v)]
}

/**
 * Where the camera is, and the time. A material that mirrors the room needs to know. The pixels of a frame can be made after
 * the next frames are built, so a material calls `sync` when the room is at another time than its pixels.
 */
export interface Room { eye: Vec3; time: number; lamp?: number; sync?: (time: number) => void }
// The lamp over the table, one over the next table, and the bulbs of the room.
const LAMPS = [{ x: -0.5, y: 0.5, z: 6.5, w: 2.1, d: 0.62, power: 7.5 }, { x: 8.5, y: 13, z: 6.5, w: 2.6, d: 0.8, power: 4 }, { x: -9, y: 12, z: 6.0, w: 2.6, d: 0.8, power: 3.4 }]
const BULBS = Array.from({ length: 26 }, (_, i) => { const a = (i + hash(i) * 0.7) / 26 * TAU, e = 0.1 + 0.4 * hash(i + 31); return [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e), 0.5 + hash(i + 77) * 1.2] as const })
/** How much light comes from a direction, at a place. */
export function shine(x: number, y: number, z: number, dx: number, dy: number, dz: number, soft = 0.16, lamp = 1): number {
    let sum = dz > 0 ? 0.1 * Math.exp(-dz * dz / 0.05) + 0.035 : 0.012 + 0.123 * Math.exp(-dz * dz / 0.02)
    if (dz > 0.06) for (const l of LAMPS) {
        const s = (l.z - z) / dz, hx = Math.abs(x + dx * s - l.x) - l.w, hy = Math.abs(y + dy * s - l.y) - l.d
        const reach = soft * s * 0.5
        if (hx < reach && hy < reach) sum += l.power * lamp * smoothstep(clamp(0.5 - hx / reach / 2)) * smoothstep(clamp(0.5 - hy / reach / 2))
    }
    if (dz > 0 && dz < 0.6) for (const b of BULBS) { const c = dx * b[0] + dy * b[1] + dz * b[2]; if (c > 0.985) sum += b[3] * 2.2 * Math.exp((c - 1) * (soft > 0.3 ? 260 : 900)) }
    return sum
}

export type Profile = readonly (readonly [number, number])[]
/** Round the corners of a profile, so that each edge catches the light. */
export function rounded(points: Profile, radius: number, steps = 4): [number, number][] {
    const out: [number, number][] = [[points[0]![0], points[0]![1]]]
    for (let i = 1; i + 1 < points.length; i++) {
        const [a, b, c] = [points[i - 1]!, points[i]!, points[i + 1]!], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(radius, la * 0.45, lc * 0.45)
        const p = [b[0] + (a[0] - b[0]) / la * k, b[1] + (a[1] - b[1]) / la * k], q = [b[0] + (c[0] - b[0]) / lc * k, b[1] + (c[1] - b[1]) / lc * k]
        for (let s = 0; s <= steps; s++) { const t = s / steps, u = 1 - t; out.push([u * u * p[0]! + 2 * u * t * b[0] + t * t * q[0]!, u * u * p[1]! + 2 * u * t * b[1] + t * t * q[1]!]) }
    }
    out.push([points[points.length - 1]![0], points[points.length - 1]![1]])
    return out
}
/** The place, the normal and the way along a turned shape, for a texture place. */
function turned(profile: Profile) {
    const m = profile.length, nr = new Float64Array(m), nz = new Float64Array(m), long = new Float64Array(m)
    for (let s = 0; s < m; s++) { const a = profile[Math.max(0, s - 1)]!, b = profile[Math.min(m - 1, s + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; nr[s] = (b[1] - a[1]) / l; nz[s] = -(b[0] - a[0]) / l; if (s > 0) long[s] = long[s - 1]! + Math.hypot(profile[s]![0] - profile[s - 1]![0], profile[s]![1] - profile[s - 1]![1]) }
    const out = { r: 0, z: 0, nr: 0, nz: 0, along: 0 }
    return (v: number) => {
        const q = clamp(v) * (m - 1), i = Math.min(m - 2, q | 0), t = q - i
        out.r = lerp(profile[i]![0], profile[i + 1]![0], t); out.z = lerp(profile[i]![1], profile[i + 1]![1], t)
        out.nr = lerp(nr[i]!, nr[i + 1]!, t); out.nz = lerp(nz[i]!, nz[i + 1]!, t); out.along = lerp(long[i]!, long[i + 1]!, t)
        const l = 1 / (Math.hypot(out.nr, out.nz) || 1)
        out.nr *= l; out.nz *= l
        return out
    }
}
/** What a shape that turns around the z axis mirrors of the room, from 0 up, for a texture place. `up` is -1 when the profile runs inward. */
function mirrored(profile: Profile, room: Room, soft: number, f0: number, up: number, lift: Vec3 = [0, 0, 0]) {
    const spot = turned(profile)
    return (u: number, v: number, t: number): number => {
        if (room.time !== t) room.sync?.(t)
        const q = spot(v), a = u * TAU, c = Math.cos(a), s = Math.sin(a), x = c * q.r + lift[0], y = s * q.r + lift[1], z = q.z + lift[2], nx = c * q.nr * up, ny = s * q.nr * up, nz = q.nz * up
        let vx = room.eye[0] - x, vy = room.eye[1] - y, vz = room.eye[2] - z
        const l = 1 / Math.hypot(vx, vy, vz)
        vx *= l; vy *= l; vz *= l
        const d = nx * vx + ny * vy + nz * vz
        if (d <= 0.01 && f0 < 0.5) return 0
        const flat = 1 - Math.max(d, 0.02), f = f0 + (1 - f0) * flat * flat * flat * flat * flat
        return f * shine(x, y, z, 2 * d * nx - vx, 2 * d * ny - vy, 2 * d * nz - vz, soft, room.lamp ?? 1)
    }
}
/** Varnish over a turned shape: the room in a thin clear coat. */
function varnish(profile: Profile, room: Room, strength = 1, soft = 0.16, sides = 120): Part3D {
    const spot = turned(profile), m = profile.length
    const over = profile.map(([r, z], s) => { const q = spot(s / (m - 1)), k = q.nz < -0.2 || (q.nr < 0 && q.nz < 0.1) ? -1 : 1; return [r + q.nr * 0.004 * k, z + q.nz * 0.004 * k] as [number, number] })
    const up = spot(0.5).nz < 0 ? -1 : 1, light = mirrored(over, room, soft, 0.045, up)
    return part3d(lathe(over, { sides }), { color: '#ffe4bd', rough: 1, metal: 1, glow: 4.2, shadow: false, clear: (u, v, t) => Math.min(0.97, strength * light(u, v, t) / 4.2) })
}
/** A turned piece of metal that mirrors the room. It stands still: its shape is the same when it turns. */
function bright(profile: Profile, color: string, room: Room, sides = 64, soft = 0.12, up = 1): Part3D {
    const light = mirrored(profile, room, soft, 1, up)
    return part3d(lathe(profile, { sides }), { color, metal: 1, rough: 0.24, texture: (u, v, t) => 0.42 + 1.5 * light(u, v, t) })
}

const at = (r: number, a: number, z: number): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, z]

// ── The shape ───────────────────────────────────────────────────────────────

const TRACK = 1.815, REST = 0.05, STONE = 1.53 // the way of the ball, and its radius
/** How steep the stator is under the ball: gentle at the track, steeper at the rotor. */
const steep = (r: number) => (r > 1.72 ? 0.225 : 0.225 + (1.72 - r) / 0.44 * 0.175)
const HIGH = (() => { const out: [number, number][] = []; let h = 0.442; for (let r = TRACK; r >= 1.265; r -= 0.005) { out.push([r, h]); h -= steep(r) * 0.005 } return out })()
/** How high the middle of the ball is on the stator. */
const ballHigh = (r: number) => { const k = clamp((TRACK - r) / 0.005, 0, HIGH.length - 1.001), i = k | 0; return lerp(HIGH[i]![1], HIGH[i + 1]![1], k - i) }
const floorOf = (r: number) => ballHigh(r) - REST * Math.hypot(1, steep(r))

const rim: Profile = rounded([[2.04, 0], [2.085, 0.06], [2.06, 0.16], [2.06, 0.3], [2.085, 0.36], [2.075, 0.44], [1.99, 0.5], [1.9, 0.505], [1.872, 0.488], [1.868, 0.46]], 0.035)
const track: Profile = rounded([[1.868, 0.462], [1.869, 0.42], [1.845, floorOf(1.815) + 0.002], [1.79, floorOf(1.79)], [1.735, floorOf(1.735)], [1.725, floorOf(1.72) + 0.006], [1.712, floorOf(1.712)]], 0.016)
const apron: Profile = Array.from({ length: 14 }, (_, i) => { const r = lerp(1.712, 1.31, i / 13); return [r, floorOf(r)] as const })
const lipZ = floorOf(1.31)
const stator: Profile = rounded([[1.312, lipZ + 0.004], [1.3, lipZ + 0.006], [1.284, lipZ - 0.006], [1.28, lipZ - 0.06]], 0.006)
const RING = { out: 1.272, in: 1.045, zOut: lipZ - 0.03, zIn: lipZ - 0.085 }
const FLOOR = { out: 1.03, in: 0.8, z: lipZ - 0.165 }
const cone: Profile = rounded([[0.752, RING.zIn - 0.005], [0.7, RING.zIn + 0.012], [0.28, RING.zIn + 0.21], [0.2, RING.zIn + 0.225]], 0.03, 6)
const hubZ = RING.zIn + 0.22
const turret: Profile = rounded([[0.25, hubZ - 0.03], [0.245, hubZ + 0.015], [0.2, hubZ + 0.035], [0.15, hubZ + 0.06], [0.105, hubZ + 0.12], [0.1, hubZ + 0.19], [0.135, hubZ + 0.22], [0.14, hubZ + 0.26], [0.1, hubZ + 0.29], [0.06, hubZ + 0.36], [0.055, hubZ + 0.43], [0.085, hubZ + 0.47], [0.08, hubZ + 0.52], [0.035, hubZ + 0.56], [0.0, hubZ + 0.57]], 0.02, 3)

/** Flat faces, each with its own light. */
function facets(tris: readonly (readonly [Vec3, Vec3, Vec3])[]): Mesh3D {
    const p: number[] = [], n: number[] = [], i: number[] = []
    for (const [a, b, c] of tris) {
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], l = Math.hypot(w[0]!, w[1]!, w[2]!) || 1
        for (const q of [a, b, c]) { i.push(p.length / 3); p.push(...q); n.push(w[0]! / l, w[1]! / l, w[2]! / l) }
    }
    return { p: Float32Array.from(p), n: Float32Array.from(n), uv: new Float32Array(p.length / 3 * 2), i: Uint32Array.from(i), closed: false }
}
/** A deflector: a long diamond of metal. */
function diamond(long: number, wide: number, high: number): Mesh3D {
    const [l, w, k] = [long / 2, wide / 2, 0.34], tip = (sx: number): Vec3 => [sx * l, 0, 0], side = (sy: number): Vec3 => [0, sy * w, 0], top = (sx: number): Vec3 => [sx * l * k, 0, high]
    const tris: [Vec3, Vec3, Vec3][] = []
    for (const sy of [-1, 1]) {
        tris.push([top(-1), top(1), side(sy)], [tip(-1), top(-1), side(sy)], [tip(1), top(1), side(sy)])
    }
    return facets(tris)
}

/** The figures of a text as thin solids. The fonts are there when a scene is made. */
export const figures = (n: string, size = 100, depth = 0.25) => glyphs(poster(n, 0, 0, size, C.ink)).map((g) => ({ mesh: extrude(g.path, depth, { pieces: 3 }) }))

/** The stator and what is on it: it stands still. */
export function bowl(room: Room): Part3D {
    const rimLong = turned(rim), apronAt = turned(apron)
    // The rim is eight boards with joints between them.
    const rimWood: Material3D = { color: '#5a3220', rough: 0.42, texture: (u, v) => { const q = rimLong(v), k = u * 8, i = Math.floor(k), joint = Math.abs(k - i - 0.5) > 0.494 ? 0.5 : 1, w = grain((k - i) * 1.55 + hash(i) * 7, q.along * 0.55 + hash(i + 9) * 3); return [w[0] * joint, w[1] * joint, w[2] * joint] } }
    const apronWood: Material3D = { color: '#47241a', rough: 0.4, texture: (u, v) => { const q = apronAt(v), k = u * 16, i = Math.floor(k), w = grain(q.r * 0.9 + hash(i) * 5, (k - i - 0.5) * 0.59 * q.r + hash(i + 4) * 3), joint = Math.abs(k - i - 0.5) > 0.49 ? 0.62 : 1, band = Math.abs(q.r - 1.655) < 0.006 || Math.abs(q.r - 1.365) < 0.005 ? 1.9 : 1; return [w[0] * joint * band, w[1] * joint * band, w[2] * joint * band] } }
    // Where balls have run for years, the wood of the track is bright.
    const trackAt = turned(track)
    const trackWood: Material3D = { color: '#7d5232', rough: 0.34, texture: (u, v) => { const q = trackAt(v), k = tile(u * 26, q.along * 3.1), worn = Math.exp(-(((q.r - 1.822) / 0.03) ** 2)); const c = 0.62 + 0.3 * k + 0.5 * worn; return [c, c * 0.94, c * 0.86] } }
    const brass: Material3D = { color: '#d9b36a', metal: 1, rough: 0.26 }
    // On the slope: first the turn of the diamond, then the slope, then the place around the wheel. Every second one lies across the way.
    const stones = merge(...Array.from({ length: 8 }, (_, i) => {
        const a = (i + 0.5) / 8 * TAU, gem = merge([diamond(0.2, 0.078, 0.04), pose3d({ turn: [0, 0, i % 2 === 0 ? 0 : Math.PI / 2] })])
        return [merge([gem, pose3d({ turn: [0, -Math.atan(steep(STONE)), 0] })]), pose3d({ at: at(STONE, a, floorOf(STONE) + 0.001), turn: [0, 0, a] })] as const
    }))
    return rig3d([
        part3d(lathe(rim, { sides: 144 }), rimWood), varnish(rim, room, 1, 0.14, 144),
        part3d(lathe(track, { sides: 144 }), trackWood), varnish(track.slice(0, -8), room, 0.8, 0.22, 144),
        part3d(lathe(apron, { sides: 144 }), apronWood), varnish(apron, room, 1.1, 0.14, 144),
        bright(stator, '#e2bd78', room, 120, 0.14, -1),
        part3d(stones, brass),
        // The dark under the gap between the stator and the rotor.
        part3d(lathe([[1.29, lipZ - 0.05], [1.2, lipZ - 0.07]], { sides: 96 }), { color: '#0a0504', rough: 1, shadow: false }),
        bright(turret, '#e6c27a', room, 64, 0.12, 1),
        varnish(cone.filter(([r]) => r > 0.262 && r < 0.74), room, 0.55, 0.3, 96),
        varnish([[RING.out, RING.zOut], [RING.in, RING.zIn]], room, 0.35, 0.2, 96),
    ])
}

/** A part of a ring from one angle to another, between two edges. */
const slice = (a0: number, a1: number, inner: readonly [number, number], outer: readonly [number, number], n = 3): Mesh3D => surface((u, v) => at(lerp(inner[0], outer[0], v), lerp(a0, a1, u), lerp(inner[1], outer[1], v)), n, 1)

/** The rotor: it turns. The figures of a pocket that is lit are dark. */
export function rotor(turn: (time: number) => number, lit: (pocket: number, time: number) => number = () => 0): Part3D {
    const reds: Mesh3D[] = [], blacks: Mesh3D[] = [], greens: Mesh3D[] = [], frets: (readonly [Mesh3D, Pose3D])[] = [], ink: Part3D[] = [], lines: Mesh3D[] = []
    const white: Material3D = { color: '#fff3dc', rough: 0.5, shadow: false, glow: 0.05 }, dark: Material3D = { color: '#1c0d02', rough: 0.6, shadow: false }
    const fret = box(0.262, 0.011, 0.105, 0.004), tilt = Math.atan2(RING.zOut - RING.zIn, RING.out - RING.in)
    for (let i = 0; i < 38; i++) {
        const a = pocketAngle(i), h = POCKET / 2, name = ORDER[i]!, list = name === '0' || name === '00' ? greens : RED.has(name) ? reds : blacks
        list.push(slice(a - h + 0.003, a + h - 0.003, [RING.in, RING.zIn], [RING.out, RING.zOut]), slice(a - h, a + h, [FLOOR.in, FLOOR.z - 0.004], [FLOOR.out, FLOOR.z], 3), slice(a - h, a + h, [FLOOR.out, FLOOR.z], [RING.in - 0.006, RING.zIn - 0.004], 3), slice(a - h, a + h, [FLOOR.in - 0.03, RING.zIn - 0.02], [FLOOR.in, FLOOR.z - 0.004], 3))
        frets.push([fret, pose3d({ at: at(0.913, a + h, FLOOR.z + 0.04), turn: [0, 0, a + h] })])
        lines.push(surface((u, v) => at(lerp(RING.in, RING.out, v), a + h + (u - 0.5) * 0.0052 * 1.1, lerp(RING.zIn, RING.zOut, v) + 0.0006), 1, 1))
        // The foot of a number looks to the middle.
        const k = 0.00135, flat = pose3d({ at: [0, -0.004, 0], scale: [k, k, k * 4] }), around = pose3d({ at: at(1.158, a, lerp(RING.zIn, RING.zOut, 0.5) + 0.003), turn: [tilt, 0, a - Math.PI / 2] })
        const mesh = merge(...figures(name).map((g) => [merge([g.mesh, flat]), around] as const))
        const [plain, shaded] = [part3d(mesh, white), part3d(mesh, dark)]
        plain.visible = (t) => lit(i, t) < 0.4
        shaded.visible = (t) => lit(i, t) >= 0.4
        ink.push(plain, shaded)
    }
    const coneAt = turned(cone)
    const coneWood: Material3D = { color: '#4f2818', rough: 0.52, texture: (u, v) => { const q = coneAt(v), k = u * 8, i = Math.floor(k), w = grain((i % 2 ? q.r * 1.2 : (k - i) * 0.8 * q.r) + hash(i + 70) * 5, (i % 2 ? (k - i) * 0.8 * q.r : q.r * 1.2) + hash(i + 71) * 3), joint = Math.abs(k - i - 0.5) > 0.49 ? 0.55 : 1, band = Math.abs(q.r - 0.62) < 0.006 ? 2 : 1; return [w[0] * joint * band, w[1] * joint * band, w[2] * joint * band] } }
    const gold: Material3D = { color: '#d8ad5c', metal: 1, rough: 0.28 }, steel: Material3D = { color: '#d9d2c4', metal: 1, rough: 0.22 }
    const enamel = (color: string, rough = 0.3): Material3D => ({ color, rough })
    const arms = merge(...[0, 1, 2, 3].flatMap((k) => { const a = k / 4 * TAU; return [tube([at(0.06, a, hubZ + 0.235), at(0.2, a, hubZ + 0.24), at(0.36, a, hubZ + 0.265)], (u) => 0.03 - 0.008 * u, { sides: 14 }), [sphere(0.046, { sides: 18, rings: 10 }), pose3d({ at: at(0.385, a, hubZ + 0.268) })] as const] }))
    return rig3d([
        part3d(merge(...reds), enamel('#a3121d')), part3d(merge(...blacks), enamel('#0e0d10')), part3d(merge(...greens), enamel('#0b6b3a')),
        part3d(merge(...lines), gold), part3d(merge(...frets), steel), ...ink,
        part3d(lathe(rounded([[RING.out + 0.008, RING.zOut - 0.05], [RING.out + 0.008, RING.zOut + 0.004], [RING.out - 0.004, RING.zOut + 0.003]], 0.005), { sides: 120 }), gold),
        part3d(lathe(rounded([[RING.in + 0.004, RING.zIn + 0.001], [RING.in - 0.004, RING.zIn + 0.007], [RING.in - 0.012, RING.zIn - 0.002]], 0.004), { sides: 120 }), gold),
        part3d(lathe(rounded([[FLOOR.in - 0.026, RING.zIn - 0.016], [FLOOR.in - 0.032, RING.zIn + 0.006], [0.752, RING.zIn + 0.004], [0.745, RING.zIn - 0.02]], 0.006), { sides: 120 }), gold),
        part3d(lathe(cone, { sides: 96 }), coneWood),
        part3d(arms, { color: '#e6c27a', metal: 1, rough: 0.2 }),
    ], (t) => pose3d({ turn: [0, 0, turn(t)] }))
}

/** Light on a part of the number ring and its pockets, as if a lamp stood over it. `level` says how much for each pocket, from 0 to 1. */
export function ringLight(turn: (time: number) => number, room: Room, level: (pocket: number, time: number) => number, color = '#ff9d1e'): Part3D {
    const soft = (v: number) => smoothstep(clamp(v / 0.12)) * smoothstep(clamp((1 - v) / 0.1))
    const parts = ORDER.map((_, i) => {
        const a = pocketAngle(i), h = POCKET / 2
        const show = part3d(surface((u, v) => at(lerp(RING.in - 0.02, RING.out + 0.004, v), a + (u - 0.5) * 2 * h, lerp(RING.zIn, RING.zOut, v) + 0.0011), 3, 2), { color, rough: 1, metal: 1, glow: 0.5, shadow: false, clear: (_u, v, t) => level(i, t) * 0.86 * soft(v) })
        const glow = part3d(surface((u, v) => at(lerp(FLOOR.in, FLOOR.out, v), a + (u - 0.5) * 2 * h, FLOOR.z + 0.004), 3, 2), { color, rough: 1, metal: 1, glow: 0.75, shadow: false, clear: (_u, _v, t) => level(i, t) * 0.62 })
        show.visible = glow.visible = (t) => level(i, t) > 0.01
        return [show, glow]
    })
    return rig3d(parts.flat(), (t) => pose3d({ turn: [0, 0, turn(t)] }))
}
/** A band of light that stands over the edge of some pockets. */
export function ringEdge(turn: (time: number) => number, room: Room, from: number, to: number, level: (time: number) => number, color: string = C.spark): Part3D {
    const a0 = pocketAngle(from - 0.5), a1 = pocketAngle(to + 0.5)
    const line = part3d(surface((u, v) => at(RING.out + 0.012 + (v - 0.5) * 0.03, lerp(a0, a1, u), RING.zOut + 0.012), 40, 4), { color, rough: 1, metal: 1, glow: 3, shadow: false, clear: (u, v, t) => level(t) * Math.exp(-(((v - 0.5) / 0.2) ** 2)) * smoothstep(clamp(u / 0.03)) * smoothstep(clamp((1 - u) / 0.03)) })
    line.visible = (t) => level(t) > 0.01
    return rig3d([line], (t) => pose3d({ turn: [0, 0, turn(t)] }))
}

// ── The ball ────────────────────────────────────────────────────────────────

const GRAVITY = 49, ROLL = 0.12, AIR = 0.0125, SLIDE = 0.18, LEAVE = 2.42 // in units of 20 centimeters, radians and seconds
const STEP = 1 / 960, BEFORE = 16
interface Track { a: Float64Array; r: Float64Array; z: Float64Array }
/** The ball from 16 seconds before it leaves the track: it slows by rolling and by air, and falls when its speed no longer holds it up. */
const SPIN = (() => {
    const back: number[] = []
    let w = LEAVE, a = 0
    for (let k = 0; k < BEFORE / STEP; k++) { back.push(a); w += (ROLL + AIR * w * w) * STEP; a -= w * STEP }
    const A = back.reverse(), R = A.map(() => TRACK), Z = A.map(() => ballHigh(TRACK))
    let r = TRACK, v = -0.02
    w = LEAVE; a = 0
    for (let k = 0; k < 8 / STEP && r > 1.262; k++) {
        const s = steep(r)
        v += Math.min((r * w * w - GRAVITY * s / (1 + s * s)) / (1 + s * s), 0.2) * STEP
        r = Math.min(TRACK, r + v * STEP)
        w += (-2 * v * w / r - SLIDE * w) * STEP
        a += w * STEP
        A.push(a); R.push(r); Z.push(ballHigh(r))
    }
    return { a: Float64Array.from(A), r: Float64Array.from(R), z: Float64Array.from(Z), speed: w } as Track & { speed: number }
})()
/** Seconds from the moment that the ball leaves the track to the rotor. */
export const FALL = SPIN.a.length * STEP - BEFORE
// The hops on the rotor: how long, how high, where each one lands, and how far from its pocket the ball is then.
const HOPS = [
    { time: 0.2, high: 0.1, r: 1.0, off: -5.2 }, { time: 0.3, high: 0.22, r: 1.1, off: -2.1 }, { time: 0.22, high: 0.12, r: 0.95, off: -0.65 }, { time: 0.13, high: 0.05, r: 0.9, off: 0.12 }, { time: 0.08, high: 0.012, r: 0.885, off: 0.0 },
]
/** Seconds from the rotor to rest in the pocket. */
export const SETTLE = HOPS.reduce((sum, h) => sum + h.time, 0)
const look = (list: Float64Array, u: number) => { const k = clamp((u + BEFORE) / STEP, 0, list.length - 1.001), i = k | 0; return lerp(list[i]!, list[i + 1]!, k - i) }
/** Where the ball is on the stator, `u` seconds after it leaves the track. The angle is 0 where it leaves. */
export const onTrack = (u: number) => ({ a: look(SPIN.a, u), r: look(SPIN.r, u), z: look(SPIN.z, u) })
const surfaceOf = (r: number) => (r > 1.04 ? lerp(RING.zIn, RING.zOut, clamp((r - RING.in) / (RING.out - RING.in))) + REST : FLOOR.z + REST + 0.002)

/** One spin: the wheel and the ball as functions of a time `u`, which is 0 when the ball leaves the track. */
export interface Spin { turn: (u: number) => number; ball: (u: number) => Vec3; angle: (u: number) => number; rest: number; leave: number }
/**
 * @param leave where the ball leaves the track @param pocket where it comes to rest @param speed of the rotor, in radians for each second. The ball goes the other way.
 */
export function spin(leave: number, pocket: number, speed: number): Spin {
    const rest = FALL + SETTLE // the ball goes against the clock, and the rotor goes with it
    const hit = leave + SPIN.a[SPIN.a.length - 1]!
    // The rotor is where it must be, so that the pocket is under the last hop.
    const off0 = -8.4
    const phase = hit - pocketAngle(pocket) - off0 * POCKET + speed * FALL
    const turn = (u: number) => phase - speed * u
    const angle = (u: number): number => {
        if (u <= FALL) return leave + look(SPIN.a, u)
        return turn(u) + pocketAngle(pocket) + onRotor(u - FALL).off * POCKET
    }
    const onRotor = (u: number): { off: number; r: number; z: number } => {
        let t = u, off = off0, r = 1.262
        for (const h of HOPS) {
            if (t < h.time) { const k = t / h.time, rr = lerp(r, h.r, k); return { off: lerp(off, h.off, k), r: rr, z: lerp(surfaceOf(r), surfaceOf(h.r), k) + 4 * h.high * k * (1 - k) } }
            t -= h.time; off = h.off; r = h.r
        }
        return { off, r, z: surfaceOf(r) }
    }
    const ball = (u: number): Vec3 => {
        if (u <= FALL) { const q = onTrack(u); return at(q.r, leave + q.a, q.z) }
        const q = onRotor(u - FALL)
        return at(q.r, angle(u), q.z)
    }
    return { turn, ball, angle, rest, leave }
}

/** The ball and the streak that a camera sees behind it. `fast` is how much of the streak shows. */
export function ballSolid(place: (time: number) => Vec3, speed: (time: number) => number): Part3D {
    const white = part3d(sphere(REST, { sides: 32, rings: 20 }), { color: '#fffaf0', rough: 0.28, glow: 0.06 }, (t) => pose3d({ at: place(t) }))
    // The streak is a part of a circle with the radius of the track.
    const LONG = 0.5
    const tail = part3d(tube(Array.from({ length: 21 }, (_, k) => { const a = -k / 20 * LONG; return [Math.cos(a) * TRACK, Math.sin(a) * TRACK, 0] as Vec3 }), (u) => 0.047 * (1 - 0.55 * u), { sides: 12, caps: false }), { color: '#fff3df', rough: 1, metal: 1, glow: 1.1, shadow: false, clear: (_u, v) => 0.34 * Math.pow(1 - v, 1.7) }, (t) => { const p = place(t), r = Math.hypot(p[0], p[1]) / TRACK, k = clamp(speed(t) / 7); return pose3d({ at: [0, 0, p[2]], turn: [0, 0, Math.atan2(p[1], p[0])], scale: [r, r * (0.25 + 0.75 * k), 1] }) })
    tail.visible = (t) => speed(t) > 0.9
    return rig3d([white, tail])
}

/** A ribbon of light on the stator along the way of the ball, from `u0` to `u1`. `head` and `tail` say how much of it shows, in the same seconds. */
export function pathLight(spinOf: Spin, u0: number, u1: number, room: Room, head: (time: number) => number, level: (time: number) => number, color: string = C.clear, wide = 0.05): Part3D {
    const n = Math.ceil((u1 - u0) * 70)
    const mesh = surface((s, k) => {
        const u = lerp(u0, u1, s), q = u <= FALL ? onTrack(u) : null, p = spinOf.ball(u), r = q ? q.r : Math.hypot(p[0], p[1]), a = spinOf.angle(u)
        return at(r + (k - 0.5) * wide, a, p[2] - REST + 0.012 + (k - 0.5) * wide * (r > 1.28 ? steep(r) : 0.24))
    }, n, 4)
    const line = part3d(mesh, { color, rough: 1, metal: 1, glow: 2.6, shadow: false, clear: (s, k, t) => { const u = lerp(u0, u1, s), h = head(t); return u > h ? 0 : level(t) * Math.exp(-(((k - 0.5) / 0.17) ** 2)) * (0.75 + 0.25 * smoothstep(clamp((u - h + 0.1) / 0.1))) * smoothstep(clamp(s / 0.04)) } })
    line.visible = (t) => level(t) > 0.01
    return line
}
/** Ticks of light on the rim, where the ball was at equal times. `lit` says how bright one is. */
export function timeMarks(spinOf: Spin, times: readonly number[], room: Room, lit: (index: number, time: number) => number, color: string = C.clear): Part3D {
    return rig3d(times.map((u, i) => {
        const a = spinOf.angle(u), w = 0.011
        const tick = part3d(surface((s, k) => at(lerp(1.885, 2.03, k), a + (s - 0.5) * w * 2.2, 0.524 - Math.pow(Math.max(0, lerp(1.885, 2.03, k) - 1.93), 2) * 3), 4, 4), { color, rough: 1, metal: 1, glow: 2.4, shadow: false, clear: (s, k, t) => lit(i, t) * Math.exp(-(((s - 0.5) / 0.22) ** 2)) * smoothstep(clamp(k / 0.08)) * smoothstep(clamp((1 - k) / 0.08)) })
        tick.visible = (t) => lit(i, t) > 0.01
        return tick
    }))
}
/** Balls that a strobe lamp would show, where the ball was at equal times. */
export function strobe(spinOf: Spin, times: readonly number[], room: Room, lit: (index: number, time: number) => number, color = '#bfeaff'): Part3D {
    const mesh = sphere(REST * 0.96, { sides: 24, rings: 14 })
    return rig3d(times.map((u, i) => {
        const p = spinOf.ball(u)
        const one = part3d(mesh, { color, rough: 1, metal: 1, glow: 0.75, shadow: false, clear: (s, v, t) => { if (room.time !== t) room.sync?.(t); const th = -Math.PI / 2 + v * Math.PI, a = s * TAU, n: Vec3 = [Math.cos(a) * Math.cos(th), Math.sin(a) * Math.cos(th), Math.sin(th)], d: Vec3 = [room.eye[0] - p[0], room.eye[1] - p[1], room.eye[2] - p[2]], f = (n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) / Math.hypot(...d); return f <= 0 ? 0 : lit(i, t) * (0.3 + 0.55 * f) * smoothstep(clamp(f / 0.3)) } }, pose3d({ at: p }))
        one.visible = (t) => lit(i, t) > 0.01
        return one
    }))
}
/** Light on the reference mark: the place on the stator where the ball is timed. */
export function markLight(a: number, room: Room, level: (time: number) => number, color: string = C.clear): Part3D {
    const beam = (from: number, to: number, z: (r: number) => number, wide: number, power: number) => {
        const line = part3d(surface((s, k) => at(lerp(from, to, k), a + (s - 0.5) * wide / lerp(from, to, k), z(lerp(from, to, k))), 4, 10), { color, rough: 1, metal: 1, glow: 3, shadow: false, clear: (s, _k, t) => level(t) * power * Math.exp(-(((s - 0.5) / 0.16) ** 2)) })
        line.visible = (t) => level(t) > 0.01
        return line
    }
    return rig3d([beam(1.73, 1.86, (r) => floorOf(Math.min(r, 1.83)) + 0.006, 0.07, 0.9), beam(1.885, 2.04, (r) => 0.524 - Math.pow(Math.max(0, r - 1.93), 2) * 3, 0.07, 0.95), beam(1.4, 1.71, (r) => floorOf(r) + 0.005, 0.05, 0.55)])
}
