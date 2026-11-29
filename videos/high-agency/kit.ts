// What the scenes share: the colors, the type, the spark, and one camera for drawings in space.
// Every drawing is a function of the film time, so each frame can be made on its own.
import {
    Node, circle, clamp, dynamic, lerp, linearGradient, polyPath, radialGradient, rect, registerFont, smoothstep, solid3d, text, transformPath,
    type ColorInput, type FontFamily, type Path, type Solid3D, type Solid3DOptions, type TextNode, type Vec, type Vec3,
} from 'vizmatic/stage'

export { Node, circle, clamp, dynamic, lerp, linearGradient, polyPath, radialGradient, rect, smoothstep, text, transformPath }
export type { FontFamily, Path, TextNode, Vec, Vec3 }

export const C = {
    bg: '#04060d',
    night: '#070c1c',
    deep: '#0d1734',
    ink: '#fff9ee',
    muted: '#c3cce0',
    dim: '#8693b3',
    cold: '#6d8fd0',      // the current: what happens to you
    spark: '#ffc15a',     // agency: what you make happen
    hot: '#fff3d6',
    ember: '#ff8b3d',
    rose: '#ff5470',      // a no, a fall
    clear: '#5fd9ff',     // clear thinking
    act: '#ff8560',       // a bias to action
    dare: '#b892ff',      // the nerve to disagree
    dark: '#1d1002',      // text on gold
} as const

export const TAU = Math.PI * 2
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
/** A part of a whole change: 0 before `from`, 1 after `to`, smooth between. */
export const part = (t: number, from: number, to: number) => smoothstep(clamp((t - from) / (to - from)))
/** 0, then 1, then 0 again. */
export const span = (t: number, from: number, to: number, fade = 0.35, out = fade) => Math.min(part(t, from, from + fade), 1 - part(t, to - out, to))
export const easeOut = (u: number, p = 3) => 1 - Math.pow(1 - clamp(u), p)
export const easeIn = (u: number, p = 3) => Math.pow(clamp(u), p)
export const ease = (u: number) => { const c = clamp(u); return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2 }
/** A blow at `at` that dies away: 1, then less. */
export const blow = (t: number, at: number, life = 0.6) => (t < at ? 0 : Math.exp(-(t - at) / life * 2.6))
export const arrive = (u: number) => { const c = clamp(u); return 1 + 2.1 * Math.pow(c - 1, 3) + 1.1 * Math.pow(c - 1, 2) }

/** Smooth noise of one or two numbers, from 0 to 1. */
export function noise(x: number, y = 0): number {
    const xi = Math.floor(x), yi = Math.floor(y), u = smoothstep(x - xi), v = smoothstep(y - yi)
    const h = (a: number, b: number) => hash(a * 1.31 + b * 57.7)
    return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v)
}

/** A color between two hex colors. */
export function mix(a: string, b: string, t: number): string {
    const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
    return '#' + [0, 1, 2].map((i) => Math.round(lerp(n(a, i), n(b, i), clamp(t))).toString(16).padStart(2, '0')).join('')
}
export const alpha = (hex: string, a: number) => hex.slice(0, 7) + Math.round(clamp(a) * 255).toString(16).padStart(2, '0')

// ── Type ────────────────────────────────────────────────────────────────────

const font = (name: string) => new URL(`./assets/fonts/${name}`, import.meta.url)
// Each voice of the film has its own letters. Their licenses are in assets/fonts.
export const FONT = {
    /** What hits. */
    power: registerFont('power', font('Archivo-Expanded-Black.ttf')),
    /** The labels of what hits. */
    wide: registerFont('wide', font('Archivo-Expanded-Bold.ttf')),
    /** What is painted on a wall. */
    poster: registerFont('poster', font('Anton-Regular.ttf')),
    /** What is said to you. */
    heart: registerFont('heart', { 400: font('Fraunces-Display-SemiBold.ttf'), 700: font('Fraunces-Display-Black.ttf'), italic: font('Fraunces-Display-Italic.ttf') }),
    /** A newspaper of 1903. */
    press: registerFont('press', { 400: font('OldStandard-Regular.ttf'), 700: font('OldStandard-Bold.ttf'), italic: font('OldStandard-Italic.ttf') }),
    masthead: registerFont('masthead', font('Chomsky.otf')),
    /** A hand. */
    script: registerFont('script', font('HomemadeApple-Regular.ttf')),
}

type Anchor = 'left' | 'center' | 'right'
const set = (family: FontFamily, weight: 400 | 700, tracking: number, leading: number, italic = false) =>
    (value: string, x: number, y: number, size = 64, color: ColorInput = C.ink, anchor: Anchor = 'center') =>
        text(value, { size, color, font: family, weight, italic, anchor, tracking, align: anchor, leading }).at(x, y)
