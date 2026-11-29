// The pond: a low sun, a wood far away, and ice that mirrors them. Each pixel of the ground looks for its own light,
// because the light on ice is what makes it ice.
import { dynamic } from 'vizmatic/stage'
import { Node, TAU, clamp, hash, lerp, type Vec, type Vec3 } from '../kit'

// ── A picture from pixels ───────────────────────────────────────────────────
/** `scale` is how many stage pixels one pixel is. `x` and `y` are the place of its corner on the stage. */
export interface Pixels { data: Uint8ClampedArray; width: number; height: number; x: number; y: number; scale: number }
/** A node that is a picture of its own, made for each time. */
export function picture(make: (t: number) => Pixels | null, opacity: (t: number) => number = () => 1): Node {
    let now = NaN, last = NaN, made: Pixels | null = null
    const node = new Node()
    node.rawOps = (m, alpha, ops, blend) => {
        if (last !== now) { made = make(now); last = now }
        const p = made
        if (!p) return
        const [a, b, c, d, e, f] = m
        ops.push({
            kind: 'image', image: { src: '', width: p.width * p.scale, height: p.height * p.scale, pixels: { width: p.width, height: p.height, data: p.data } },
            matrix: [a, b, c, d, e + a * p.x + c * p.y, f + b * p.x + d * p.y], alpha: alpha * opacity(now), blend: blend ?? 'normal', node,
        })
    }
    return dynamic((t) => { now = t; return opacity(t) < 0.004 ? null : node })
}

export interface Cam { eye: Vec3; target: Vec3; lens: number; center?: Vec; roll?: number }
/** The axes of a camera, as the solids have them. */
export function axes(cam: Cam): { f: Vec3; r: Vec3; u: Vec3 } {
    const d: Vec3 = [cam.target[0] - cam.eye[0], cam.target[1] - cam.eye[1], cam.target[2] - cam.eye[2]], l = Math.hypot(...d), f: Vec3 = [d[0] / l, d[1] / l, d[2] / l]
    const k = Math.hypot(f[0], f[1])
    let r: Vec3 = k < 1e-6 ? [1, 0, 0] : [f[1] / k, -f[0] / k, 0]
    let u: Vec3 = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    if (cam.roll) { const c = Math.cos(cam.roll), s = Math.sin(cam.roll), a = r, b = u; r = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]; u = [b[0] * c - a[0] * s, b[1] * c - a[1] * s, b[2] * c - a[2] * s] }
    return { f, r, u }
}
/** Where points of the world are on the stage. Points behind the eye give null. */
export function project(cam: Cam): (p: Vec3) => { x: number; y: number; depth: number; scale: number } | null {
    const { f, r, u } = axes(cam), [cx, cy] = cam.center ?? [0, 0]
    return (p) => {
        const x = p[0] - cam.eye[0], y = p[1] - cam.eye[1], z = p[2] - cam.eye[2], d = x * f[0] + y * f[1] + z * f[2]
        if (d < 0.05) return null
        const k = cam.lens / d
        return { x: cx + (x * r[0] + y * r[1] + z * r[2]) * k, y: cy - (x * u[0] + y * u[1] + z * u[2]) * k, depth: d, scale: k }
    }
}

