// The Earth, the ground of the moon, the lunar module Eagle, and the two pieces of the Flyer that it carried.
// Sizes: the fabric is 8.9 by 10.2 cm and the wood is 1.3 by 3 cm (National Air and Space Museum). The land of the
// Earth comes from Natural Earth. At the landing (July 20, 1969, 20:17 UTC) the moon stood over 56 W and the sun over
// 123 W, so the Americas face the moon, and the night begins in the Atlantic. The film puts the Earth low in the sky: at
// the place of the landing it is high.
import { mesh3d, pose3d, rig3d, part3d, type Mesh3D, type Part3D, type Solid3D, type Material3D, type Vec3 } from 'vizmatic/stage'
import { film3d, TAU, clamp, hash, lerp, smoothstep, type Vec } from '../kit'
import { LAND, LAND_HEIGHT, LAND_WIDTH } from '../data/earth'
import { curve } from './wright'
import { duneMesh, fast, fbm } from './shore'

const { ball, box, lathe, loft, merge, sheet, tube } = mesh3d

const lazy = <T>(make: () => T) => { let made: T | undefined; return () => (made ??= make()) }

// ── The Earth ───────────────────────────────────────────────────────────────

const ground = lazy(() => {
    const bytes = Uint8Array.from(atob(LAND), (ch) => ch.charCodeAt(0)), raw = new Float32Array(LAND_WIDTH * LAND_HEIGHT)
    for (let k = 0; k < raw.length; k++) raw[k] = (bytes[k >> 3]! >> (7 - (k & 7))) & 1
    // A soft edge, so that a coast between two dots of the map is a line.
    const out = new Float32Array(raw.length)
    for (let j = 0; j < LAND_HEIGHT; j++) for (let i = 0; i < LAND_WIDTH; i++) { let sum = 0, w = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = a === 0 && b === 0 ? 4 : a === 0 || b === 0 ? 2 : 1; sum += raw[Math.max(0, Math.min(LAND_HEIGHT - 1, j + b)) * LAND_WIDTH + (i + a + LAND_WIDTH) % LAND_WIDTH]! * q; w += q } out[j * LAND_WIDTH + i] = sum / w }
    return out
})
/** How much a place is land. The place is in degrees. */
function land(lon: number, lat: number): number {
    const map = ground(), x = (((lon + 180) / 360 * LAND_WIDTH - 0.5) % LAND_WIDTH + LAND_WIDTH) % LAND_WIDTH, y = clamp((90 - lat) / 180) * LAND_HEIGHT - 0.5, i = Math.floor(x), j = Math.max(0, Math.min(LAND_HEIGHT - 2, Math.floor(y))), a = x - i, b = clamp(y - j), i1 = (i + 1) % LAND_WIDTH
    return (map[j * LAND_WIDTH + i % LAND_WIDTH]! * (1 - a) + map[j * LAND_WIDTH + i1]! * a) * (1 - b) + (map[(j + 1) * LAND_WIDTH + i % LAND_WIDTH]! * (1 - a) + map[(j + 1) * LAND_WIDTH + i1]! * a) * b
}
const near = (lon: number, lat: number, at: Vec, rx: number, ry: number) => Math.exp(-(((lon - at[0]) / rx) ** 2) - (((lat - at[1]) / ry) ** 2))
/** The colors of the whole Earth, made once: 1024 by 512, three numbers for each dot. */
const painted = lazy(() => {
    const W = 1024, H = 512, out = new Float32Array(W * H * 3)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const lon = (i + 0.5) / W * 360 - 180, lat = 90 - (j + 0.5) / H * 180, c = Math.cos(lat * Math.PI / 180), x = lon * 0.055, y = lat * 0.055
        const rough = (fbm(x * 9 + 3, y * 9, 4) - 0.47) * 0.5, k = smoothstep(clamp((land(lon + (fast(x * 14, y * 14) - 0.5) * 1.5, lat + (fast(x * 14 + 9, y * 14 + 4) - 0.5) * 1.5) + rough * 0.4 - 0.36) * 4))
        // Forest, dry land, and snow: by the distance from the equator, and by a few great deserts.
        const a = Math.abs(lat), dry = clamp(near(lon, lat, [8, 23], 26, 9) + near(lon, lat, [46, 24], 12, 9) + near(lon, lat, [-110, 33], 9, 8) + near(lon, lat, [-70, -24], 5, 13) + near(lon, lat, [-69, -42], 5, 9) + near(lon, lat, [134, -25], 14, 8) + near(lon, lat, [20, -24], 8, 7) + near(lon, lat, [-101, 38], 8, 8) * 0.5 + (fbm(x * 4, y * 4 + 8, 3) - 0.5) * 0.4), cold = smoothstep(clamp((a + (fbm(x * 5, y * 5, 3) - 0.5) * 14 - 56) / 14)), ice = Math.max(smoothstep(clamp((a - 70) / 6)), near(lon, lat, [-42, 73], 16, 9) > 0.35 ? 1 : 0)
        let r = lerp(lerp(0.032, 0.25, dry), 0.1, cold), g = lerp(lerp(0.058, 0.16, dry), 0.095, cold), b = lerp(lerp(0.022, 0.085, dry), 0.075, cold)
        r = lerp(r, 0.82, ice); g = lerp(g, 0.86, ice); b = lerp(b, 0.9, ice)
        const shallow = smoothstep(clamp(land(lon, lat) * 2.2)) * (1 - k)
        const tone = 0.8 + 0.4 * fbm(x * 12, y * 12 + 20, 3)
        let R = lerp(lerp(0.006, 0.018, shallow), r * tone, k), G = lerp(lerp(0.022, 0.06, shallow), g * tone, k), B = lerp(lerp(0.075, 0.11, shallow), b * tone, k)
        // Clouds: a belt at the equator, and the spirals of the middle latitudes.
        const belt = Math.exp(-(((lat - 6) / 7) ** 2)) * 0.3 + Math.exp(-(((a - 48) / 15) ** 2)) * 0.36 - Math.exp(-(((a - 24) / 8) ** 2)) * 0.12
        const q = x * 1.5 * Math.max(0.4, c), w1 = fbm(q * 1.1 + 30, y * 1.5, 4), w2 = fbm(q * 1.1 + 70, y * 1.5 + 9, 4), cl = fbm(q * 2.6 + w1 * 3.4, y * 4.2 + w2 * 2.8 + q * 0.6 * Math.max(-1, Math.min(1, lat / 14)), 6)
        const cover = smoothstep(clamp((cl + belt * 0.4 - 0.52) * 2.7)) * 0.9
        R = lerp(R, 0.84, cover); G = lerp(G, 0.87, cover); B = lerp(B, 0.9, cover)
        const o = (j * W + i) * 3
        out[o] = R; out[o + 1] = G; out[o + 2] = B
    }
    return { W, H, out }
})
/** The Earth at a place of the stage. It is a ball of radius 1 in a scene of its own. */
export function earth(options: { center: (t: number) => Vec; radius: number; visible: (t: number) => boolean; turn: (t: number) => number; detail: number; sun: Vec3 }): Solid3D {
    const far = 14, scene = film3d({ eye: [0, -far, 0], target: [0, 0, 0], lens: options.radius * Math.sqrt(far * far - 1), center: options.center, width: 1920, height: 1080, detail: options.detail, corners: 0, sun: { from: options.sun, color: '#fffaf0', strength: 2.5 }, sky: { top: '#0c1a3a', horizon: '#0c1a3a', ground: '#0c1a3a', strength: 0.06 }, exposure: 0.95 })
    const planet: Material3D = {
        color: '#ffffff', rough: 0.72, shadow: false,
        texture: (u, v) => {
            // u goes around from +x. The point that looks at the viewer, -y, is three quarters around.
            const { W, H, out } = painted(), x = (u % 1) * W - 0.5, y = (1 - v) * H - 0.5, i = Math.floor(x), j = Math.max(0, Math.min(H - 2, Math.floor(y))), a = x - i, b = clamp(y - j), p = (j * W + (i + W) % W) * 3, q = (j * W + (i + 1) % W) * 3, r = p + W * 3, t = q + W * 3
            return [(out[p]! * (1 - a) + out[q]! * a) * (1 - b) + (out[r]! * (1 - a) + out[t]! * a) * b, (out[p + 1]! * (1 - a) + out[q + 1]! * a) * (1 - b) + (out[r + 1]! * (1 - a) + out[t + 1]! * a) * b, (out[p + 2]! * (1 - a) + out[q + 2]! * a) * (1 - b) + (out[r + 2]! * (1 - a) + out[t + 2]! * a) * b]
        },
    }
    const globe = part3d(ball(1, { sides: 120, rings: 64 }), planet, (t) => pose3d({ turn: [0, 0, options.turn(t)] }))
    globe.visible = options.visible
    const tilted = rig3d([globe], pose3d({ turn: [0.12, 0.28, 0] }))
    scene.add(tilted)
    return scene
}