/** The line of a moment, said to the viewer. */
export const heart = set(FONT.heart, 400, -0.012, 1.1)
export const heartBold = set(FONT.heart, 700, -0.015, 1.06)
/** What hits: a title, a number. */
export const power = set(FONT.power, 400, -0.01, 1.04)
export const wide = set(FONT.wide, 400, 0.0, 1.14)
export const poster = set(FONT.poster, 400, 0.02, 1.0)
/** A label that explains. */
export const bold = (value: string, x: number, y: number, size = 64, color: ColorInput = C.ink, anchor: Anchor = 'center', tracking = -0.012) =>
    text(value, { size, color, font: 'sans', weight: 700, anchor, tracking, align: anchor, leading: 1.12 }).at(x, y)
export const plain = (value: string, x: number, y: number, size = 36, color: ColorInput = C.muted, anchor: Anchor = 'center') =>
    text(value, { size, color, font: 'sans', weight: 400, anchor, align: anchor }).at(x, y)
/** The words of a person. */
export const voice = set(FONT.heart, 400, 0, 1.18, true)
export const caps = (value: string, x: number, y: number, size = 30, color: ColorInput = C.dim, anchor: Anchor = 'center') =>
    text(value, { size, color, font: FONT.wide, anchor, uppercase: true, tracking: 0.2 }).at(x, y)

// ── Many marks in one path ──────────────────────────────────────────────────

function ringOf(x: number, y: number, r: number) {
    const k = 0.5523 * r
    return { p: new Float64Array([x + r, y, x + r, y + k, x + k, y + r, x, y + r, x - k, y + r, x - r, y + k, x - r, y, x - r, y - k, x - k, y - r, x, y - r, x + k, y - r, x + r, y - k, x + r, y]), closed: true }
}
export function dots(points: readonly (readonly [number, number, number?])[], radius: number, color: ColorInput, opacity = 1, glow = 0): Node {
    const node = new Node(points.map(([x, y, r]) => ringOf(x, y, (r ?? 1) * radius)) as unknown as Path).fill(color, opacity)
    return glow > 0 ? node.glow(glow, typeof color === 'string' ? color : C.spark) : node
}
export function strokes(lines: readonly (readonly Vec[])[], color: ColorInput, width: number, opacity = 1, glow = 0): Node {
    const node = new Node(lines.flatMap((points) => polyPath(points)) as unknown as Path).stroke(color, width, opacity)
    return glow > 0 ? node.glow(glow, typeof color === 'string' ? color : C.spark) : node
}
export function faces(shapes: readonly (readonly Vec[])[], color: ColorInput, opacity = 1): Node {
    return new Node(shapes.flatMap((points) => polyPath(points, true)) as unknown as Path).fill(color, opacity)
}

// ── Light ───────────────────────────────────────────────────────────────────

// The light falls off as a smooth curve, so that a haze has no edge.
const FALL = Array.from({ length: 13 }, (_, i) => [i / 12, Math.pow(1 - i / 12, 2.6)] as const)
export function haze(x: number, y: number, radius: number, inner: string, a = 1, flat = 1): Node {
    const own = inner.length > 7 ? parseInt(inner.slice(7, 9), 16) / 255 : 1
    const c = inner.slice(0, 7), stop = (u: number, k: number): [number, string] => [u, alpha(c, own * a * k)]
    const node = circle(radius, { fill: radialGradient([0, 0], radius, FALL.map(([u, k]) => stop(u, k))), stroke: null }).at(x, y)
    if (flat !== 1) node.scale([1, flat])
    return node.set('blend', 'screen')
}
export const sheet = (color: string, a: number) => rect(2100, 1240, { fill: color, stroke: null }).opacity(clamp(a))
export function sky(stops: readonly (readonly [number, string])[], a = 1): Node {
    return rect(2100, 1240, { fill: linearGradient([0, -620], [0, 620], stops.map(([u, c]) => [u, c] as [number, string])), stroke: null }).opacity(a)
}
/** Soft shadow at the edges of the frame, so that the eye stays in the middle. */
export const vignette = (a = 0.75) => rect(2100, 1240, { fill: radialGradient([0, 0], 1180, [[0, '#04060d00'], [0.55, '#04060d00'], [0.82, alpha('#04060d', a * 0.5)], [1, alpha('#04060d', a)]]), stroke: null })

