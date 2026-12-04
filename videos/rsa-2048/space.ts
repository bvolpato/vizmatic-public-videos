/** A camera of the film's own: points, digits and shapes in space, drawn as marks of light. x is right, y is away, z is up. */
import { polygons, segments, type Node, type Vec, type Vec3 } from 'vizmatic/stage'
import { clamp01, glyphRuns, mix, smooth } from './kit'

export interface Cam { eye: Vec3; right: Vec3; up: Vec3; ahead: Vec3; lens: number; cx: number; cy: number }
export interface Seen { x: number; y: number; k: number; d: number }

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot3 = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const unit = (v: Vec3): Vec3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
export const mix3 = (a: Vec3, b: Vec3, k: number): Vec3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
export const along = (a: Vec3, dir: Vec3, s: number): Vec3 => [a[0] + dir[0] * s, a[1] + dir[1] * s, a[2] + dir[2] * s]

export function cam(eye: Vec3, target: Vec3, lens = 1400, cx = 0, cy = 0): Cam {
    const ahead = unit(sub(target, eye)), right = unit(cross(ahead, [0, 0, 1]))
    return { eye, ahead, right, up: cross(right, ahead), lens, cx, cy }
}
/** Where a point is on the stage, and how many pixels one unit is there. Null behind the camera. */
export function see(c: Cam, p: Vec3): Seen | null {
    const q = sub(p, c.eye), d = dot3(q, c.ahead)
    if (d < 0.12) return null
    const k = c.lens / d
    return { x: c.cx + dot3(q, c.right) * k, y: c.cy - dot3(q, c.up) * k, k, d }
}
export function shape(c: Cam, points: readonly Vec3[]): Vec[] | null {
    const out: Vec[] = []
    for (const p of points) {
        const s = see(c, p)
        if (!s) return null
        out.push([s.x, s.y])
    }
    return out
}
/** A camera on its way: each key is a time, an eye, a target, and where the target is on the stage. */
export interface CamKey { t: number; eye: Vec3; target: Vec3; lens?: number; cx?: number; cy?: number }
export function flight(keys: readonly CamKey[], t: number): Cam {
    let i = 0
    while (i < keys.length - 1 && t > keys[i + 1]!.t) i++
    const a = keys[i]!, b = keys[Math.min(i + 1, keys.length - 1)]!
    const k = b === a ? 0 : smooth((t - a.t) / Math.max(1e-6, b.t - a.t))
    return cam(mix3(a.eye, b.eye, k), mix3(a.target, b.target, k), mix(a.lens ?? 1400, b.lens ?? 1400, k), mix(a.cx ?? 0, b.cx ?? 0, k), mix(a.cy ?? 0, b.cy ?? 0, k))
}
/** A slow breath of the camera, as of a hand. */
export const breath = (t: number, size = 0.2): Vec3 => [size * Math.sin(t * 0.43), size * 0.5 * Math.sin(t * 0.31 + 1), size * 0.5 * Math.sin(t * 0.37 + 2)]

const inFrame = (s: Seen, pad: number): boolean => Math.abs(s.x) < 960 + pad && Math.abs(s.y) < 540 + pad