// ── The ground of the moon ──────────────────────────────────────────────────

const CRATERS = Array.from({ length: 260 }, (_, i) => { const far = Math.pow(hash(i + 0.4), 1.4), y = 1 + far * 150, x = (hash(i) - 0.5) * (30 + y * 1.8); return { x, y, r: (0.35 + Math.pow(hash(i + 0.8), 4) * 6) * (0.6 + far) } }).filter((c) => !(Math.abs(c.x - 5.5) < c.r * 1.5 + 3.5 && Math.abs(c.y - 26) < c.r * 1.5 + 4))
export function moonHeight(x: number, y: number): number {
    let z = (fbm(x * 0.05, y * 0.05, 3) - 0.45) * 2.2 + (fast(x * 0.4, y * 0.4 + 7) - 0.5) * 0.22 + (fast(x * 1.4, y * 1.4) - 0.5) * 0.05
    for (const c of CRATERS) {
        const dx = x - c.x, dy = y - c.y
        if (Math.abs(dx) > c.r * 1.9 || Math.abs(dy) > c.r * 1.9) continue
        const d = Math.hypot(dx, dy) / c.r
        if (d > 1.9) continue
        z += c.r * (d < 1 ? -0.2 + 0.27 * d * d : 0.07 * Math.pow((1.9 - d) / 0.9, 2))
    }
    // Far away the ground rises to hills.
    return z + 7 * smoothstep(clamp((y - 110) / 90)) * (0.3 + fbm(x * 0.012 + 4, y * 0.01, 3))
}
export interface MoonState { eye: (t: number) => Vec3; lens: number }
export const regolith = (state: MoonState, at: { time: number; eye: Vec3 } = { time: NaN, eye: [0, 0, 1] }): Material3D => ({
    color: '#8d8880', rough: 1, shadow: false,
    texture: (X, Y, t) => {
        if (at.time !== t) { at.eye = state.eye(t); at.time = t }
        const { eye } = at, far = Math.hypot(X - eye[0], Y - eye[1]), deep = far / state.lens * Math.max(1, far / Math.max(1, eye[2]) * 0.5), g1 = 1 / (1 + (deep / 0.3) ** 2), g2 = 1 / (1 + (deep / 0.04) ** 2)
        let k = 0.86 + 0.28 * fbm(X * 0.14, Y * 0.14, 3)
        if (g1 > 0.02) k += (fast(X * 2.1 + 0.5, Y * 2.1) - fast(X * 2.1 - 0.5, Y * 2.1)) * 0.3 * g1
        if (g2 > 0.02) { const c = fast(X * 11, Y * 11); k += ((fast(X * 11 + 0.5, Y * 11) - fast(X * 11 - 0.5, Y * 11)) * 0.7 + (fast(X * 37, Y * 37) - 0.5) * 0.35 - (c > 0.8 ? 0.2 : 0)) * g2 }
        return k
    },
})
export const moonMesh = (x: number, y: number, z: number): Mesh3D => duneMesh(x, y, Math.PI / 2, z, 0.82, 150, 190, moonHeight)