/** Thin wedges of light that leave one point. */
export function rays(x: number, y: number, inner: number, outer: number, count: number, t: number, a: number, color: string, spread = 0.5, from = 0, to = TAU): Node[] {
    if (a < 0.004) return []
    return Array.from({ length: count }, (_, i) => {
        const base = from + (i + hash(i * 3.1) * 0.8) / count * (to - from) + Math.sin(t * 0.11 + i) * 0.05
        const wide = (0.25 + hash(i + 40) * 0.75) * (to - from) / count * spread
        const long = outer * (0.55 + 0.45 * hash(i + 80)), shine = a * (0.35 + 0.65 * noise(t * 0.5 + i * 7.3))
        const p = (r: number, d: number): Vec => [x + Math.cos(base + d) * r, y + Math.sin(base + d) * r]
        // Three wedges, one in the other, so that a ray has no hard edge.
        return [1, 0.62, 0.3].map((w) => new Node(polyPath([p(inner, -wide * 0.3 * w), p(long, -wide * w), p(long, wide * w), p(inner, wide * 0.3 * w)], true))
            .fill(radialGradient([x, y], long, [[0, alpha(color, 0.62)], [0.3, alpha(color, 0.2)], [0.65, alpha(color, 0.05)], [1, alpha(color, 0)]]), shine * 0.6).set('blend', 'screen'))
    }).flat()
}

/** The spark: the one light that goes through the whole film. */
export function spark(x: number, y: number, r: number, t: number, a = 1, color: string = C.spark): Node[] {
    if (a < 0.004 || r < 0.1) return []
    const k = 1 + 0.07 * Math.sin(t * 7.1) + 0.05 * Math.sin(t * 11.7 + 1), long = r * 11 * k, tall = r * 6.5 * k, th = r * 0.16
    const flare = (w: number, h: number): Node => new Node(polyPath([[x - w, y], [x, y - h], [x + w, y], [x, y + h]], true)).fill(radialGradient([x, y], Math.max(w, h), [[0, alpha(C.hot, 0.95)], [0.3, alpha(color, 0.55)], [1, alpha(color, 0)]]), a * 0.85).set('blend', 'screen')
    return [
        haze(x, y, r * 15 * k, alpha(color, 0.3), a), haze(x, y, r * 5, alpha(color, 0.62), a),
        flare(long, th), flare(th, tall),
        circle(r, { fill: radialGradient([0, 0], r, [[0, '#ffffff'], [0.55, C.hot], [1, color]]), stroke: null }).at(x, y).opacity(a).glow(r * 0.9, color),
    ]
}

/** Dust in the light: slow points that belong to the air of a scene. */
export function motes(t: number, count: number, a: number, color: string = '#ffe7bd', drift: Vec = [9, -14], seed = 0, size = 1): Node[] {
    if (a < 0.004) return []
    return [0, 1, 2].map((k) => dots(Array.from({ length: Math.ceil(count / 3) }, (_, i) => {
        const n = i * 3 + k + seed * 1000, v = 0.4 + hash(n + 5) * 1.2
        const x = ((hash(n) * 2040 + t * drift[0] * v + Math.sin(t * 0.5 + n) * 16) % 2040 + 2040) % 2040 - 1020
        const y = ((hash(n + 0.5) * 1180 + t * drift[1] * v + Math.cos(t * 0.4 + n) * 12) % 1180 + 1180) % 1180 - 590
        return [x, y, 0.6 + hash(n + 9) * 0.9] as const
    }), (1 + k * 0.7) * size, color, a * (0.5 - k * 0.1)))
}
export function stars(t: number, a: number, count = 260, seed = 0, color = '#dfe8ff'): Node[] {
    if (a < 0.004) return []
    return [0, 1, 2].map((k) => dots(Array.from({ length: Math.ceil(count / 3) }, (_, i) => {
        const n = i * 3 + k + seed * 999
        return [hash(n) * 2000 - 1000, hash(n + 0.37) * 1160 - 580, 0.6 + 0.5 * Math.sin(t * (0.8 + hash(n + 2) * 2) + n) ** 2] as const
    }), 0.9 + k * 0.55, color, a * (0.5 + k * 0.14)))
}
/** Sparks that leave a point, for a blow at the time `at`. */
export function burst(x: number, y: number, t: number, at: number, count: number, speed: number, life: number, color: string, seed = 0, gravity = 0, from = 0, to = TAU, size = 3): Node[] {
    const age = t - at
    if (age < 0 || age > life * 1.4) return []
    const groups: (readonly Vec[])[][] = [[], [], []], k = 2.2
    for (let i = 0; i < count; i++) {
        const own = life * (0.5 + hash(i + seed + 7) * 0.9)
        if (age > own) continue
        const ang = from + (to - from) * hash(i + seed), v = speed * (0.15 + Math.pow(hash(i + seed + 3), 1.6))
        const at2 = (s: number): Vec => { const d = v * (1 - Math.exp(-k * s)) / k; return [x + Math.cos(ang) * d, y + Math.sin(ang) * d + gravity * s * s * 0.5] }
        groups[Math.min(2, Math.floor(age / own * 3))]!.push([at2(Math.max(0, age - 0.05 - 0.05 * hash(i))), at2(age)])
    }
    return groups.map((g, i) => strokes(g, color, size * (1 - i * 0.22), [1, 0.75, 0.35][i]!).set('blend', 'screen')).filter((_, i) => groups[i]!.length > 0)
}
export function ripple(x: number, y: number, t: number, at: number, reach: number, life: number, color: string, width = 4, flat = 1): Node[] {
    const u = (t - at) / life
    if (u <= 0 || u >= 1) return []
    const node = circle(reach * easeOut(u, 2.4), { fill: null, stroke: color, width: width * (1 - u * 0.6) }).at(x, y).opacity(Math.pow(1 - u, 1.6)).set('blend', 'screen')
    if (flat !== 1) node.scale([1, flat])
    return [node]
}

