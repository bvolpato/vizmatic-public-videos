// The world of the machines: skies with clouds, the sand flat below the Kill Devil Hills, dunes with a relief, grass,
// and the shadow of a machine on the ground. The skies and the flat are pictures of their own, made pixel by pixel.
import { type Mesh3D, type Vec3 } from 'vizmatic/stage'
import { Node, clamp, hash, lerp, polyPath, smoothstep, type Vec } from '../kit'

// ── Noise from a table ──────────────────────────────────────────────────────

const SIZE = 256, MASK = 255
const TABLE = Float32Array.from({ length: SIZE * SIZE }, (_, i) => hash(i * 0.731 + 3))
/** Smooth noise from 0 to 1. */
export function fast(x: number, y: number): number {
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b)
    const i0 = i & MASK, i1 = (i + 1) & MASK, j0 = (j & MASK) << 8, j1 = ((j + 1) & MASK) << 8
    const p = TABLE[j0 + i0]!, q = TABLE[j0 + i1]!, r = TABLE[j1 + i0]!, s = TABLE[j1 + i1]!
    return (p + (q - p) * u) * (1 - v) + (r + (s - r) * u) * v
}
export function fbm(x: number, y: number, octaves: number): number {
    let sum = 0, a = 0.5
    for (let k = 0; k < octaves; k++) { sum += fast(x, y) * a; const t = x * 1.62 - y * 1.18 + 17.3; y = x * 1.18 + y * 1.62 + 9.1; x = t; a *= 0.5 }
    return sum
}

// ── Pictures ────────────────────────────────────────────────────────────────

/** A picture of pixels on the stage, with its top left corner at (x, y). A mirrored one has its right side on the left. */
export function pixels(w: number, h: number, data: Uint8ClampedArray, x: number, y: number, width: number, height: number, alpha = 1, mirror = false): Node {
    const node = new Node(polyPath([[x, y], [x + width, y], [x + width, y + height], [x, y + height]], true))
    node.rawOps = ((matrix: readonly number[], a: number, ops: unknown[], blend?: string) => {
        const [m0, m1, m2, m3, m4, m5] = matrix as [number, number, number, number, number, number]
        ops.push({ kind: 'image', image: { src: '', width, height, pixels: { width: w, height: h, data } }, matrix: mirror ? [-m0, -m1, m2, m3, m4 + m0 * (x + width) + m2 * y, m5 + m1 * (x + width) + m3 * y] : [m0, m1, m2, m3, m4 + m0 * x + m2 * y, m5 + m1 * x + m3 * y], alpha: a, blend: blend ?? 'normal', node })
    }) as unknown as Node['rawOps']
    return node.opacity(alpha)
}
export type Rgb = readonly [number, number, number]
export const rgb = (hex: string): Rgb => [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) as unknown as Rgb
export const blend = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

/** The camera of a picture: the same one as the camera of the solids. */
export interface Cam { eye: Vec3; target: Vec3; lens: number; roll?: number; center?: Vec }
export interface Frame { eye: Vec3; right: Vec3; up: Vec3; forward: Vec3; lens: number; cx: number; cy: number }
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (v: Vec3): Vec3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
export function frameOf(cam: Cam): Frame {
    const forward = unit([cam.target[0] - cam.eye[0], cam.target[1] - cam.eye[1], cam.target[2] - cam.eye[2]])
    let right = unit(cross(forward, [0, 0, 1])), up = cross(right, forward)
    if (cam.roll) {
        const c = Math.cos(cam.roll), s = Math.sin(cam.roll), r = right, u = up
        right = [r[0] * c + u[0] * s, r[1] * c + u[1] * s, r[2] * c + u[2] * s]
        up = [u[0] * c - r[0] * s, u[1] * c - r[1] * s, u[2] * c - r[2] * s]
    }
    return { eye: cam.eye, right, up, forward, lens: cam.lens, cx: cam.center?.[0] ?? 0, cy: cam.center?.[1] ?? 0 }
}
/** Where a point of the world is on the stage. */
export function project(f: Frame, p: Vec3): { x: number; y: number; depth: number; scale: number } | null {
    const x = p[0] - f.eye[0], y = p[1] - f.eye[1], z = p[2] - f.eye[2], d = x * f.forward[0] + y * f.forward[1] + z * f.forward[2]
    if (d < 0.06) return null
    const k = f.lens / d
    return { x: f.cx + (x * f.right[0] + y * f.right[1] + z * f.right[2]) * k, y: f.cy - (x * f.up[0] + y * f.up[1] + z * f.up[2]) * k, depth: d, scale: k }
}
/** Where a direction of the world is on the stage. */
export const toward = (f: Frame, d: Vec3) => project({ ...f, eye: [0, 0, 0] }, d)
/** The height of the horizon on the stage at x. */
export function horizon(f: Frame, x: number): number {
    // A pixel (x, y) looks along forward + right * x/lens - up * y/lens. The horizon has no height.
    const a = (x - f.cx) / f.lens, fz = f.forward[2] + f.right[2] * a
    return f.cy + fz / f.up[2] * f.lens
}