export interface Digit3 { d: number; p: Vec3; h: number; level: number; color: string }
/** Digits on planes in space. `right` and `up` are the directions of the plane. One node for each color, brightness and weight. */
export function digits3(c: Cam, marks: Iterable<Digit3>, right: Vec3, up: Vec3, weight = 0.085, glow = 0): Node[] {
    const bins = new Map<string, { color: string; level: number; width: number; runs: Vec[][] }>()
    for (const mark of marks) {
        const middle = see(c, mark.p)
        if (!middle) continue
        const tall = middle.k * mark.h
        if (!inFrame(middle, tall) || tall < 2) continue
        // A digit that is nearly at the lens goes out of focus and away.
        const near = clamp01((middle.d - 0.5) / 1.1)
        const level = Math.round(clamp01(mark.level * near) * 8)
        if (level === 0) continue
        const step = Math.max(0, Math.round(Math.log2(Math.max(1, tall * weight)) * 2)), width = Math.pow(2, step / 2)
        const key = `${mark.color}${level}/${step}`
        let bin = bins.get(key)
        if (!bin) bins.set(key, (bin = { color: mark.color, level: level / 8, width, runs: [] }))
        const s = mark.h / 1.5
        for (const run of glyphRuns(mark.d)) {
            const out: Vec[] = []
            for (const [gx, gy] of run) {
                const q = see(c, [mark.p[0] + right[0] * gx * s - up[0] * gy * s, mark.p[1] + right[1] * gx * s - up[1] * gy * s, mark.p[2] + right[2] * gx * s - up[2] * gy * s])
                if (!q) { out.length = 0; break }
                out.push([q.x, q.y])
            }
            if (out.length > 1) bin.runs.push(out)
        }
    }
    return [...bins.values()].sort((a, b) => a.level - b.level).flatMap((bin) => {
        if (bin.runs.length === 0) return []
        const node = segments(bin.runs, { stroke: bin.color, width: bin.width, opacity: bin.level })
        return [glow > 0 && bin.level > 0.55 ? node.glow(glow, bin.color) : node]
    })
}

/** Lines in space as one node for each step of depth. */
export function wires(c: Cam, lines: readonly (readonly [Vec3, Vec3])[], color: string, width: number, opacity: number, glow = 0): Node[] {
    if (opacity < 0.02) return []
    const runs: Vec[][] = []
    for (const [a, b] of lines) {
        const p = see(c, a), q = see(c, b)
        if (p && q && (inFrame(p, 400) || inFrame(q, 400))) runs.push([[p.x, p.y], [q.x, q.y]])
    }
    if (runs.length === 0) return []
    const node = segments(runs, { stroke: color, width, opacity })
    return [glow > 0 ? node.glow(glow, color) : node]
}

/** The sides of a box that the camera can see, from the far ones to the near ones. */
export function crate(c: Cam, at: Vec3, size: Vec3, fill: string, stroke: string, opacity: number, width = 2.4, glow = 0): Node[] {
    const [w, d, h] = [size[0] / 2, size[1] / 2, size[2] / 2]
    const corner = (sx: number, sy: number, sz: number): Vec3 => [at[0] + sx * w, at[1] + sy * d, at[2] + sz * h]
    const faces: { n: Vec3; q: Vec3[] }[] = [
        { n: [0, -1, 0], q: [corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1)] },
        { n: [0, 0, 1], q: [corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)] },
        { n: [-1, 0, 0], q: [corner(-1, -1, -1), corner(-1, 1, -1), corner(-1, 1, 1), corner(-1, -1, 1)] },
        { n: [1, 0, 0], q: [corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(1, -1, 1)] },
    ]
    const out: Node[] = []
    for (const { n, q } of faces) {
        if (dot3(sub(q[0]!, c.eye), n) >= 0) continue
        const flat = shape(c, q)
        if (!flat) continue
        const node = polygons([flat], { fill, stroke, width }).opacity(opacity)
        out.push(glow > 0 && n[1] === -1 ? node.glow(glow, stroke) : node)
    }
    return out
}

/** A circle in space, in pieces: [the half that is away, the half that is near] as seen from the camera. */
export function ring3(c: Cam, at: Vec3, a: Vec3, b: Vec3, r: number, from = 0, part = 1, n = 120): { back: Vec[][]; front: Vec[][] } {
    const back: Vec[][] = [], front: Vec[][] = []
    const p = (i: number): Vec3 => { const g = from + (i / n) * Math.PI * 2; return [at[0] + (a[0] * Math.cos(g) + b[0] * Math.sin(g)) * r, at[1] + (a[1] * Math.cos(g) + b[1] * Math.sin(g)) * r, at[2] + (a[2] * Math.cos(g) + b[2] * Math.sin(g)) * r] }
    const middle = see(c, at)
    for (let i = 0; i < Math.round(n * part); i++) {
        const u = see(c, p(i)), v = see(c, p(i + 1))
        if (!u || !v || !middle) continue
        ;(u.d > middle.d ? back : front).push([[u.x, u.y], [v.x, v.y]])
    }
    return { back, front }
}