// ── Eagle ───────────────────────────────────────────────────────────────────

/** A surface with the small folds of thin foil. */
const crumple = (f: (u: number, v: number) => Vec3, nu: number, nv: number, deep: number, seed: number): Mesh3D => sheet((u, v) => { const p = f(u, v), k = deep * Math.sin(Math.PI * clamp(v)) ** 0.2; return [p[0] + (hash(Math.round(u * nu) * 7.3 + Math.round(v * nv) * 3.1 + seed) - 0.5) * k, p[1] + (hash(Math.round(u * nu) * 5.7 + Math.round(v * nv) * 9.1 + seed) - 0.5) * k, p[2] + (hash(Math.round(u * nu) * 2.9 + Math.round(v * nv) * 4.3 + seed) - 0.5) * k] }, nu, nv)
/** The lunar module, in meters, with its pads at z = 0. It looks to -y. */
export function eagle(): Part3D {
    const GOLD: Material3D = { color: '#c98f35', rough: 0.38, metal: 0.75 }, AMBER: Material3D = { color: '#9c6a25', rough: 0.4, metal: 0.7 }, SILVER: Material3D = { color: '#b9b7b2', rough: 0.5, metal: 0.5 }, DARK: Material3D = { color: '#3b3a3a', rough: 0.6, metal: 0.4 }, PALE: Material3D = { color: '#76736d', rough: 0.6, metal: 0.3, texture: (u, v) => 0.85 + 0.25 * hash(Math.floor(u * 6) * 3 + Math.floor(v * 5) * 7) }, GLASS: Material3D = { color: '#10131a', rough: 0.15 }
    const oct = (r: number, cut: number): Vec[] => [[r, -cut], [r, cut], [cut, r], [-cut, r], [-r, cut], [-r, -cut], [-cut, -r], [cut, -r]]
    const side = (u: number): Vec => { const o = oct(2.1, 0.86), q = (u % 1) * 8, i = Math.floor(q), t = q - i, a = o[i % 8]!, b = o[(i + 1) % 8]!; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)] }
    const body: Part3D[] = [
        part3d(crumple((u, v) => { const [x, y] = side(u); return [x, y, lerp(1.25, 2.85, v)] }, 64, 10, 0.07, 1), GOLD),
        part3d(loft([[...oct(2.1, 0.86)].map(([x, y]) => [x, y, 2.85] as Vec3), [...oct(2.0, 0.8)].map(([x, y]) => [x, y, 2.92] as Vec3)]), DARK),
        part3d(loft([[...oct(1.95, 0.8)].map(([x, y]) => [x, y, 1.22] as Vec3), [...oct(2.1, 0.86)].map(([x, y]) => [x, y, 1.28] as Vec3)]), AMBER),
        part3d(lathe([[0.2, 1.25], [0.34, 1.1], [0.56, 0.75], [0.72, 0.42]], { sides: 30 }), DARK),
    ]
    for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 * 0 + k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), at = (r: number, w: number, z: number): Vec3 => [c * r - s * w, s * r + c * w, z]
        body.push(part3d(merge(tube([at(2.05, 0, 2.75), at(3.1, 0, 1.6), at(4.15, 0, 0.35)], (u) => lerp(0.1, 0.075, u), { sides: 12 })), GOLD), part3d(merge(tube([at(2.0, 0.75, 1.3), at(2.9, 0.4, 1.35), at(3.35, 0, 1.3)], 0.05, { sides: 8 }), tube([at(2.0, -0.75, 1.3), at(2.9, -0.4, 1.35), at(3.35, 0, 1.3)], 0.05, { sides: 8 }), tube([at(2.1, 0.5, 2.8), at(2.9, 0, 1.85)], 0.04, { sides: 8 }), tube([at(2.1, -0.5, 2.8), at(2.9, 0, 1.85)], 0.04, { sides: 8 })), AMBER), part3d(merge([lathe([[0, 0.1], [0.12, 0.12], [0.44, 0.04], [0.47, 0.1], [0.45, 0.16], [0.3, 0.17], [0.1, 0.3], [0, 0.32]], { sides: 24 }), pose3d({ at: at(4.17, 0, -0.02) })]), SILVER))
    }
    // The ladder is on the leg in front.
    for (let i = 0; i < 8; i++) body.push(part3d(tube([[-0.25, -2.35 - i * 0.2, 2.45 - i * 0.235], [0.25, -2.35 - i * 0.2, 2.45 - i * 0.235]], 0.018, { sides: 6 }), SILVER))
    for (const x of [-0.25, 0.25]) body.push(part3d(tube([[x, -2.3, 2.5], [x, -3.8, 0.75]], 0.022, { sides: 6 }), SILVER))
    body.push(part3d(box(0.9, 0.9, 0.06, 0.02), SILVER, pose3d({ at: [0, -2.0, 2.98] })))
    // The ascent stage: the cabin lies across, with a face of flat plates, and tanks at its sides.
    const ring = (y: number, r: number, z: number, sx: number): Vec3[] => Array.from({ length: 12 }, (_, i) => { const a = (i + 0.5) / 12 * TAU; return [Math.cos(a) * r * sx, y, z + Math.sin(a) * r] as Vec3 }).reverse()
    body.push(part3d(loft([ring(-1.35, 0.7, 4.15, 1.0), ring(-1.18, 1.14, 4.2, 1.03), ring(0.0, 1.18, 4.22, 1.03), ring(0.9, 1.1, 4.3, 1.2), ring(1.5, 0.95, 4.2, 1.1)]), PALE))
    body.push(part3d(merge([box(1.3, 0.2, 1.0, 0.05), pose3d({ at: [0, -1.36, 3.72] })], [box(0.72, 0.16, 0.8, 0.04), pose3d({ at: [0, -1.46, 3.65] })]), { ...PALE, color: '#77746f' }))
    for (const s of [-1, 1]) {
        body.push(part3d(loft([[[s * 0.16, -1.44, 4.62], [s * 0.72, -1.33, 4.6], [s * 0.56, -1.4, 4.2]], [[s * 0.16, -1.42, 4.62], [s * 0.72, -1.31, 4.6], [s * 0.56, -1.38, 4.2]]]), GLASS))
        body.push(part3d(ball(0.72, { sides: 20, rings: 12 }), { ...PALE, color: '#6f6b64' }, pose3d({ at: [s * 1.5, 0.35, 3.85], scale: [0.85, 1.1, 0.95] })))
        body.push(part3d(crumple((u, v) => { const a = u * TAU; return [s * 1.55 + Math.cos(a) * 0.62, 0.3 + Math.sin(a) * 0.95, lerp(2.95, 3.6, v)] }, 24, 4, 0.06, 5 + s), AMBER))
        for (const y of [-1.0, 1.25]) {
            body.push(part3d(box(0.3, 0.3, 0.34, 0.03), DARK, pose3d({ at: [s * 1.95, y, 4.15] })))
            for (const [dx, dz] of [[0, 1], [0, -1], [s, 0]] as const) body.push(part3d(lathe([[0.03, 0], [0.06, 0.1], [0.11, 0.2]], { sides: 12 }), SILVER, pose3d({ at: [s * 1.95 + dx * 0.15, y, 4.15 + dz * 0.17], turn: [dz === -1 ? Math.PI : 0, dx * Math.PI / 2, 0] })))
            body.push(part3d(tube([[s * 1.1, y * 0.8, 4.1], [s * 1.95, y, 4.15]], 0.06, { sides: 8 }), DARK))
        }
    }
    body.push(part3d(box(1.5, 0.9, 1.2, 0.08), { ...PALE, color: '#7d7972' }, pose3d({ at: [0, 1.7, 4.2] })), part3d(lathe([[0.45, 5.25], [0.45, 5.6], [0.4, 5.66], [0, 5.66]], { sides: 24 }), SILVER, pose3d({ at: [0, 0.1, 0] })))
    body.push(part3d(lathe([[0, 0], [0.16, 0.03], [0.3, 0.1], [0.36, 0.17]], { sides: 22 }), SILVER, pose3d({ at: [0.95, -0.4, 5.75], turn: [-0.8, 0.9, 0] })), part3d(merge(tube([[0.6, -0.1, 5.1], [0.95, -0.4, 5.75]], 0.03, { sides: 6 }), tube([[-0.9, 0.6, 5.0], [-0.95, 0.65, 6.3]], 0.014, { sides: 5 }), tube([[0.7, 1.4, 4.8], [0.72, 1.45, 5.7]], 0.012, { sides: 5 })), SILVER))
    body.push(part3d(lathe([[0, 0], [0.1, 0.02], [0.18, 0.09]], { sides: 16 }), SILVER, pose3d({ at: [0.0, -1.2, 5.35], turn: [1.0, 0, 0] })))
    return rig3d(body)
}