// ── Clouds ──────────────────────────────────────────────────────────────────

/** A part of the sky: from one direction to another, in turns from +x to +y, and from the horizon to a height. */
export interface Dome { r: Uint8Array; g: Uint8Array; b: Uint8Array; a: Uint8Array; w: number; h: number; from: number; to: number; top: number }
export interface CloudLook { seed: number; cover: number; soft?: number; size: number; stretch?: number; sun: Vec3; lit: Rgb; shade: Rgb; rim: Rgb; thick?: number; from?: number; to?: number; top?: number; w?: number; h?: number }
/** A sky of clouds around the viewer, made once. The light comes from the sun. */
export function clouds(look: CloudLook): Dome {
    const CW = look.w ?? 1800, CH = look.h ?? 620, TOP = look.top ?? 0.8, FROM = look.from ?? 0.1, TO = look.to ?? 0.4
    const n = CW * CH, dome: Dome = { r: new Uint8Array(n), g: new Uint8Array(n), b: new Uint8Array(n), a: new Uint8Array(n), w: CW, h: CH, from: FROM, to: TO, top: TOP }
    const sun = unit(look.sun), soft = look.soft ?? 0.2, stretch = look.stretch ?? 1, thick = look.thick ?? 1
    const sl = Math.hypot(sun[0], sun[1]) || 1, sx = sun[0] / sl, sy = sun[1] / sl
    const density = (x: number, y: number) => { const a = x * look.size + look.seed * 7.7, b = y * look.size * stretch + look.seed * 3.1, w = fbm(a * 0.5 + 40, b * 0.5, 3); return fbm(a + w * 1.6, b + w * 1.2, 6) + (fast(a * 0.23 + 9, b * 0.23) - 0.5) * 0.3 }
    for (let j = 0; j < CH; j++) {
        const el = (j + 0.5) / CH * TOP, dz = Math.sin(el), dr = Math.cos(el)
        for (let i = 0; i < CW; i++) {
            const az = lerp(FROM, TO, (i + 0.5) / CW) * Math.PI * 2, dx = Math.cos(az) * dr, dy = Math.sin(az) * dr, k = 1 / (dz + 0.075), x = dx * k, y = dy * k
            const d = density(x, y), cover = smoothstep(clamp((d - look.cover) / soft))
            const o = j * CW + i
            if (cover < 0.004) continue
            const step = 0.16 + 0.1 * Math.min(1, k * 0.1), d1 = density(x + sx * step, y + sy * step), d2 = density(x + sx * step * 2.6, y + sy * step * 2.6)
            const light = clamp(0.62 + (d - d1) * 2.6 + (d - d2) * 1.3), deep = clamp((d - look.cover - soft * 0.6) * 2.4) * 0.55 * thick
            const near = Math.max(0, dx * sun[0] + dy * sun[1] + dz * sun[2]), rim = Math.pow(near, 14) * (1 - cover * 0.75) + Math.pow(near, 5) * 0.25 * (1 - cover * 0.5)
            const q = clamp(light * (1 - deep))
            for (const [c, out] of [[0, dome.r], [1, dome.g], [2, dome.b]] as const) out[o] = Math.min(255, lerp(look.shade[c], look.lit[c], q) + look.rim[c] * rim)
            // The air takes the clouds that are far.
            dome.a[o] = 255 * cover * smoothstep(clamp((el - 0.012) / 0.16))
        }
    }
    return dome
}
/** The part of a sky that a camera sees. `turn` moves the clouds with the wind, and `calm` is an ellipse with few clouds. */
export function skyPicture(f: Frame, dome: Dome, turn: number, alpha: number, bottom: number, w = 800, calm: readonly [number, number, number, number] | null = null): Node {
    const top = -560, left = -980, width = 1960, height = Math.max(8, Math.min(1120, bottom - top)), h = Math.max(2, Math.round(height / width * w)), data = new Uint8ClampedArray(w * h * 4)
    const { right, up, forward } = f, { w: CW, h: CH, top: TOP, from: FROM, to: TO } = dome, wide = CW / (TO - FROM), whole = TO - FROM > 0.999
    for (let y = 0; y < h; y++) {
        const v = -(top + (y + 0.5) / h * height - f.cy) / f.lens
        for (let x = 0; x < w; x++) {
            const u = (left + (x + 0.5) / w * width - f.cx) / f.lens
            const dx = forward[0] + right[0] * u + up[0] * v, dy = forward[1] + right[1] * u + up[1] * v, dz = forward[2] + right[2] * u + up[2] * v, l = Math.sqrt(dx * dx + dy * dy)
            const el = Math.atan2(dz, l)
            if (el <= 0.004 || el >= TOP) continue
            let az = (Math.atan2(dy, dx) / (Math.PI * 2) + turn - FROM) % 1
            if (az < 0) az += 1
            if (!whole && az > TO - FROM) continue
            const px = whole ? az * wide - 0.5 : Math.max(0, Math.min(CW - 1.001, az * wide - 0.5)), py = Math.max(0, Math.min(CH - 1.001, el / TOP * CH - 0.5)), i = Math.floor(px), j = Math.floor(py), a = px - i, b = py - j
            const i0 = (i + CW) % CW, i1 = whole ? (i + 1) % CW : Math.min(CW - 1, i + 1), o0 = j * CW, o1 = Math.min(CH - 1, j + 1) * CW
            const w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b
            let A = dome.a[o0 + i0]! * w0 + dome.a[o0 + i1]! * w1 + dome.a[o1 + i0]! * w2 + dome.a[o1 + i1]! * w3
            // Behind a title the sky is clear.
            if (calm) { const qx = (left + (x + 0.5) / w * width - calm[0]) / calm[2], qy = (top + (y + 0.5) / h * height - calm[1]) / calm[3], q = qx * qx + qy * qy; if (q < 1) { const k = smoothstep(q); A *= 0.1 + 0.9 * k * k } }
            if (A < 1) continue
            const o = (y * w + x) * 4
            data[o] = dome.r[o0 + i0]! * w0 + dome.r[o0 + i1]! * w1 + dome.r[o1 + i0]! * w2 + dome.r[o1 + i1]! * w3
            data[o + 1] = dome.g[o0 + i0]! * w0 + dome.g[o0 + i1]! * w1 + dome.g[o1 + i0]! * w2 + dome.g[o1 + i1]! * w3
            data[o + 2] = dome.b[o0 + i0]! * w0 + dome.b[o0 + i1]! * w1 + dome.b[o1 + i0]! * w2 + dome.b[o1 + i1]! * w3
            data[o + 3] = A
        }
    }
    return pixels(w, h, data, left, top, width, height, alpha)
}