// ── What is made one time ───────────────────────────────────────────────────
const lazy = <T>(f: () => T): (() => T) => { let v: T | undefined; return () => (v ??= f()) }
/** Soft noise that repeats. */
export function tile(n: number, cells: number, octaves: number, seed: number, stretch = 1): Float32Array {
    const out = new Float32Array(n * n)
    let amp = 0.5, total = 0
    for (let o = 0; o < octaves; o++) {
        const c = cells << o, cy = Math.max(1, Math.round(c * stretch)), g = Float32Array.from({ length: c * cy }, (_, i) => hash(i * 1.37 + seed * 91 + o * 517))
        for (let y = 0; y < n; y++) {
            const v = y / n * cy, yi = Math.floor(v), fy = v - yi, sy = fy * fy * (3 - 2 * fy), r0 = (yi % cy) * c, r1 = ((yi + 1) % cy) * c
            for (let x = 0; x < n; x++) {
                const w = x / n * c, xi = Math.floor(w), fx = w - xi, sx = fx * fx * (3 - 2 * fx), a = xi % c, b = (xi + 1) % c
                out[y * n + x]! += amp * lerp(lerp(g[r0 + a]!, g[r0 + b]!, sx), lerp(g[r1 + a]!, g[r1 + b]!, sx), sy)
            }
        }
        total += amp
        amp *= 0.52
    }
    for (let i = 0; i < out.length; i++) out[i]! /= total
    return out
}
const N = 512, MASK = N - 1
const look = (a: Float32Array, u: number, v: number): number => {
    const x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, x0 = xi & MASK, x1 = (xi + 1) & MASK, y0 = (yi & MASK) * N, y1 = ((yi + 1) & MASK) * N
    const p = a[y0 + x0]!, q = a[y1 + x0]!
    return p + (a[y0 + x1]! - p) * fx + (q - p) * fy + (a[y1 + x1]! - a[y0 + x1]! - q + p) * fx * fy
}
const rough = lazy(() => tile(N, 5, 5, 3)), fine = lazy(() => tile(N, 24, 4, 11)), clouds = lazy(() => tile(N, 3, 6, 23))
/** How the ice leans at each place, from a soft noise. */
const slopes = lazy(() => {
    const h = tile(N, 10, 4, 41), gx = new Float32Array(N * N), gy = new Float32Array(N * N)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { gx[y * N + x] = (h[y * N + ((x + 1) & MASK)]! - h[y * N + ((x - 1) & MASK)]!) * 14; gy[y * N + x] = (h[((y + 1) & MASK) * N + x]! - h[((y - 1) & MASK) * N + x]!) * 14 }
    return { gx, gy }
})
/** A thick line in a map of one number. */
function dab(a: Float32Array, w: number, h: number, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, value: number, wrap = false): void {
    const pad = Math.max(r0, r1) + 1, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1
    const xa = Math.floor(Math.min(x0, x1) - pad), xb = Math.ceil(Math.max(x0, x1) + pad), ya = Math.floor(Math.min(y0, y1) - pad), yb = Math.ceil(Math.max(y0, y1) + pad)
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        if (!wrap && (x < 0 || y < 0 || x >= w || y >= h)) continue
        const t = clamp(((x - x0) * dx + (y - y0) * dy) / l2), d = Math.hypot(x - x0 - dx * t, y - y0 - dy * t) - (r0 + (r1 - r0) * t), k = clamp(0.5 - d) * value
        if (k <= 0) continue
        const o = wrap ? (((y % h) + h) % h) * w + ((x % w) + w) % w : y * w + x
        if (k > a[o]!) a[o] = k
    }
}
// The fine old marks of the pond. They only catch the sun.
const scratches = lazy(() => {
    const a = new Float32Array(N * N)
    for (let i = 0; i < 90; i++) {
        let x = hash(i) * N, y = hash(i + 90) * N, d = hash(i + 180) * TAU
        const turn = (hash(i + 270) - 0.5) * 0.05, long = 30 + hash(i + 360) * 120, v = 0.25 + hash(i + 450) * 0.6
        for (let k = 0; k < long; k += 3) { const nx = x + Math.cos(d) * 3, ny = y + Math.sin(d) * 3; dab(a, N, N, x, y, nx, ny, 0.3, 0.3, v * Math.sin(Math.PI * k / long), true); x = nx; y = ny; d += turn }
    }
    return a
})

/** A bare tree: lines that fork. Each line has two ends and two widths, in units of the tree: its height is 1. */
export function bareTree(seed: number, depth = 6, spread = 1): [number, number, number, number, number, number][] {
    const out: [number, number, number, number, number, number][] = []
    let n = seed * 100
    const rnd = () => hash(n++ * 1.618 + 0.7)
    const grow = (x: number, y: number, a: number, long: number, wide: number, level: number): void => {
        const parts = level === 0 ? 6 : 4
        let px = x, py = y, pa = a, w = wide
        for (let k = 0; k < parts; k++) {
            // A branch bends a little at each joint, and it looks for the light.
            pa += (rnd() - 0.5) * (level === 0 ? 0.14 : 0.36) - Math.sin(pa) * (level === 0 ? 0.04 : 0.1)
            const nx = px + Math.sin(pa) * long / parts, ny = py + Math.cos(pa) * long / parts, nw = w * (level === 0 ? 0.92 : 0.84)
            out.push([px, py, nx, ny, w, nw])
            px = nx; py = ny; w = nw
            if (level === 0 && k >= 2) grow(px, py, pa + ((k % 2 ? -1 : 1) * (0.62 + rnd() * 0.35)) * spread, long * (0.62 - k * 0.05) * (0.8 + 0.4 * rnd()), w * 0.5, 1)
            else if (level > 0 && level < depth && k > 0 && rnd() < 0.34) grow(px, py, pa + (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.45), long * (0.42 + 0.2 * rnd()), w * 0.55, level + 1)
        }
        if (level < depth) for (const q of [-1, 1]) grow(px, py, pa + q * (0.18 + rnd() * 0.36) * spread, long * (0.52 + rnd() * 0.16), w * 0.74, level + 1)
    }
    grow(0, 0, 0, 0.5, 0.021, 0)
    const top = Math.max(...out.map((l) => l[3]))
    return out.map(([a, b, c, d, e, f]) => [a / top, b / top, c / top, d / top, e, f])
}