// ── A camera ────────────────────────────────────────────────────────────────

export interface Camera { eye: Vec3; target: Vec3; focal: number; center?: Vec; roll?: number }
export interface Shot { x: number; y: number; depth: number; scale: number }
export type Lens = (x: number, y: number, z: number) => Shot | null
/** Project points of a world whose z points up. Points behind the eye give null. */
export function lens(cam: Camera): Lens {
    const [ex, ey, ez] = cam.eye, [tx, ty, tz] = cam.target
    let fx = tx - ex, fy = ty - ey, fz = tz - ez
    const fl = Math.hypot(fx, fy, fz)
    fx /= fl; fy /= fl; fz /= fl
    let rx = fy, ry = -fx
    const rl = Math.hypot(rx, ry) || 1
    rx /= rl; ry /= rl
    const ux = ry * fz, uy = -rx * fz, uz = rx * fy - ry * fx
    const [cx, cy] = cam.center ?? [0, 0], cr = Math.cos(cam.roll ?? 0), sr = Math.sin(cam.roll ?? 0)
    return (x, y, z) => {
        const dx = x - ex, dy = y - ey, dz = z - ez, d = dx * fx + dy * fy + dz * fz
        if (d < 0.05) return null
        const k = cam.focal / d, a = (dx * rx + dy * ry) * k, b = -(dx * ux + dy * uy + dz * uz) * k
        return { x: cx + a * cr - b * sr, y: cy + a * sr + b * cr, depth: d, scale: k }
    }
}
export const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
/** A polygon of the world on the screen, or null when a corner is behind the eye. */
export function quad(view: Lens, points: readonly Vec3[]): Vec[] | null {
    const out: Vec[] = []
    for (const [x, y, z] of points) { const p = view(x, y, z); if (!p) return null; out.push([p.x, p.y]) }
    return out
}
/** The glyphs of a text as paths around its own middle, to be put on a surface of the world. */
export function glyphs(node: TextNode): { path: Path; x: number; y: number }[] {
    return node.chars.map((leaf) => {
        const m = leaf.localMatrix()
        return { path: transformPath(leaf.get('path')!, [m[0], m[1], m[2], m[3], m[4] - node.base.px, m[5] - node.base.py]), x: m[4] - node.base.px, y: m[5] - node.base.py }
    })
}
/** Move each point of a path. The curves keep their control points, which is right for a mild perspective. */
export function bend(path: Path, f: (x: number, y: number) => Vec | null): Path | null {
    const out: { p: Float64Array; closed: boolean }[] = []
    for (const ring of path as unknown as { p: Float64Array; closed: boolean }[]) {
        const p = new Float64Array(ring.p.length)
        for (let i = 0; i < ring.p.length; i += 2) { const q = f(ring.p[i]!, ring.p[i + 1]!); if (!q) return null; p[i] = q[0]; p[i + 1] = q[1] }
        out.push({ p, closed: ring.closed })
    }
    return out as unknown as Path
}
/** A copy at 1080p needs half of the pixels of the solids: SOLID_DETAIL=0.6 for a copy to review. */
const DETAIL3D = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env['SOLID_DETAIL'] ?? 1)
/** A scene of solids with the contrast of a film. */
export const film3d = (options: Solid3DOptions): Solid3D => solid3d({ tone: 'film', ...options, detail: (options.detail ?? 2) * DETAIL3D })
/** Where a point of a scene of solids is on the stage, and how many pixels one unit is there. Null behind the camera. */
export function spotOf(scene: Solid3D, point: Vec3, t: number): { x: number; y: number; scale: number } | null {
    const p = scene.stagePoint(point, t)
    return p && { x: p[0], y: p[1], scale: p[2] }
}