/** A few clouds of their own, for a machine that flies through them: [width, height, pixels]. */
export function puffs(count: number, lit: Rgb, shade: Rgb, rough = 0.4): { w: number; h: number; data: Uint8ClampedArray }[] {
    return Array.from({ length: count }, (_, k) => {
        const w = 220, h = 120, data = new Uint8ClampedArray(w * h * 4)
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const u = (x + 0.5) / w * 2 - 1, v = (y + 0.5) / h * 2 - 1, r = u * u + (v > 0 ? v * v * 1.5 : v * v), n = fbm(u * 1.9 + k * 9.3, v * 1.2 + k * 4.1, 5), up = fbm(u * 1.9 + k * 9.3, v * 1.2 - 0.16 + k * 4.1, 5)
            const a = smoothstep(clamp((n * 1.5 - 0.12 - r * 0.75) * 1.5)) * smoothstep(clamp((1 - r) * 1.6)) * 0.85, q = clamp(0.6 - v * rough + (n - up) * 2.7 * rough), o = (y * w + x) * 4
            for (let c = 0; c < 3; c++) data[o + c] = lerp(shade[c]!, lit[c]!, q)
            data[o + 3] = 255 * a
        }
        return { w, h, data }
    })
}

// ── The shadow of a machine ─────────────────────────────────────────────────