// The woods around the pond, as two maps of what they hide: far ones and near ones.
const WOOD_W = 4096, WOOD_H = 300, WOOD_A = 1.5, WOOD_S = 0.2
const wood = lazy(() => [0, 1].map((layer) => {
    const a = new Float32Array(WOOD_W * WOOD_H), ky = WOOD_H / WOOD_S
    const ground = (x: number) => ky * bankAt(x, layer)
    const forms = Array.from({ length: 9 }, (_, i) => bareTree(i + layer * 20 + 3, layer === 0 ? 4 : 5))
    const count = layer === 0 ? 150 : 46
    for (let i = 0; i < count; i++) {
        const x = (layer === 0 ? (i + hash(i + 7) * 1.6) / count : (Math.floor(i / 3) + hash(Math.floor(i / 3) + 61) * 0.7 + hash(i + 7) * 0.24) / (count / 3)) * WOOD_W
        // The trees on the left are lower, so that the name in the sky has room.
        const left = clamp((x / WOOD_W - 0.36) / 0.16), high = ky * (layer === 0 ? lerp(0.034, 0.06, hash(i + 50)) : lerp(0.05, 0.145, Math.pow(hash(i + 350), 1.2))) * lerp(0.62, 1, left), base = ground(x) - 3
        for (const [ax, ay, bx, by, wa, wb] of forms[Math.floor(hash(i + 400 + layer) * 9)]!) dab(a, WOOD_W, WOOD_H, x + ax * high, base + ay * high, x + bx * high, base + by * high, Math.max(0.1, wa * high * 0.95), Math.max(0.08, wb * high * 0.95), clamp(0.4 + wa * high * 1.4))
    }
    return a
}))
/** The edge of the snow on the two banks, as a slope over the horizon. */
const bankAt = (x: number, layer: number) => (layer === 0 ? 0.015 : 0.0062) + (layer === 0 ? 0.011 : 0.0056) * (0.5 + 0.5 * Math.sin(x * 0.004 + layer * 2) * Math.cos(x * 0.0021 + 1)) + (layer === 0 ? 0.001 : 0.0007) * Math.sin(x * 0.031 + layer * 9) * Math.sin(x * 0.013)
const banks = lazy(() => [0, 1].map((layer) => Float32Array.from({ length: WOOD_W + 2 }, (_, x) => bankAt(x, layer))))
const hidden = (a: Float32Array, az: number, s: number): number => {
    if (s < 0) s = 0
    const x = (az + WOOD_A) / (2 * WOOD_A) * WOOD_W, y = s / WOOD_S * WOOD_H
    if (y >= WOOD_H - 1 || x < 0 || x >= WOOD_W - 1) return 0
    const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, o = yi * WOOD_W + xi, p = a[o]!, q = a[o + WOOD_W]!
    return p + (a[o + 1]! - p) * fx + (q - p) * fy + (a[o + WOOD_W + 1]! - a[o + 1]! - q + p) * fx * fy
}