// ── The two pieces ──────────────────────────────────────────────────────────

/** A piece of the muslin of the wing: 10.2 by 8.9 cm, here in centimeters, with threads that hang from its edges. */
export function fabric(): { solid: Part3D; wood: Part3D } {
    const edge = (q: number, seed: number) => (fast(q * 9, seed) - 0.5) * 0.34 + (fast(q * 40, seed + 3) - 0.5) * 0.16
    const at = (u: number, v: number): Vec3 => {
        const x = lerp(-5.1 + edge(v, 1), 5.1 + edge(v, 2), u), y = lerp(-4.45 + edge(u, 3), 4.45 + edge(u, 4), v)
        return [x, y, 0.75 * Math.sin(x * 0.42 + y * 0.3 + 0.6) + 0.42 * Math.sin(y * 0.8 - x * 0.22 + 2) + 0.16 * Math.sin(x * 1.5 + y * 0.9) + 0.3 * ((x + 5) / 10) ** 2 * (y / 4.4)]
    }
    const threads: Mesh3D[] = []
    for (let i = 0; i < 46; i++) {
        const q = hash(i + 0.2), k = i % 4, p = k === 0 ? at(0, q) : k === 1 ? at(1, q) : k === 2 ? at(q, 0) : at(q, 1), long = 0.3 + 0.9 * hash(i + 0.7) ** 2, d: Vec = k === 0 ? [-1, 0] : k === 1 ? [1, 0] : k === 2 ? [0, -1] : [0, 1], bend = (hash(i + 0.5) - 0.5) * 0.9
        threads.push(tube(curve([p, [p[0] + d[0] * long * 0.5 + d[1] * bend * 0.3, p[1] + d[1] * long * 0.5 + d[0] * bend * 0.3, p[2] + 0.06], [p[0] + d[0] * long + d[1] * bend * 0.7, p[1] + d[1] * long + d[0] * bend * 0.7, p[2] + (hash(i) - 0.5) * 0.5]], 6), 0.022, { sides: 4 }))
    }
    const stain = (x: number, y: number) => fbm(x * 0.5 + 4, y * 0.5, 4)
    const weave: Material3D = { color: '#d8c39a', rough: 0.95, through: 0.5, shadow: true, texture: (u, v) => { const a = Math.sin(u * TAU * 62 + Math.sin(v * 30) * 0.5), b = Math.sin(v * TAU * 54 + Math.sin(u * 26) * 0.5); return (0.88 + 0.11 * a * b + 0.05 * (a + b)) * (0.8 + 0.4 * stain(u * 10, v * 9)) } }
    const wood: Material3D = { color: '#9a7a52', rough: 0.6, texture: (u, v) => 0.75 + 0.2 * Math.sin(u * 40 + Math.sin(v * 9) * 2) + 0.25 * fast(u * 60, v * 5) }
    const chip = loft(Array.from({ length: 13 }, (_, s) => { const q = s / 12, x = lerp(-1.5, 1.5, q), w = 0.65 * (0.72 + 0.28 * Math.sin(q * 2.6 + 0.3)) * (q < 0.06 ? 0.75 : q > 0.9 ? 0.55 : 1), h = 0.16 * (0.8 + 0.4 * fast(q * 5, 3)), k = (fast(q * 3, 9) - 0.5) * 0.12; return ([[-w, -h], [w * 0.9, -h * 0.8], [w, h * 0.3], [w * 0.5, h], [-w * 0.7, h * 0.8], [-w * 1.02, h * 0.1]] as Vec[]).map(([y, z]) => [x + (hash(s + y) - 0.5) * 0.08, y + k, z] as Vec3) }))
    return { solid: rig3d([part3d(sheet(at, 44, 38), weave), part3d(merge(...threads), { color: '#e0cda6', rough: 0.9 })]), wood: part3d(chip, wood) }
}