/** A plate of a machine, in its own meters: level at z, from x0 to x1 and from y0 to y1. */
export interface Plate { z: number; x0: number; x1: number; y0: number; y1: number; dark: number }
export const PLATES: Record<'flyer' | 'g1900' | 'g1901', Plate[]> = {
    flyer: [{ z: 0.05, x0: -6.05, x1: 6.05, y0: -1.92, y1: 0, dark: 0.9 }, { z: 1.92, x0: -6.05, x1: 6.05, y0: -1.92, y1: 0, dark: 0.85 }, { z: 0.36, x0: -1.65, x1: 1.65, y0: 1.8, y1: 2.45, dark: 0.75 }, { z: 0.98, x0: -1.65, x1: 1.65, y0: 1.8, y1: 2.45, dark: 0.7 }, { z: 0.35, x0: -0.75, x1: 0.8, y0: -1.6, y1: 0.4, dark: 0.5 }, { z: -0.38, x0: -0.78, x1: -0.66, y0: -1.9, y1: 2.1, dark: 0.4 }, { z: -0.38, x0: 0.66, x1: 0.78, y0: -1.9, y1: 2.1, dark: 0.4 }],
    g1900: [{ z: 0, x0: -2.6, x1: 2.6, y0: -1.35, y1: 0, dark: 0.8 }, { z: 1.45, x0: -2.6, x1: 2.6, y0: -1.35, y1: 0, dark: 0.8 }, { z: 0.1, x0: -0.4, x1: 0.4, y0: 0.75, y1: 2.1, dark: 0.7 }],
    g1901: [{ z: 0.05, x0: -3.3, x1: 3.3, y0: -2.0, y1: 0, dark: 0.85 }, { z: 1.5, x0: -3.3, x1: 3.3, y0: -2.0, y1: 0, dark: 0.85 }, { z: 0.44, x0: -0.75, x1: 0.75, y0: 0.65, y1: 1.7, dark: 0.75 }],
}
/** How dark the ground is at a place, from 0 to 1. The machine is at `at`, with the rows of its turn in `m`. */
export function shadowOf(plates: readonly Plate[], m: readonly number[], sun: Vec3): { dark: (x: number, y: number, z: number) => number; x0: number; x1: number; y0: number; y1: number } {
    const s = unit(sun), [m0, m1, m2, tx, m3, m4, m5, ty, m6, m7, m8, tz] = m as unknown as [number, number, number, number, number, number, number, number, number, number, number, number]
    // The way to the sun in the frame of the machine.
    const dx = m0 * s[0] + m3 * s[1] + m6 * s[2], dy = m1 * s[0] + m4 * s[1] + m7 * s[2], dz = m2 * s[0] + m5 * s[1] + m8 * s[2]
    // The box on the ground that the shadow can be in.
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of plates) for (const lx of [p.x0, p.x1]) for (const ly of [p.y0, p.y1]) for (const low of [-4, 4]) {
        const wx = m0 * lx + m1 * ly + m2 * p.z + tx, wy = m3 * lx + m4 * ly + m5 * p.z + ty, wz = m6 * lx + m7 * ly + m8 * p.z + tz - low, k = Math.max(0, wz) / Math.max(0.05, s[2])
        x0 = Math.min(x0, wx - s[0] * k - 1.5); x1 = Math.max(x1, wx - s[0] * k + 1.5); y0 = Math.min(y0, wy - s[1] * k - 1.5); y1 = Math.max(y1, wy - s[1] * k + 1.5)
    }
    const edge = (v: number, a: number, b: number, soft: number) => clamp((v - a) / soft + 0.5) * clamp((b - v) / soft + 0.5)
    return {
        x0, x1, y0, y1,
        dark: (x, y, z) => {
            const ax = x - tx, ay = y - ty, az = z - tz, ox = m0 * ax + m3 * ay + m6 * az, oy = m1 * ax + m4 * ay + m7 * az, oz = m2 * ax + m5 * ay + m8 * az
            let open = 1
            for (const p of plates) {
                const t = (p.z - oz) / dz
                if (t < 0) continue
                const soft = 0.05 + t * 0.03, c = edge(ox + dx * t, p.x0, p.x1, soft) * edge(oy + dy * t, p.y0, p.y1, soft)
                if (c > 0) open *= 1 - c * p.dark
            }
            return 1 - open
        },
    }
}

// ── The flat of sand ────────────────────────────────────────────────────────