// ── Light ───────────────────────────────────────────────────────────────────
export const SUN_AZ = 0.2, SUN_SLOPE = 0.105
export const SUN: Vec3 = (() => { const l = Math.hypot(1, SUN_SLOPE); return [Math.sin(SUN_AZ) / l, Math.cos(SUN_AZ) / l, SUN_SLOPE / l] as Vec3 })()
const EXPOSE = 380
const SHOWF = Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 4096 * 4, y = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14); return Math.pow(Math.min(1, y), 1 / 2.2) * 255 })
const stop = (stops: readonly (readonly [number, number, number, number])[], u: number): Vec3 => {
    let k = 0
    while (k + 2 < stops.length && stops[k + 1]![0] < u) k++
    const a = stops[k]!, b = stops[k + 1]!, t = clamp((u - a[0]) / (b[0] - a[0])), s = t * t * (3 - 2 * t)
    return [lerp(a[1], b[1], s), lerp(a[2], b[2], s), lerp(a[3], b[3], s)]
}
const LUT = 512
const WARM = lazy(() => Float32Array.from({ length: LUT * 3 }, (_, i) => stop([[0, 1.0, 0.44, 0.15], [0.1, 0.86, 0.37, 0.18], [0.25, 0.5, 0.26, 0.25], [0.5, 0.17, 0.16, 0.27], [1, 0.06, 0.08, 0.18]], Math.floor(i / 3) / LUT)[(i % 3) as 0]!))
const COOL = lazy(() => Float32Array.from({ length: LUT * 3 }, (_, i) => stop([[0, 0.44, 0.27, 0.24], [0.1, 0.33, 0.23, 0.27], [0.25, 0.19, 0.17, 0.28], [0.5, 0.09, 0.105, 0.22], [1, 0.04, 0.06, 0.15]], Math.floor(i / 3) / LUT)[(i % 3) as 0]!))
// By the root of the way from the sun, so that the steps are fine near it.
const FINE = 4096
const GLOW = lazy(() => Float32Array.from({ length: FINE + 2 }, (_, i) => { const a = Math.acos(clamp(1 - (i / FINE) ** 2 * 0.6, -1, 1)), disc = clamp((0.0178 - a) / 0.0016); return 1.25 * Math.exp(-a / 0.03) + 0.5 * Math.exp(-a / 0.1) + 0.22 * Math.exp(-a / 0.34) + 9 * disc * disc * (3 - 2 * disc) }))