export interface FlatLook {
    /** Where the sun is, and how warm its side of the sky is. */
    sun: Vec3
    sand: Rgb; wet: Rgb; shade: Rgb; haze: Rgb; gleam: Rgb; sea: Rgb; hill: Rgb; hillLit: Rgb
    /** How far the light of the day is gone. */
    night: number
    time: number
    /** How far the camera went in the time of one picture: what is near is soft along that way. */
    moved: number
    shadow?: { dark: (x: number, y: number, z: number) => number; x0: number; x1: number; y0: number; y1: number } | null
    alpha?: number
}
/** Hills at the edge of the flat: the height that they reach above the horizon, for each direction. */
const hillAt = (az: number) => { const q = az / (Math.PI * 2) * 40; return 0.006 + 0.02 * Math.pow(fast(q * 0.55 + 3, 5), 2) + 0.006 * fast(q * 2.1, 9) + 0.085 * Math.exp(-(((az - 0.62) / 0.34) ** 2)) * (0.85 + 0.15 * fast(q * 1.7, 2)) + 0.05 * Math.exp(-(((az - 3.4) / 0.3) ** 2)) }
/** The sand flat under the hills, with the sea behind it, as a picture. The flat is the plane where z is 0. */
export function flat(f: Frame, look: FlatLook, w = 1280): Node | null {
    const top = Math.floor(Math.min(horizon(f, -980), horizon(f, 980)) - 0.16 * f.lens), bottom = 560
    const y0 = Math.max(-560, top)
    if (y0 >= bottom) return null
    const left = -980, width = 1960, height = bottom - y0, h = Math.max(2, Math.round(height / width * w)), data = new Uint8ClampedArray(w * h * 4)
    const { eye, right, up, forward } = f, sun = unit(look.sun), sl = Math.hypot(sun[0], sun[1]), sx = sun[0] / sl, sy = sun[1] / sl, per = width / w / f.lens
    const tall = Math.max(0.2, eye[2]), t = look.time, sh = look.shadow
    for (let y = 0; y < h; y++) {
        const v = -(y0 + (y + 0.5) / h * height - f.cy) / f.lens
        for (let x = 0; x < w; x++) {
            const u = (left + (x + 0.5) / w * width - f.cx) / f.lens, o = (y * w + x) * 4
            const dx = forward[0] + right[0] * u + up[0] * v, dy = forward[1] + right[1] * u + up[1] * v, dz = forward[2] + right[2] * u + up[2] * v
            const long = Math.sqrt(dx * dx + dy * dy), face = (dx * sx + dy * sy) / long
            if (dz > -0.0004 * long) {
                // Above the horizon: hills, far away.
                const az = Math.atan2(dy, dx), rise = hillAt(az) * (1 - 0.4 * clamp(eye[2] / 60)), e = dz / long
                const a = clamp((rise - e) / (per * 1.4) + 0.5)
                if (a <= 0) continue
                const lit = clamp(0.35 + (hillAt(az + 0.02) - hillAt(az - 0.02)) * 14 + 0.5 * (e / rise)), far = 0.55 + 0.25 * face
                for (let c = 0; c < 3; c++) data[o + c] = lerp(lerp(look.hill[c]!, look.hillLit[c]!, lit), look.haze[c]!, far * 0.75)
                data[o + 3] = 255 * a
                continue
            }
            const k = -eye[2] / dz, X = eye[0] + dx * k, Y = eye[1] + dy * k, far = k * long, foot = k * per, deep = foot * Math.max(1, far / tall), smear = look.moved + deep
            // Relief: what leans to the sun is light. Each size of relief is there while a pixel can hold it.
            const g1 = 1 / (1 + (deep / 0.5) ** 2), g2 = 1 / (1 + (smear / 0.055) ** 2), g3 = 1 / (1 + (deep / 4) ** 2), g4 = 1 / (1 + (deep / 22) ** 2)
            let slope = 0
            if (g4 > 0.02) slope += (fast(X * 0.045 + sx * 0.4, Y * 0.045 + sy * 0.4) - fast(X * 0.045 - sx * 0.4, Y * 0.045 - sy * 0.4)) * 0.55 * g4
            if (g3 > 0.02) slope += (fast(X * 0.21 + sx * 0.3 + 7, Y * 0.21 + sy * 0.3) - fast(X * 0.21 - sx * 0.3 + 7, Y * 0.21 - sy * 0.3)) * 0.5 * g3
            if (g1 > 0.02) slope += ((fast(X * 0.9 + sx * 0.3, Y * 0.9 + sy * 0.3 + 31) - fast(X * 0.9 - sx * 0.3, Y * 0.9 - sy * 0.3 + 31)) * 0.3 + (fast(X * 2.7 + sx * 0.3, Y * 2.7 + sy * 0.3 + 3) - fast(X * 2.7 - sx * 0.3, Y * 2.7 - sy * 0.3 + 3)) * 0.26 / (1 + (smear / 0.14) ** 2)) * g1
            // The wind draws ripples across its way: a hand apart, in fields that come and go.
            if (g2 > 0.015) {
                const field = smoothstep(clamp((fast(X * 0.16 + 5, Y * 0.16 + 2) - 0.3) * 2.6)), warp = fast(X * 0.55, Y * 0.55 + 60) * 7 + fast(X * 2.1 + 8, Y * 2.1) * 1.7
                const q = Y * 39 + X * 7 + warp * 2.4, wave = Math.sin(q) + 0.35 * Math.sin(q * 2 + 0.9)
                slope += wave * 0.3 * g2 * (0.12 + 0.88 * field)
            }
            const grainy = 1 / (1 + (smear / 0.022) ** 2), pits = 1 / (1 + (smear / 0.05) ** 2)
            let tone = 1 + slope * (0.75 + 0.55 * Math.max(0, face)) + (grainy > 0.05 ? (fast(X * 70, Y * 70) - 0.5) * 0.26 * grainy : 0)
            if (pits > 0.04) { const c = fast(X * 8.3 + 20, Y * 8.3), fine = fast(X * 23, Y * 23 + 5) * 0.4, bit = smoothstep(clamp((c * 0.6 + fine - 0.74) * 8)), lip = smoothstep(clamp((fast(X * 8.3 + 20 - sx * 0.4, Y * 8.3 - sy * 0.4) * 0.6 + fine - 0.74) * 8)); tone += (lip * 0.2 - bit * 0.34) * pits }
            // Damp places are darker, and they shine toward the sun.
            const damp = smoothstep(clamp((fbm(X * 0.055 + 11, Y * 0.034 + 4, 3) - 0.4) * 4.2)), clump = smoothstep(clamp((fast(X * 0.16 + 90, Y * 0.1) * 0.6 + fast(X * 0.7, Y * 0.5 + 12) * 0.4 - 0.66) * 7)) * 0.1 / (1 + (deep / 9) ** 2)
            const glance = Math.pow(clamp(far / (far + tall * 5)), 2), shine = Math.pow(Math.max(0, face), 36) * glance * (0.28 + 0.9 * damp * (0.5 + 0.5 * fast(X * 0.8 + slope * 3, Y * 0.16))) + Math.pow(Math.max(0, face), 220) * glance * 0.55
            let R = lerp(look.sand[0], look.wet[0], damp * 0.75) * tone * (1 - clump * 1.1), G = lerp(look.sand[1], look.wet[1], damp * 0.75) * tone * (1 - clump * 0.7), B = lerp(look.sand[2], look.wet[2], damp * 0.75) * tone * (1 - clump * 0.95)
            const gl = shine * (0.75 + 0.5 * tone * tone)
            R += look.gleam[0] * gl; G += look.gleam[1] * gl; B += look.gleam[2] * gl
            // The sea begins behind the beach.
            const shore = Y + 30 * (fast(X * 0.006, 3) - 0.5) - 620
            if (shore > 0) {
                const wave = fast(X * 0.02, Y * 0.06 - t * 0.5) * 0.6 + fast(X * 0.09, Y * 0.3 - t * 1.1) * 0.4, foam = shore < 70 ? smoothstep(clamp((fast(X * 0.01 + 3, shore * 0.09 - t * 0.22) - 0.52) * 6)) * (1 - shore / 70) : 0, m = clamp(shore / 5)
                const glit = Math.pow(Math.max(0, face), 60) * (0.35 + 1.3 * Math.max(0, wave - 0.45))
                R = lerp(R, look.sea[0] * (0.75 + 0.5 * wave) + foam * 150 + look.gleam[0] * glit, m); G = lerp(G, look.sea[1] * (0.75 + 0.5 * wave) + foam * 150 + look.gleam[1] * glit, m); B = lerp(B, look.sea[2] * (0.75 + 0.5 * wave) + foam * 150 + look.gleam[2] * glit, m)
            }
            if (sh && X > sh.x0 && X < sh.x1 && Y > sh.y0 && Y < sh.y1) {
                const d = sh.dark(X, Y, 0)
                if (d > 0) { const q = d * 0.86; R = lerp(R, look.shade[0] * (0.7 + 0.3 * tone), q); G = lerp(G, look.shade[1] * (0.7 + 0.3 * tone), q); B = lerp(B, look.shade[2] * (0.7 + 0.3 * tone), q) }
            }
            const air = 1 - Math.exp(-far / 420), hz = air * air * (0.72 + 0.28 * Math.max(0, face)), noiseTone = (((x * 7 + y * 11) & 15) - 7.5) / 12
            data[o] = lerp(R, look.haze[0], hz) + noiseTone; data[o + 1] = lerp(G, look.haze[1], hz) + noiseTone; data[o + 2] = lerp(B, look.haze[2], hz) + noiseTone
            data[o + 3] = 255
        }
    }
    return pixels(w, h, data, left, y0, width, height, look.alpha ?? 1)
}

/** A value that goes through keys of [time, value], without a jump in its speed. */
export function path<T extends number | Vec3>(keys: readonly (readonly [number, T])[]): (t: number) => T {
    const n = keys.length, size = Array.isArray(keys[0]![1]) ? 3 : 1
    const value = (k: number, c: number) => { const v = keys[k]![1]; return typeof v === 'number' ? v : (v as Vec3)[c]! }
    const one = (t: number, c: number): number => {
        if (t <= keys[0]![0]) return value(0, c)
        if (t >= keys[n - 1]![0]) return value(n - 1, c)
        let k = 0
        while (t > keys[k + 1]![0]) k++
        const h = keys[k + 1]![0] - keys[k]![0], u = (t - keys[k]![0]) / h
        const slope = (i: number) => (i === 0 || i === n - 1 ? 0 : (() => { const a = (value(i, c) - value(i - 1, c)) / (keys[i]![0] - keys[i - 1]![0]), b = (value(i + 1, c) - value(i, c)) / (keys[i + 1]![0] - keys[i]![0]), wa = keys[i + 1]![0] - keys[i]![0], wb = keys[i]![0] - keys[i - 1]![0]; return (a * wa + b * wb) / (wa + wb) })())
        const m0 = slope(k) * h, m1 = slope(k + 1) * h, u2 = u * u, u3 = u2 * u
        return value(k, c) * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + value(k + 1, c) * (3 * u2 - 2 * u3) + m1 * (u3 - u2)
    }
    return (t) => (size === 1 ? one(t, 0) : [one(t, 0), one(t, 1), one(t, 2)]) as T
}