/** `hurt` takes the color out of the day, after the blow. `swept` is where the snow is off the ice. */
export interface Pond { cam: (t: number) => Cam; hurt?: (t: number) => number; dust?: number; swept?: (x: number, y: number) => number; scale?: number; visible: (t: number) => number; /** A place on the ice that is lit by the spark. */ lamp?: (t: number) => { at: Vec; strength: number; color: Vec3 } | null }
/** The sky, the woods and the ice, as the eye of a camera sees them. */
export function pond({ cam, hurt = () => 0, dust = 1, swept, scale = 1, visible, lamp }: Pond): Node {
    const W = Math.round(1920 / scale), H = Math.round(1080 / scale)
    const warm = WARM(), cool = COOL(), glow = GLOW()
    return picture((t) => {
        const c = cam(t), { f, r, u } = axes(c), [cx, cy] = c.center ?? [0, 0], data = new Uint8ClampedArray(W * H * 4), inv = 1 / c.lens, bad = hurt(t), light = lamp?.(t) ?? null
        const [farWood, nearWood] = wood() as [Float32Array, Float32Array], [farBank, nearBank] = banks() as [Float32Array, Float32Array], cloud = clouds(), big = rough(), small = fine(), { gx, gy } = slopes(), old = scratches()
        const out: [number, number, number] = [0, 0, 0]
        /** The light that comes from a direction over the horizon. `blurred` takes the sharp sun away. */
        const sky = (dx: number, dy: number, dz: number, blurred: number): void => {
            const h = Math.sqrt(dx * dx + dy * dy), s = dz / h, az = Math.atan2(dx, dy), l = Math.sqrt(h * h + dz * dz)
            const q = (dx * SUN[0] + dy * SUN[1] + dz * SUN[2]) / l, w = Math.pow(0.5 + 0.5 * q, 5), k = Math.min(LUT - 1, (s * LUT) | 0) * 3
            let R = cool[k]! + (warm[k]! - cool[k]!) * w, G = cool[k + 1]! + (warm[k + 1]! - cool[k + 1]!) * w, B = cool[k + 2]! + (warm[k + 2]! - cool[k + 2]!) * w
            // Long clouds, with the sun under them.
            if (s > 0.03) {
                const n = look(cloud, az * 0.34 + 0.2, 0.5 + 0.3 / (s + 0.22)) * 0.75 + look(cloud, az * 1.1 + 3.3, 0.9 / (s + 0.16)) * 0.25, d = clamp((n - 0.46) * 5) * clamp((s - 0.03) * 9)
                const rim = clamp(1 - Math.abs(n - 0.52) * 9) * w
                R += (R * 0.62 + 0.05 * w - R) * d + rim * 0.34 * d; G += (G * 0.6 + 0.018 * w - G) * d + rim * 0.15 * d; B += (B * 0.74 + 0.012 - B) * d + rim * 0.06 * d
            }
            const gi = Math.min(FINE, Math.sqrt(Math.max(0, (1 - q) / 0.6)) * FINE), g0 = gi | 0
            let shine = glow[g0]! + (glow[g0 + 1]! - glow[g0]!) * (gi - g0)
            if (blurred > 0) shine = Math.min(shine, 3.2)
            R += shine; G += shine * 0.57; B += shine * 0.22
            // The woods keep the sun out, and the air in front of them glows.
            if (s < WOOD_S) {
                const air = 0.12 + 0.75 * w, ai = Math.min(WOOD_W, Math.max(0, (az + WOOD_A) / (2 * WOOD_A) * WOOD_W)), a0 = ai | 0
                const far = hidden(farWood, az, s) * 0.8, b0 = farBank[a0]! + (farBank[a0 + 1]! - farBank[a0]!) * (ai - a0), b1 = nearBank[a0]! + (nearBank[a0 + 1]! - nearBank[a0]!) * (ai - a0)
                R += (0.07 + air * 0.42 - R) * far; G += (0.065 + air * 0.2 - G) * far; B += (0.1 + air * 0.09 - B) * far
                const s0 = clamp((b0 - s) * 1500)
                if (s0 > 0) { const d = clamp((b0 - s) / 0.012); R += (lerp(0.3, 0.2, d) + w * lerp(0.55, 0.25, d) - R) * s0; G += (lerp(0.25, 0.19, d) + w * lerp(0.27, 0.11, d) - G) * s0; B += (lerp(0.34, 0.3, d) + w * lerp(0.1, 0.03, d) - B) * s0 }
                const near = hidden(nearWood, az, s) * 0.96
                R += (0.02 + air * 0.07 - R) * near; G += (0.018 + air * 0.026 - G) * near; B += (0.03 + air * 0.012 - B) * near
                const s1 = clamp((b1 - s) * 1500)
                if (s1 > 0) { const d = clamp((b1 - s) / 0.006); R += (lerp(0.34, 0.15, d) + w * lerp(0.6, 0.16, d) - R) * s1; G += (lerp(0.3, 0.16, d) + w * lerp(0.3, 0.07, d) - G) * s1; B += (lerp(0.42, 0.28, d) + w * lerp(0.12, 0.02, d) - B) * s1 }
                // Mist on the far bank.
                const m = Math.exp(-s / 0.02) * 0.3
                R += (0.3 + w * 0.75 - R) * m; G += (0.2 + w * 0.36 - G) * m; B += (0.2 + w * 0.15 - B) * m
            }
            out[0] = R; out[1] = G; out[2] = B
        }
        for (let y = 0; y < H; y++) {
            const sy = -((y + 0.5) * scale - 540 - cy) * inv, bx = f[0] + u[0] * sy, by = f[1] + u[1] * sy, bz = f[2] + u[2] * sy
            for (let x = 0; x < W; x++) {
                const sx = ((x + 0.5) * scale - 960 - cx) * inv, dx = bx + r[0] * sx, dy = by + r[1] * sx, dz = bz + r[2] * sx
                let R: number, G: number, B: number
                if (dz > -0.0004) { sky(dx, dy, Math.max(0, dz), 0); R = out[0]; G = out[1]; B = out[2] }
                else {
                    const k = -c.eye[2] / dz, wx = c.eye[0] + dx * k, wy = c.eye[1] + dy * k, l = Math.sqrt(dx * dx + dy * dy + dz * dz), dist = k * l, cos = -dz / l
                    const calm = 1 / (1 + dist * 0.12)
                    const g1 = look(gx, wx / 9, wy / 9), g2 = look(gy, wx / 9, wy / 9), n1 = look(small, wx / 1.7, wy / 1.7) - 0.5, a = 0.009 * (0.3 + 0.7 * calm)
                    const nx = g1 * a + n1 * 0.012 * calm, ny = g2 * a + n1 * 0.016 * calm, dn = dz - nx * dx - ny * dy
                    let rx = dx + 2 * dn * nx, ry = dy + 2 * dn * ny, rz = dz - 2 * dn
                    if (rz < 0.001) rz = 0.001
                    sky(rx, ry, rz, 1)
                    // What the ice mirrors, and what is in it and on it.
                    const fres = 0.06 + 0.82 * Math.pow(1 - cos, 4.5), patch = look(big, wx / 19, wy / 11) * 0.6 + look(small, wx / 4.6, wy / 2.4) * 0.28 + look(small, wx * 0.9, wy * 0.6) * 0.12
                    const q = (dx * SUN[0] + dy * SUN[1]) / Math.sqrt(dx * dx + dy * dy), toward = Math.pow(Math.max(0, q), 24) * (1 - cos) * (1 - cos)
                    // Dry snow lies in drifts, with an edge to the wind and the low sun on it.
                    const clean = swept ? swept(wx, wy) : 0, drift = clamp((patch - 0.485 - clean * 0.11) * 9), thin = clamp((patch - 0.4) * 5) * 0.3, frost = Math.max(drift * (2 - drift) * 0.9, thin) * dust, grain = look(small, wx * 1.9, wy * 1.9)
                    let IR = 0.013 + 0.016 * n1 + 0.008 * cos, IG = 0.033 + 0.026 * n1 + 0.03 * cos, IB = 0.06 + 0.03 * n1 + 0.062 * cos
                    const mirror = fres * (1 - frost * 0.82)
                    IR += (out[0] * 0.9 - IR) * mirror; IG += (out[1] * 0.88 - IG) * mirror; IB += (out[2] * 0.95 - IB) * mirror
                    const fr = frost * (0.7 + 0.5 * grain), far = clamp((dist - 10) / 60), w0 = Math.pow(0.5 + 0.5 * q, 5), edge = drift * (1 - drift) * 4
                    IR += (0.2 + 0.3 * toward + 0.2 * w0 + 0.05 * far + edge * 0.1 * w0 - IR) * fr * 0.85; IG += (0.2 + 0.17 * toward + 0.07 * w0 + 0.03 * far + edge * 0.04 * w0 - IG) * fr * 0.85; IB += (0.32 + 0.06 * toward - 0.02 * w0 - IB) * fr * 0.85
                    const mark = look(old, wx / 7, wy / 7) * Math.exp(-dist / 9) * clamp(dist * 0.5 - 1)
                    IR += mark * (0.02 + 0.34 * toward); IG += mark * (0.025 + 0.22 * toward); IB += mark * (0.035 + 0.1 * toward)
                    if (light) { const lx = wx - light.at[0], ly = wy - light.at[1], e = light.strength / (1 + (lx * lx + ly * ly) * 2.2), m = e * (0.35 + 1.1 * fr + mark * 2); IR += light.color[0] * m; IG += light.color[1] * m; IB += light.color[2] * m }
                    // The air.
                    const fog = 1 - Math.exp(-dist / 260), w = w0
                    R = IR + (0.3 + w * 0.75 - IR) * fog; G = IG + (0.2 + w * 0.36 - IG) * fog; B = IB + (0.2 + w * 0.15 - IB) * fog
                }
                if (bad > 0) { const g = R * 0.3 + G * 0.5 + B * 0.2; R += (g * 0.56 - R) * bad; G += (g * 0.7 - G) * bad; B += (g * 1.2 - B) * bad }
                const o = (y * W + x) * 4, d = (((x * 7 + y * 11) & 15) * 4 + ((x * 5 + y * 3) & 3)) / 64
                data[o] = SHOWF[Math.min(4096, Math.max(0, R * EXPOSE)) | 0]! + d - 0.5; data[o + 1] = SHOWF[Math.min(4096, Math.max(0, G * EXPOSE)) | 0]! + d - 0.5; data[o + 2] = SHOWF[Math.min(4096, Math.max(0, B * EXPOSE)) | 0]! + d - 0.5; data[o + 3] = 255
            }
        }
        return { data, width: W, height: H, x: -960, y: -540, scale }
    }, visible)
}