// ── The dunes ───────────────────────────────────────────────────────────────

/** The height of the sand at Kill Devil Hills, as this film has it: the edge of a high dune, and below it the beach. */
export function dune(x: number, y: number): number {
    const down = smoothstep(clamp((100 - y) / 60)), w = fast(x * 0.018 + 3, y * 0.018) * 2 - 1
    // Waves of sand with a long side to the wind, which comes from -x, and a short side behind.
    const q = x * 0.058 + y * 0.047 + w * 1.5, f = q - Math.floor(q), long = f < 0.74 ? smoothstep(f / 0.74) : 1 - smoothstep((f - 0.74) / 0.26)
    const tall = 0.7 + 2.5 * fast(x * 0.021 + 60, y * 0.026 + 9), high = 6.6 * (1 - smoothstep(clamp((y - 5 - 9 * w) / 48)))
    const hill = 21 * Math.exp(-(((x - 104) / 50) ** 2) - (((y - 92) / 46) ** 2)) + 5 * Math.exp(-(((x - 40) / 30) ** 2) - (((y - 60) / 24) ** 2))
    return high + (long * tall * 0.85 + fast(x * 0.11, y * 0.11 + 5) * 0.7 + fast(x * 0.36 + 9, y * 0.36) * 0.16) * down * (0.45 + 0.55 * clamp((60 - y) / 60)) + hill * smoothstep(clamp((150 - y) / 40)) - 1.4 * smoothstep(clamp((y - 112) / 60))
}
/** A mesh of the dunes that is fine near a place and coarse far from it. Its u and v are x and y in meters. */
export function duneMesh(x0: number, y0: number, heading: number, height0: number, half = 0.86, rows = 130, columns = 150, height: (x: number, y: number) => number = dune): Mesh3D {
    const p: number[] = [], n: number[] = [], uv: number[] = [], tri: number[] = []
    for (let j = 0; j <= rows; j++) {
        const r = 0.9 * Math.pow(240 / 0.9, j / rows), e = Math.max(0.05, r * 0.012)
        for (let i = 0; i <= columns; i++) {
            const a = heading + half * (i / columns * 2 - 1), x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r, z = height(x, y)
            const gx = (height(x + e, y) - height(x - e, y)) / (2 * e), gy = (height(x, y + e) - height(x, y - e)) / (2 * e), l = Math.hypot(gx, gy, 1)
            // A crest that the eye meets at a flat angle must not turn its back, so no normal looks away from the eye.
            let nx = -gx / l, ny = -gy / l, nz = 1 / l
            const ex = x0 - x, ey = y0 - y, ez = height0 - z, el = Math.hypot(ex, ey, ez) || 1, d = (nx * ex + ny * ey + nz * ez) / el
            if (d < 0.1) { const k = 0.1 - d; nx += ex / el * k; ny += ey / el * k; nz += ez / el * k; const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m }
            p.push(x, y, z); n.push(nx, ny, nz); uv.push(x, y)
            if (i < columns && j < rows) { const o = j * (columns + 1) + i; tri.push(o, o + 1, o + columns + 2, o, o + columns + 2, o + columns + 1) }
        }
    }
    return { p: Float32Array.from(p), n: Float32Array.from(n), uv: Float32Array.from(uv), i: Uint32Array.from(tri), closed: false }
}
/** What the sand of a picture knows about its moment. A pose sets it, and `sync` sets it again when pixels of another moment are made. */
export interface SandState { eye: Vec3; lens: number; sun: Vec3; shadow: ReturnType<typeof shadowOf> | null; shade: Rgb; time: number; sync?: (time: number) => void }
/** The surface of the dunes: ripples across the wind, dark grains, and the shadow of a machine. */
export function sandTexture(state: SandState): (u: number, v: number, time: number) => Rgb {
    return (X, Y, time) => {
        if (state.time !== time) state.sync?.(time)
        const dx = X - state.eye[0], dy = Y - state.eye[1], far = Math.sqrt(dx * dx + dy * dy), foot = far / state.lens, deep = foot * Math.max(1, far / Math.max(1.4, state.eye[2]) * 0.6)
        const sx = state.sun[0], sy = state.sun[1], g1 = 1 / (1 + (deep / 0.5) ** 2), g2 = 1 / (1 + (deep / 0.06) ** 2), g3 = 1 / (1 + (deep / 2.4) ** 2)
        let slope = 0
        if (g3 > 0.02) slope += (fast(X * 0.31 + sx * 0.3 + 7, Y * 0.31 + sy * 0.3) - fast(X * 0.31 - sx * 0.3 + 7, Y * 0.31 - sy * 0.3)) * 0.32 * g3
        if (g1 > 0.02) slope += (fast(X * 1.3 + sx * 0.3, Y * 1.3 + sy * 0.3 + 31) - fast(X * 1.3 - sx * 0.3, Y * 1.3 - sy * 0.3 + 31)) * 0.26 * g1
        if (g2 > 0.015) {
            const field = smoothstep(clamp((fast(X * 0.13 + 5, Y * 0.13 + 2) - 0.26) * 2.6)), warp = fast(X * 0.5, Y * 0.5 + 60) * 7 + fast(X * 1.9 + 8, Y * 1.9) * 1.7
            const q = X * 36 + Y * 9 + warp * 2.4
            slope += (Math.sin(q) + 0.35 * Math.sin(q * 2 + 0.9)) * 0.22 * g2 * (0.1 + 0.9 * field)
        }
        const grain = 1 / (1 + (deep / 0.02) ** 2), tone = 1 + slope * 1.2 + (grain > 0.05 ? (fast(X * 70, Y * 70) - 0.5) * 0.24 * grain : 0) + (fast(X * 0.05 + 70, Y * 0.05) - 0.5) * 0.16
        let r = tone, g = tone, b = tone
        // Sand that the wind carries: light veils that run over the crests.
        const veil = smoothstep(clamp((fast(X * 0.22 - state.time * 2.4, Y * 0.9 + fast(X * 0.1, Y * 0.1) * 3) - 0.6) * 4)) * 0.1 * g3
        r += veil; g += veil; b += veil
        // The sand near the water is wet.
        const wet = smoothstep(clamp((Y - 108) / 30))
        r *= 1 - 0.42 * wet; g *= 1 - 0.38 * wet; b *= 1 - 0.28 * wet
        const sh = state.shadow
        if (sh && X > sh.x0 && X < sh.x1 && Y > sh.y0 && Y < sh.y1) { const d = sh.dark(X, Y, dune(X, Y)); if (d > 0) { r *= lerp(1, state.shade[0], d); g *= lerp(1, state.shade[1], d); b *= lerp(1, state.shade[2], d) } }
        return [r, g, b]
    }
}
/** Blades of grass that bend in the wind, as lines on the stage. */
export function grass(f: Frame, places: readonly (readonly [number, number, number])[], t: number, gust: number): { near: Vec[][]; far: Vec[][] } {
    const near: Vec[][] = [], far: Vec[][] = []
    places.forEach(([x, y, size], k) => {
        const z = dune(x, y), root = project(f, [x, y, z])
        if (!root || Math.abs(root.x) > 1300 || root.y > 900) return
        const count = root.depth < 14 ? 34 : 14
        for (let i = 0; i < count; i++) {
            const n = k * 37 + i, a = hash(n) * 6.283, lean = 0.25 + 0.5 * hash(n + 0.3), long = size * (0.55 + 0.6 * hash(n + 0.6)), ox = Math.cos(a) * 0.1 * size, oy = Math.sin(a) * 0.1 * size
            const wind = gust * (0.55 + 0.3 * Math.sin(t * 5.3 + x * 0.9 + i * 0.4) + 0.2 * Math.sin(t * 11.7 + n)), line: Vec[] = []
            for (let j = 0; j <= 5; j++) { const u = j / 5, p = project(f, [x + ox + (Math.cos(a) * lean * 0.5 + wind * 0.8) * u * u * long, y + oy + Math.sin(a) * lean * 0.4 * u * u * long, z - 0.02 + long * (u - 0.32 * (lean + Math.abs(wind) * 0.8) * u * u)]); if (p) line.push([p.x, p.y]) }
            if (line.length > 2) (root.depth < 14 ? near : far).push(line)
        }
    })
    return { near, far }
}
