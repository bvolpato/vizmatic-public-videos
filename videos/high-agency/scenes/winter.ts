// The end of a winter day, 1885-86. A pond, a game of shinny, and a stick.
import { mesh3d, dynamic, layer, pose3d, rig3d, part3d, type Pose3D, type Part3D } from 'vizmatic/stage'
import { film3d, spotOf, Node, TAU, C, alpha, clamp, dots, hash, haze, heartBold, lerp, linearGradient, mix, noise, part, plain, polyPath, sheet, spark, strokes, vignette, type Vec, type Vec3 } from '../kit'
import type { SceneFunction } from 'vizmatic/stage'
import { ANKLE_UP, Figure, SKATE_UP, add3, along, app3, onIce, skater, stand, turn3, unit3, type Body, type Cloth } from './figure'
import { SUN, SUN_AZ, pond, project, type Cam } from './ice'

const { box, merge, sheet: surface, tube } = mesh3d

const WOOL = (a: number, b: number) => (u: number, v: number) => 0.9 + 0.1 * Math.sin(u * a) * Math.sin(v * b)
const cloth = (coat: string, trousers: string, scarf = '#7a3b2c', cap = '#2a2420'): Cloth => ({
    coat: { color: coat, rough: 0.96, texture: WOOL(900, 800) }, trousers: { color: trousers, rough: 0.96, texture: WOOL(700, 900) }, sleeves: { color: '#cfc6b6', rough: 0.95 }, skin: { color: '#6e4534', rough: 0.8 }, hair: { color: '#2b1c12', rough: 0.85 },
    cap: { color: cap, rough: 0.96 }, boots: { color: '#19110c', rough: 0.55 }, steel: { color: '#d4dae4', rough: 0.22, metal: 1 }, scarf: { color: scarf, rough: 0.96 }, mitten: { color: '#33281f', rough: 0.96 },
})
const BOY = { cap: true, skates: true, scarf: true } as const

// ── Ways over the ice ───────────────────────────────────────────────────────
type Key = readonly [number, number, number]
/** A way through points, each at its own time, with no corner. */
function way(keys: readonly Key[]): (t: number) => { p: Vec; v: Vec } {
    const at = (i: number) => keys[Math.max(0, Math.min(keys.length - 1, i))]!
    const slope = (i: number, k: 1 | 2) => { const a = at(i - 1), b = at(i + 1); return a === b ? 0 : (b[k] - a[k]) / (b[0] - a[0]) }
    return (t) => {
        let i = 0
        while (i + 2 < keys.length && keys[i + 1]![0] <= t) i++
        const a = at(i), b = at(i + 1), w = b[0] - a[0], s = (t - a[0]) / w
        if (s < 0 || s > 1) { const e = s < 0 ? a : b, j = s < 0 ? i : i + 1, d = t - e[0]; return { p: [e[1] + slope(j, 1) * d, e[2] + slope(j, 2) * d], v: [slope(j, 1), slope(j, 2)] } }
        const h = (k: 1 | 2, q: number) => { const m0 = slope(i, k) * w, m1 = slope(i + 1, k) * w, q2 = q * q, q3 = q2 * q; return (2 * q3 - 3 * q2 + 1) * a[k] + (q3 - 2 * q2 + q) * m0 + (-2 * q3 + 3 * q2) * b[k] + (q3 - q2) * m1 }
        const e = 1e-3
        return { p: [h(1, s), h(2, s)], v: [(h(1, s + e) - h(1, s - e)) / (2 * e * w), (h(2, s + e) - h(2, s - e)) / (2 * e * w)] }
    }
}
interface Boy { fig: Figure; foot: (t: number, k: 0 | 1) => Vec3 | null }
interface BoyOptions { look: Cloth; keys: readonly Key[]; rate: number; phase?: number; power?: number; lean?: number; stick?: boolean; scale?: number; fine?: number; turn?: number }
const STICK_LONG = 1.12
/** A stick of one piece of wood: a straight shaft, and a blade that bends at its end. It goes along +y from the hand. */
const stickMesh = tube([[0, -0.1, 0], [0, 0.3, 0], [0, 0.75, 0], [0, 0.96, 0.0], [0, 1.05, 0.02], [0, 1.11, 0.075], [0, 1.135, 0.15], [0, 1.14, 0.24]], (u) => (u < 0.6 ? 0.0145 : 0.0145 + (u - 0.6) * 0.016), { sides: 10, flat: 1.25 })
const STICK = { color: '#8a5f35', rough: 0.6 }
function boy(o: BoyOptions): Boy {
    const go = way(o.keys), { rate, phase = 0, power = 1, lean = 0.45, scale = 1 } = o
    const at = (t: number): { pose: Pose3D; yaw: number; tilt: number; p: Vec } => {
        const { p, v } = go(t), w = go(t + 0.12).v, yaw = Math.atan2(-v[0], v[1]) + (o.turn ?? 0), speed = Math.hypot(...v) || 1
        const turn = (v[0] * w[1] - v[1] * w[0]) / (speed * speed) / 0.12 * speed
        // A skater leans into a turn as far as the turn pulls. A turn to the left is a lean to the left.
        return { pose: stand([p[0], p[1], 0], yaw, scale), yaw, tilt: clamp(-turn / 9.8 * speed * 0.75, -0.4, 0.4), p }
    }
    const blade: Vec3 = [0.3, 0.98, 0.06]
    const body = (t: number): Body => {
        const { tilt } = at(t), sweep = Math.sin(t * 2.1 + phase * 9) * 0.16
        return skater({ phase: t * rate + phase, power, lean, tilt, arms: o.stick ? 'stick' : 'swing', blade: [blade[0] + sweep, blade[1], blade[2]], look: Math.sin(t * 1.3 + phase * 5) * 0.2 })
    }
    const extra: Part3D[] = []
    if (o.stick) extra.push(part3d(stickMesh, STICK, (t) => { const j = fig.at(t).joints, d = unit3([j.wrists[1][0] - j.wrists[0][0], j.wrists[1][1] - j.wrists[0][1], j.wrists[1][2] - j.wrists[0][2]]); return along(add3(j.wrists[0], d, 0.0), add3(j.wrists[0], d, 1)) }))
    const fig: Figure = new Figure({ ...BOY, fine: o.fine ?? 1.25 }, o.look, body, (t) => at(t).pose, extra)
    const foot = (t: number, k: 0 | 1): Vec3 | null => {
        if (!onIce(t * rate + phase + (k === 0 ? 0.5 : 0))) return null
        const f = body(t).feet[k], m = at(t).pose, [x, y] = f.at
        return [m[0] * x + m[1] * y + m[3], m[4] * x + m[5] * y + m[7], 0]
    }
    return { fig, foot }
}

/** The shadow that a low sun throws on the ice: the thing itself, laid flat away from the sun. */
const laid = (slope: number): Pose3D => [1, 0, -SUN[0] / slope, 0, 0, 1, -SUN[1] / slope, 0, 0, 0, 0, 0]
const MIRROR: Pose3D = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0]
const eyes = (cam: (t: number) => Cam) => ({ eye: (t: number) => cam(t).eye, target: (t: number) => cam(t).target, lens: (t: number) => cam(t).lens, center: (t: number) => cam(t).center ?? ([0, 0] as Vec), roll: (t: number) => cam(t).roll ?? 0 })
const DUSK = { sun: { from: SUN, color: '#ffa95c', strength: 3.6 }, sky: { top: '#7d86b8', horizon: '#c98a78', ground: '#6b5a6c', strength: 0.3 }, exposure: 0.85 }
/** Solids with their mirror in the ice and their shadow on it. */
function onTheIce(cam: (t: number) => Cam, rigs: readonly Part3D[], options: { detail?: number; shadow?: number; fog?: { color: string; from: number; to: number } | null; light?: typeof DUSK } = {}) {
    const base = { ...eyes(cam), ...(options.light ?? DUSK), soft: 0.02, fog: options.fog ?? null }
    const body = film3d({ ...base, detail: options.detail ?? 2 }).add(...rigs)
    const mirror = film3d({ ...base, exposure: 0.5, detail: 1, smooth: 1, corners: 0 }).add(rig3d([...rigs], MIRROR))
    const shade = film3d({ ...base, exposure: 0, detail: 0.5, smooth: 2, corners: 0 }).add(rig3d([...rigs], laid(options.shadow ?? 0.2)))
    return { body, mirror: layer(mirror).blur(2.2), shade: layer(shade).blur(3) }
}

/** Marks that skates have cut up to a time. They are near the eye, so they have the width that a skate cuts. */
function marks(boys: readonly { foot: Boy['foot']; warm: boolean }[], from: number, to: number) {
    const STEP = 1 / 50, runs = boys.map(({ foot, warm }) => ({ warm, feet: ([0, 1] as const).map((k) => {
        const out: { t: number; p: Vec3 }[][] = []
        let run: { t: number; p: Vec3 }[] = []
        for (let t = from; t < to; t += STEP) { const p = foot(t, k); if (p) run.push({ t, p }); else if (run.length) { out.push(run); run = [] } }
        if (run.length) out.push(run)
        return out
    }).flat() }))
    return (t: number, cam: Cam): Node[] => {
        const see = project(cam), out: Node[] = []
        for (const { warm, feet } of runs) {
            const cut: Vec[][] = [], fresh: Vec[][] = []
            for (const run of feet) {
                if (run[0]!.t > t) continue
                const left: Vec[] = [], right: Vec[] = [], hot: Vec[] = []
                for (let i = 0; i < run.length && run[i]!.t <= t; i++) {
                    const { p } = run[i]!, q = run[Math.min(run.length - 1, i + 1)]!.p, o = run[Math.max(0, i - 1)]!.p, d = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, s = see(p)
                    if (!s || s.depth < 0.7) { if (left.length > 1) cut.push([...left, ...right.reverse()]); left.length = right.length = 0; continue }
                    const w = Math.max(0.0055, 0.9 / s.scale) * Math.sin(Math.PI * clamp((i + 0.5) / run.length * 0.94 + 0.03)), nx = (q[1] - o[1]) / d * w, ny = -(q[0] - o[0]) / d * w, a = see([p[0] + nx, p[1] + ny, 0]), b = see([p[0] - nx, p[1] - ny, 0])
                    if (!a || !b) continue
                    left.push([a.x, a.y]); right.push([b.x, b.y])
                    if (t - run[i]!.t < 0.7) hot.push([s.x, s.y])
                }
                if (left.length > 1) cut.push([...left, ...right.reverse()])
                if (hot.length > 1) fresh.push(hot)
            }
            if (cut.length) out.push(new Node(cut.flatMap((c) => polyPath(c, true)) as never).fill(warm ? '#ffe9cf' : '#e6e0ea', warm ? 0.6 : 0.34))
            if (warm && fresh.length) out.push(strokes(fresh, C.spark, 2.2, 0.75, 8))
        }
        return out
    }
}

/** Flakes in the air of the world, with the near ones out of focus. */
export function snow(t: number, cam: Cam, count: number, a: number, box: { around: Vec3; size: Vec3 }, wind: Vec3, seed = 0, color = '#fff0de'): Node[] {
    const see = project(cam), far: [number, number, number][] = [], near: Node[] = []
    for (let i = 0; i < count; i++) {
        const n = i + seed * 1000, v = 0.7 + hash(n + 3) * 0.6
        // The flakes hang in the world, and the box of them goes along with the eye.
        const w = (k: 0 | 1 | 2) => { const s = box.size[k], low = box.around[k] - s / 2, x = hash(n * 3 + k) * s + t * wind[k] * v + Math.sin(t * (0.8 + hash(n)) + n) * 0.12 * (k < 2 ? 1 : 0) - low; return low + ((x % s) + s) % s }
        const p = see([w(0), w(1), w(2)])
        if (!p || p.depth < 0.35 || Math.abs(p.x) > 1000 || Math.abs(p.y) > 580) continue
        const r = (0.006 + 0.006 * hash(n + 7)) * p.scale
        if (p.depth < 2.2) near.push(haze(p.x, p.y, Math.min(46, r * 2 + (2.6 - p.depth) * 11), alpha(color, 0.5), a * clamp((p.depth - 0.35) * 1.4)))
        else far.push([p.x, p.y, Math.max(0.5, Math.min(4, r))])
    }
    return [dots(far.filter((_, i) => i % 2 === 0), 1, color, 0.85 * a), dots(far.filter((_, i) => i % 2 === 1), 1, color, 0.5 * a), ...near.slice(0, 26)]
}
/** The breath of a person in the cold, with the sun behind it. */
function breath(t: number, cam: Cam, mouth: (t: number) => Vec3, ahead: (t: number) => Vec3, offset: number, a: number, size = 1): Node[] {
    const see = project(cam), out: Node[] = []
    for (let k = 0; k < 2; k++) {
        const cycle = 1.5, u = ((t + offset) / cycle + k * 0.5) % 1, t0 = t - u * cycle * 0.8, m = mouth(t0), d = ahead(t0)
        for (let j = 0; j < 4; j++) {
            const p = see(add3(m, [d[0] * (0.1 + u * 0.22 + j * 0.05), d[1] * (0.1 + u * 0.22 + j * 0.05), u * 0.1 + Math.sin(j * 2 + k) * 0.03 * u]))
            if (p) out.push(haze(p.x, p.y, (0.07 + 0.22 * u) * p.scale * size, '#ffe2c066', a * Math.sin(Math.PI * Math.min(1, u * 1.3 + 0.08)) * (1 - u) * 0.9))
        }
    }
    return out
}

type Stage = Parameters<SceneFunction>[0]
type Kit = Parameters<SceneFunction>[1]

export function winter(s: Stage, c: Kit): void {
    const T = { from: c.window.from - 0.1, books: c.cue('college').start, swing: c.cue('when').start, hit: c.cue('smashes').start, home: c.beats[1]!.start }

    // ── 1. The pond ──
    const cam1 = (t: number): Cam => {
        const u = t - T.from, w = wilburWay(t).p
        const ex = lerp(1.1, -0.35, clamp(u / 5)) , ey = -3.9 + u * 0.92
        // The eye goes with him, but late.
        const look = wilburWay(t - 0.35).p, k = clamp((w[1] - ey - 3) / 12), tx = ex + 0.9 + (look[0] - ex) * 0.1 * k
        return { eye: [ex, ey, 0.6 + 0.04 * Math.sin(u * 0.9)], target: [tx + 0.5, ey + 10, 0.78], lens: 1500, center: [0, 60], roll: Math.sin(u * 0.7) * 0.006 }
    }
    const wilburKeys: Key[] = [[128, 8.5, 26], [129.2, 4.6, 20.2], [130.2, 1.5, 15.6], [131.0, 0.9, 11.6], [131.8, 2.1, 8.1], [132.6, 2.75, 4.9], [133.3, 2.5, 2.2], [134, 1.8, -0.8]]
    const wilburWay = way(wilburKeys)
    const wilbur = boy({ look: cloth('#2c3a5c', '#4a3a2c', '#a8452f', '#2b2622'), keys: wilburKeys, rate: 0.66, phase: 0.1, lean: 0.48, stick: true })
    const others = [
        boy({ look: cloth('#3a2f28', '#2c2c34'), keys: [[128, -9, 17], [130, -3.4, 15.4], [131.4, 0.6, 16.4], [133, 5.4, 17.8], [135, 11, 18]], rate: 0.6, phase: 0.3, lean: 0.4, stick: true, fine: 0.7 }),
        boy({ look: cloth('#4a4038', '#33302c', '#445a7a'), keys: [[128, 10, 20], [130, 5.2, 18.4], [131.6, 1.6, 18.8], [133.6, -3.8, 20.4]], rate: 0.64, phase: 0.7, lean: 0.5, stick: true, fine: 0.7 }),
        boy({ look: cloth('#2e3a34', '#3a2f26', '#8a7a50'), keys: [[128, -6.2, 11.4], [129.6, -4.4, 12.4], [131.2, -3.0, 13.6], [133.5, -1.4, 15.6]], rate: 0.5, phase: 0.15, power: 0.8, lean: 0.34, stick: true, fine: 0.7 }),
        boy({ look: cloth('#5a4436', '#2a2a30'), keys: [[128, -14, 34], [131, -5, 32], [134, 4, 30]], rate: 0.62, phase: 0.5, fine: 0.7 }),
        boy({ look: cloth('#37424e', '#3a3430', '#b09a7a'), keys: [[128, -12.6, 34.6], [131, -3.6, 32.7], [134, 5.4, 30.6]], rate: 0.62, phase: 0.02, fine: 0.7 }),
        boy({ look: cloth('#443630', '#2c2c34'), keys: [[128, 16, 27], [131, 10, 25], [134, 3, 24]], rate: 0.58, phase: 0.4, fine: 0.7, stick: true }),
    ]
    const AIR = { color: '#d99a6a', from: 16, to: 110 }
    const far1 = onTheIce(cam1, others.map((b) => b.fig.rig), { fog: AIR, detail: 1 }), him1 = onTheIce(cam1, [wilbur.fig.rig], { fog: AIR, detail: 1.7 })
    const cuts1 = marks([{ foot: wilbur.foot, warm: true }, ...others.slice(0, 3).map(({ foot }) => ({ foot, warm: false }))], T.from - 1.2, T.swing + 0.2)
    const lamp1 = (t: number) => { const p = wilbur.fig.joint(t, (j) => j.chest); return { at: [p[0], p[1]] as Vec, strength: 0.22, color: [1, 0.55, 0.16] as Vec3 } }
    const swept = (x: number, y: number) => clamp(1.25 - Math.hypot(x - 1, (y - 13) * 0.8) / 13)
    s.add(pond({ cam: cam1, swept, lamp: lamp1, visible: (t) => (t > T.from - 0.4 && t < T.swing ? 1 : 0) }))

    // A bench on the bank, and what he put down on it: books in a strap.
    const bench = benchWithBooks()
    // Out of focus it needs few pixels.
    const [frontSoft, frontSharp] = [0.6, 1.5].map((detail) => layer(film3d({ ...eyes(cam1), ...DUSK, sky: { top: '#8d94c4', horizon: '#c9988a', ground: '#8d7a88', strength: 0.75 }, detail, soft: 0.012, corners: detail > 1 ? 0.6 : 0 }).add(rig3d([bench], pose3d({ at: [-0.6, 2.05, -0.1], turn: [0, 0, -0.16] })))))
    const focus = (t: number) => part(t, T.books - 0.45, T.books + 0.35)
    const deep = layer(far1.body), hero = layer(him1.body)
    s.add(dynamic((t) => {
        if (t < T.from - 0.4 || t >= T.swing) return []
        const cam = cam1(t), f = focus(t), chest = spotOf(him1.body, wilbur.fig.joint(t, (j) => j.chest), t)
        const out: Node[] = [far1.mirror.opacity(0.5), him1.mirror.opacity(0.62), far1.shade.opacity(0.3), him1.shade.opacity(0.34), ...cuts1(t, cam), deep.blur(1.1 + f * 6)]
        for (const [i, b] of others.slice(0, 3).entries()) out.push(...breath(t, cam, (q) => b.fig.joint(q, (j) => j.head), () => [0, -0.6, 0], i * 0.5, 0.5 * (1 - f)))
        out.push(hero.blur(f * 8))
        out.push(...breath(t, cam, (q) => wilbur.fig.joint(q, (j) => j.head), (q) => { const v = wilburWay(q).v, l = Math.hypot(...v); return [v[0] / l, v[1] / l, 0] }, 0.2, 0.95 * (1 - f * 0.6)))
        if (chest) out.push(...spark(chest.x, chest.y, Math.max(5, Math.min(26, chest.scale * 0.034)) * (1 + f * 0.6), t, 1))
        out.push(...snow(t, cam, 420, 0.85, { around: [cam.eye[0] + 0.5, cam.eye[1] + 7, 2], size: [16, 13, 5] }, [0.35, -0.1, -0.5]))
        out.push((f < 0.62 ? frontSoft! : frontSharp!).blur((1 - f) * 9))
        out.push(...flare(project(cam)([SUN[0] * 900, SUN[1] * 900 + cam.eye[1], SUN[2] * 900]), 1))
        out.push(new Node(polyPath([[-1060, -640], [1060, -640], [1060, 100], [-1060, 100]], true)).fill(linearGradient([-700, -560], [0, 60], [[0, '#120c24aa'], [0.5, '#120c2455'], [1, '#120c2400']])), vignette(0.85))
        return out
    }))
    const name = [heartBold('Wilbur Wright, 18', -888, -410, 112, C.ink, 'left'), plain('Dayton, Ohio. The winter of 1885-86', -884, -318, 42, '#f0e2d8', 'left')]
    for (const n of name) s.add(n)
    c.hide('when', name, { lead: 0.12, fade: 0.12 })

    blowShot(s, T)
}

/** The sun in the lens. */
function flare(at: { x: number; y: number } | null, a: number): Node[] {
    if (!at) return []
    const { x, y } = at
    return [haze(x, y, 700, '#ff8a3a3c', a), haze(x, y, 280, '#ffc88a55', a), haze(-x * 0.5, -y * 0.5, 90, '#ff9d6a22', a), haze(-x * 0.85, -y * 0.8, 150, '#8f7cff1c', a), haze(x * 0.45, y * 0.4, 46, '#ffe0a033', a)]
}

function benchWithBooks(): Part3D {
    const grain = (u: number, v: number) => 0.82 + 0.18 * Math.sin(v * 46 + Math.sin(u * 7) * 2.2 + Math.sin(u * 31) * 0.4), wood = { color: '#5d4330', rough: 0.85, texture: grain }, snowy = { color: '#d3d6ea', rough: 0.97 }
    const parts: Part3D[] = []
    for (const k of [-1, 0, 1]) parts.push(part3d(box(2.6, 0.125, 0.046, 0.007), wood, pose3d({ at: [-0.92, k * 0.135, 0.428] })))
    for (const x of [0.22, -1.9]) parts.push(part3d(box(0.07, 0.4, 0.4, 0.01), wood, pose3d({ at: [x, 0, 0.21] })))
    // Snow that lies on it, deeper where the wind left it, and the bank that it stands in.
    const heap = (x0: number, x1: number, y0: number, y1: number, high: number, seed: number) => surface((u, v): Vec3 => { const e = Math.min(u, 1 - u) * 9, g = Math.min(v, 1 - v) * 5, k = Math.sqrt(clamp(e)) * Math.sqrt(clamp(g)); return [lerp(x0, x1, u), lerp(y0, y1, v) + (noise(u * 22 + seed, v * 3) - 0.5) * 0.02, 0.449 + k * high * (0.55 + 0.75 * noise(u * 6 + seed, v * 3))] }, 70, 16)
    parts.push(part3d(heap(-2.2, -0.14, -0.2, 0.2, 0.055, 1), snowy), part3d(heap(0.19, 0.38, -0.18, 0.2, 0.04, 4), snowy), part3d(heap(-0.16, 0.22, 0.085, 0.2, 0.034, 8), snowy))
    parts.push(part3d(surface((u, v): Vec3 => {
        const a = u * TAU, w = Math.cos(a), q = Math.sin(a), r = Math.pow(v, 0.8) * (1 + 0.28 * (noise(w * 1.6 + 5, q * 1.6 + 5) - 0.5) + 0.06 * noise(w * 6, q * 6)), x = -1.25 + w * r * (w < 0 ? 6.5 : 2.1), y = 0.1 + q * r * (q < 0 ? 3.4 : 1.15)
        return [x, y, 0.06 + 0.36 * Math.pow(1 - v * v, 1.3) * (0.75 + 0.5 * noise(x * 1.7 + 9, y * 1.7)) + 0.03 * (1 - v) * noise(x * 7, y * 7)]
    }, 90, 40), { color: '#c9cde2', rough: 0.97 }))
    // Books: boards, a round back, and paper between them.
    const book = (w: number, d: number, h: number, color: string, at: Vec3, yaw: number): Part3D => {
        const band = (u: number, v: number): [number, number, number] | number => (Math.abs(v - 0.5) > 0.36 && Math.abs(v - 0.5) < 0.42 ? [2.6, 2.1, 1.2] : 1)
        const back = surface((u, v): Vec3 => { const a = -Math.PI / 2 + v * Math.PI; return [(u - 0.5) * w, -d / 2 - Math.cos(a) * 0.012, h / 2 + Math.sin(a) * (h / 2)] }, 30, 14)
        const leaves = (u: number, v: number) => 0.8 + 0.2 * Math.sin(v * 160)
        return rig3d([
            part3d(box(w, d, 0.006, 0.002), { color, rough: 0.75 }, pose3d({ at: [0, 0, 0.003] })), part3d(box(w, d, 0.006, 0.002), { color, rough: 0.75 }, pose3d({ at: [0, 0, h - 0.003] })),
            part3d(back, { color, rough: 0.7, texture: band }), part3d(box(w - 0.016, d - 0.012, h - 0.012), { color: '#e8dcc0', rough: 0.95, texture: leaves }, pose3d({ at: [0, 0.0, h / 2] })),
        ], pose3d({ at, turn: [0, 0, yaw] }))
    }
    const top = 0.451
    parts.push(book(0.26, 0.19, 0.05, '#4a2320', [0.03, 0.0, top], 0.06), book(0.25, 0.175, 0.036, '#22384a', [0.035, -0.005, top + 0.05], -0.05), book(0.22, 0.16, 0.044, '#3c4426', [0.02, 0.0, top + 0.086], 0.12), book(0.2, 0.14, 0.024, '#6a4a26', [0.03, 0.005, top + 0.13], -0.1))
    const leather = { color: '#3a2012', rough: 0.5 }, high = 0.158
    for (const x of [-0.035, 0.085]) parts.push(part3d(tube([[x, -0.105, top - 0.002], [x, -0.108, top + 0.05], [x, -0.1, top + 0.09], [x, -0.086, top + high - 0.006], [x, -0.076, top + high + 0.003], [x, 0, top + high + 0.006], [x, 0.08, top + high + 0.003], [x, 0.1, top + 0.08], [x, 0.104, top]], 0.013, { flat: 0.2, sides: 10 }), leather))
    parts.push(part3d(tube([[-0.035, -0.02, top + high + 0.006], [-0.02, -0.03, top + high + 0.035], [0.025, -0.035, top + high + 0.048], [0.07, -0.03, top + high + 0.035], [0.085, -0.02, top + high + 0.006]], 0.011, { flat: 0.4, sides: 10 }), leather))
    parts.push(part3d(box(0.03, 0.006, 0.026, 0.002), { color: '#c9a860', metal: 1, rough: 0.3 }, pose3d({ at: [-0.035, -0.109, top + 0.066] })))
    // A little snow on the upper book.
    parts.push(part3d(surface((u, v): Vec3 => { const k = Math.sqrt(clamp(Math.min(u, 1 - u) * 6)) * Math.sqrt(clamp(Math.min(v, 1 - v) * 6)); return [0.03 + (u - 0.5) * 0.15, 0.03 + (v - 0.5) * 0.06, top + high - 0.004 + k * 0.011 * (0.5 + noise(u * 5 + 3, v * 4))] }, 24, 12), snowy))
    return rig3d(parts)
}


/** A turn around a joint on the way from one time to another, fast in the middle. */
const swingOf = (t: number, keys: readonly (readonly [number, number])[]): number => {
    let i = 0
    while (i + 2 < keys.length && keys[i + 1]![0] <= t) i++
    const a = keys[i]!, b = keys[i + 1]!, u = clamp((t - a[0]) / (b[0] - a[0]))
    return lerp(a[1], b[1], u * u * (3 - 2 * u))
}

function blowShot(s: Stage, T: { swing: number; hit: number; home: number }): void {
    // ── 2. The stick ──
    // Two of them, from the side, with the sun behind them. Time goes slower and slower.
    const F: Vec = [Math.sin(SUN_AZ), Math.cos(SUN_AZ)], R: Vec = [F[1], -F[0]]
    const at = (d: number, x: number): Vec => [F[0] * d + R[0] * x, F[1] * d + R[1] * x]
    const cam2 = (t: number): Cam => {
        const u = clamp((t - T.swing) / (T.hit - T.swing)), push = u * u * 0.5, p = at(0.2 + push, 0.1 + u * 0.12), q = at(10, 0.1 + u * 0.12)
        return { eye: [p[0], p[1], 0.62], target: [q[0], q[1], 0.95 + u * 0.12], lens: 2550, center: [-40, 120], roll: -0.012 * u }
    }
    /** The time of the world: it comes nearly to a stop before the blow. */
    const slow = (t: number) => { const u = clamp((t - T.swing) / (T.hit - T.swing)); return u - 0.62 * u * u * u * 0.6 }
    const D = 7.4
    const DEG = Math.PI / 180
    // The one who swings. His left side is toward Wilbur, so the stick goes from his right, over the ice, to his left.
    const stickAt = (t: number) => swingOf(t, [[T.swing - 0.5, -128], [T.swing + 0.1, -150], [T.swing + 0.34, -118], [T.swing + 0.56, -8], [T.swing + 0.78, 78], [T.hit, 104], [T.hit + 0.2, 112]]) * DEG
    const swinger = (t: number): { body: Body; top: Vec3; tip: Vec3 } => {
        const a = stickAt(t), turn = clamp((a / DEG + 150) / 255), k = turn * turn * (3 - 2 * turn), dir: Vec3 = [-Math.sin(a), 0.34, -Math.cos(a)], d = unit3(dir)
        const pelvis: Vec3 = [lerp(0.1, -0.16, k), 0.02, 0.79 + SKATE_UP + 0.04 * Math.sin(k * Math.PI)], hips: Vec3 = [0.24, lerp(0.1, -0.1, k), lerp(-0.3, 0.5, k)], chest: Vec3 = [lerp(0.42, 0.26, k), lerp(0.22, -0.2, k), lerp(-0.62, 0.72, k)]
        const b = a * 0.6, up = add3(pelvis, app3(turn3(0.2, lerp(0.1, -0.08, k), 0), [0, 0.14, 0.42])), top: Vec3 = [up[0] - Math.sin(b) * 0.4, up[1] + 0.16, up[2] - Math.cos(b) * 0.4 + 0.06 + 0.11 * Math.cos(b) ** 2]
        const low = add3(top, d, 0.3)
        return {
            top, tip: add3(top, d, STICK_LONG),
            body: {
                pelvis, hips, chest, head: [0.12, lerp(0.05, -0.12, k), lerp(1.0, 1.25, k)],
                feet: [{ at: [-0.3, 0.06, ANKLE_UP + SKATE_UP], yaw: lerp(0.5, 0.8, k), pitch: 0 }, { at: [0.36, lerp(-0.02, 0.06, k), ANKLE_UP + SKATE_UP + 0.03 * k], yaw: lerp(-0.4, 0.2, k), pitch: 0.28 * k }],
                hands: [{ at: top, elbow: [-0.5, -0.9, -0.3] }, { at: low, elbow: [lerp(0.6, 0.35, k), lerp(-0.8, 0.1, k), lerp(-0.5, -1.4, k)] }],
            },
        }
    }
    const heA = at(D, -0.86)
    const a2: Figure = new Figure({ ...BOY, fine: 1.25 }, cloth('#332a24', '#24242a', '#5a4a3a', '#211c18'), (t) => swinger(t).body, () => stand([heA[0], heA[1], 0], Math.PI - SUN_AZ), [
        part3d(stickMesh, STICK, (t) => { const { top, tip } = swinger(t); return along(top, tip, [0, -1, 0]) }),
    ])
    // Wilbur comes in a glide, low, with his weight on one leg. At the end he sees it, and he starts to come up.
    const b2pos = (t: number): Vec => at(D, lerp(2.75, 1.2, Math.pow(slow(t) / slow(T.hit), 0.9)))
    const sees = (t: number) => part(t, T.hit - 0.42, T.hit + 0.02)
    const b2: Figure = new Figure({ ...BOY, fine: 1.25 }, cloth('#2c3a5c', '#4a3a2c', '#a8452f', '#2b2622'), (t): Body => {
        const u = clamp((t - T.swing) / (T.hit - T.swing)), e = sees(t), base = skater({ phase: 0.2 + u * 0.2, power: 0.85, lean: lerp(0.56, 0.5, e), arms: 'stick', blade: [0.2, 0.9, 0.07 + e * 0.04] })
        const top = base.hands[0].at, low = base.hands[1].at
        return { ...base, head: [lerp(0.02, -0.32, e), 0, 0.1 * e], chest: [base.chest[0] - 0.04 * e, 0.05, -0.1 * e], hands: [{ at: add3(top, [0, -0.02, 0.05 * e]), elbow: [-1, -0.5, -0.3] }, { at: add3(low, [0.02, -0.04, 0.1 * e]), elbow: [1, -0.6, -0.2] }] }
    }, (t) => { const p = b2pos(t); return stand([p[0], p[1], 0], Math.PI / 2 - SUN_AZ) }, [])
    b2.rig.add(part3d(stickMesh, STICK, (t) => { const j = b2.at(t).joints, d = unit3([j.wrists[1][0] - j.wrists[0][0], j.wrists[1][1] - j.wrists[0][1], j.wrists[1][2] - j.wrists[0][2]]); return along(j.wrists[0], add3(j.wrists[0], d, 1)) }))
    const two = onTheIce(cam2, [a2.rig, b2.rig], { light: { ...DUSK, sun: { from: [SUN[0] + R[0] * 0.75, SUN[1] + R[1] * 0.75, SUN[2] + 0.32], color: '#ff9c4a', strength: 4.6 }, sky: { top: '#6e78ac', horizon: '#a0707a', ground: '#4d4458', strength: 0.2 }, exposure: 0.85 }, detail: 1.7 })
    s.add(pond({ cam: cam2, swept: () => 0.7, lamp: (t) => { const p = b2pos(t); return { at: p, strength: 0.3, color: [1, 0.55, 0.16] } }, visible: (t) => (t >= T.swing && t < T.hit + 0.06 ? 1 : 0) }))
    const passes = T.swing + 0.575
    s.add(dynamic((t) => {
        if (t < T.swing || t > T.hit + 0.06) return []
        const cam = cam2(t), see = project(cam), chest = spotOf(two.body, b2.joint(t, (j) => j.chest), t), u = clamp((t - T.swing) / (T.hit - T.swing)), sun = see([SUN[0] * 900 + cam.eye[0], SUN[1] * 900 + cam.eye[1], SUN[2] * 900])
        const out: Node[] = [two.mirror.opacity(0.6), two.shade.opacity(0.36), two.body]
        // Ice that the blade of the stick takes with it.
        const chips: [number, number, number][] = [], age = slow(t) - slow(passes)
        if (age > 0) for (let i = 0; i < 170; i++) {
            const v = 1.2 + hash(i) * 3.4, e = 0.15 + hash(i + 100) * 0.9, w = (hash(i + 200) - 0.5) * 0.9, q = age * 1.25, p0 = at(D - 0.4, -0.95 + hash(i + 400) * 0.9), x = Math.cos(e) * v * q, p = see([p0[0] + R[0] * x + F[0] * w * q, p0[1] + R[1] * x + F[1] * w * q, 0.03 + Math.sin(e) * v * q - 1.6 * q * q])
            if (p) chips.push([p.x, p.y, (0.003 + 0.009 * hash(i + 300) ** 4) * p.scale])
        }
        out.push(dots(chips.filter((_, i) => i % 3 > 0), 1, '#ffd9a8', 0.8), dots(chips.filter((_, i) => i % 3 === 0), 1.2, '#fff0d8', 0.95))
        out.push(...breath(T.swing + slow(t) * 0.7, cam, () => b2.joint(t, (j) => j.head), () => [-R[0], -R[1], 0], 0.3, 0.9))
        if (chest) out.push(...spark(chest.x, chest.y, 13 + 5 * sees(t), t, 1))
        out.push(...snow(T.swing + slow(t) * 0.7, cam, 260, 0.9, { around: [cam.eye[0] + F[0] * 5, cam.eye[1] + F[1] * 5, 1.4], size: [8, 9, 3.6] }, [0.2, 0, -0.5], 4))
        out.push(...flare(sun, 1), vignette(0.95), sheet('#1a0a10', 0.18 * u))
        return out
    }))

    // ── 3. The ice, from above ──
    const PLACE: Vec = [-0.35, -0.1]
    const cam3 = (t: number): Cam => { const u = t - T.hit, rise = 4.7 + 2.5 * (1 - Math.exp(-u * 0.9)) + u * 0.22; return { eye: [0.1, -1.2, rise], target: [0.02, -0.12, 0], lens: 1500, center: [0, 0], roll: -0.1 + u * 0.045 } }
    // He lies on his side and holds his face. He slides a little, and then he does not.
    const slide = (t: number) => 1 - Math.exp(-(t - T.hit) * 4.2)
    const curl = (t: number) => part(t, T.hit + 0.15, T.hit + 1.1)
    // Face down, one arm under his face, one knee drawn up.
    const down: Figure = new Figure({ ...BOY, cap: false, fine: 1.25 }, { ...cloth('#2b3142', '#383029', '#6e3226'), hair: { color: '#17100b', rough: 0.9 } }, (t): Body => {
        const k = curl(t)
        return {
            pelvis: [0, 0, 0.97], hips: [0.06, lerp(0.1, 0.2, k), 0.12 * k], chest: [lerp(0.02, 0.16, k), lerp(-0.12, 0.1, k), 0.2], head: [lerp(0.05, 0.3, k), 0.15, -0.2],
            feet: [{ at: [lerp(-0.34, -0.26, k), lerp(-0.02, 0.02, k), 0.16], yaw: 0.7, pitch: 1.35 }, { at: [lerp(0.3, 0.34, k), lerp(0.02, 0.1, k), lerp(0.24, 0.42, k)], yaw: -0.8, pitch: 1.3, knee: [1, 0.35, 0.1] }],
            hands: [{ at: [lerp(-0.62, -0.5, k), lerp(0.06, 0.1, k), lerp(1.62, 1.78, k)], elbow: [-0.6, 0.1, -1] }, { at: [lerp(0.56, 0.1, k), lerp(0.04, 0.12, k), lerp(1.5, 1.66, k)], elbow: [1, 0.05, -0.2] }],
        }
    }, (t) => {
        // His front is down, so the way that he looks is the way to the ground, and his head is toward the crack.
        const q = slide(t), w = 2.35 - 0.55 * (1 - q), up: Vec3 = [Math.cos(w), Math.sin(w), 0], side: Vec3 = [up[1], -up[0], 0], p: Vec = [PLACE[0] + 0.62 + 0.7 * (1 - q) - 0.1, PLACE[1] - 0.62 - 0.45 * (1 - q)]
        const o: Vec3 = [p[0] - up[0] * 0.97, p[1] - up[1] * 0.97, 0.115]
        return [side[0], 0, up[0], o[0], side[1], 0, up[1], o[1], side[2], -1, up[2], o[2]]
    })
    const capMesh = merge([surface((u, v): Vec3 => { const a = u * TAU, r = Math.sin(v * Math.PI * 0.62) * 0.13; return [Math.cos(a) * r, Math.sin(a) * r * 1.12, 0.075 * Math.cos(v * Math.PI * 0.5)] }, 36, 14), pose3d({})], [surface((u, v): Vec3 => { const a = Math.PI * (0.12 + 0.76 * u); return [Math.cos(a) * (0.1 + 0.02 * v), Math.sin(a) * (0.11 + 0.11 * v), 0.014 - 0.006 * v] }, 20, 4), pose3d({})])
    const loose = (t: number, reach: number) => 1 - Math.exp(-(t - T.hit) * reach)
    const things = [
        down.rig,
        part3d(stickMesh, STICK, (t) => { const q = loose(t, 2.0); return pose3d({ at: [PLACE[0] + 0.7 + 1.1 * q, PLACE[1] + 0.35 + 0.62 * q, 0.02], turn: [0, 0, 0.6 - 5.2 * q] }) }),
        part3d(capMesh, { color: '#66584a', rough: 0.96, texture: (u: number) => 0.8 + 0.2 * Math.abs(Math.sin(u * Math.PI * 8)) }, (t) => { const q = loose(t, 2.6); return pose3d({ at: [PLACE[0] - 0.5 - 0.85 * q, PLACE[1] + 0.2 + 0.5 * q, 0.01], turn: [0, 0, 0.3 + 2.4 * q] }) }),
    ]
    const COLD = { sun: { from: SUN, color: '#e9a684', strength: 2.1 }, sky: { top: '#6474a4', horizon: '#5a5f86', ground: '#343c58', strength: 0.5 }, exposure: 0.85 }
    const lying = onTheIce(cam3, things, { shadow: 0.34, light: COLD, detail: 1.6 })
    // The others come, and stop. Of them there is only what the sun lays on the ice.
    const crowd = [[-1.7, 4.6, 0.5], [0.4, 5.2, 1.0], [2.3, 4.4, 1.4]] as const
    const still = crowd.map(([x, y, seed]) => {
        const near = (t: number) => 2.3 * Math.exp(-(t - T.hit) * 1.7)
        return new Figure({ ...BOY, fine: 0.7 }, cloth('#222222', '#222222'), (t) => skater({ phase: 0.1 + seed * 0.3, power: 0.35, lean: 0.2 + 0.06 * Math.sin(t * 0.9 + seed * 4), arms: seed === 1 ? 'stick' : 'swing' }), (t) => stand([x + 0.35 * near(t) * (seed - 1), y + near(t), 0], Math.PI + 0.2 * (seed - 1)))
    })
    const others = film3d({ ...eyes(cam3), ...COLD, exposure: 0, detail: 0.5, corners: 0 }).add(rig3d(still.map((f) => f.rig), laid(0.34)))
    const crowdShade = layer(others).blur(2.6)
    const hurt = (t: number) => 0.15 + 0.5 * part(t, T.hit, T.hit + 1.6)
    const light = (t: number) => lerp(1, 0.16, part(t, T.hit + 0.1, T.hit + 1.5)) * (0.9 + 0.1 * noise(t * 9))
    const gone = (t: number) => 1 - part(t, T.home - 0.2, T.home + 0.5)
    const heart = (t: number): Vec3 => down.joint(t, (j) => j.chest)
    s.add(pond({ cam: cam3, hurt, dust: 1, swept: (x, y) => clamp(1.15 - Math.hypot(x - PLACE[0], y - PLACE[1]) / 4.2), lamp: (t) => { const p = heart(t); return { at: [p[0], p[1]], strength: 0.62 * light(t), color: [1, lerp(0.3, 0.52, light(t)), lerp(0.1, 0.17, light(t))] } }, visible: (t) => (t > T.hit + 0.03 ? gone(t) : 0) }))
    const cracks = cracksFrom([PLACE[0] + 0.05, PLACE[1] + 0.12])
    s.add(dynamic((t) => {
        const a = gone(t)
        if (t <= T.hit + 0.03 || a < 0.01) return []
        const cam = cam3(t), see = project(cam), p = see(heart(t)), k = light(t)
        const out: Node[] = [...cracks(t - T.hit, see, a), crowdShade.opacity(0.6 * a), lying.mirror.opacity(0.18 * a), lying.shade.opacity(0.5 * a), lying.body.opacity(a)]
        if (p) out.push(...spark(p.x, p.y, 4 + 13 * k, t, a * (0.35 + 0.65 * k), mix(C.ember, C.spark, k)))
        // Splinters of ice go out from the blow.
        const bits: [number, number, number][] = [], age = t - T.hit
        for (let i = 0; i < 130; i++) { const g = hash(i + 900) * TAU, v = (0.6 + 3.6 * hash(i + 700) ** 2) * (1 - Math.exp(-age * 3.2)) / 1.6, q = see([PLACE[0] + Math.cos(g) * v, PLACE[1] + Math.sin(g) * v, 0.01]); if (q) bits.push([q.x, q.y, (0.005 + 0.013 * hash(i + 500) ** 3) * q.scale]) }
        out.push(dots(bits, 1, '#eaf1ff', 0.7 * a))
        // The snow falls away from the eye.
        const flakes: [number, number, number][] = []
        for (let i = 0; i < 150; i++) { const z = cam.eye[2] - 0.6 - ((hash(i) * 7 + t * (0.55 + 0.3 * hash(i + 9))) % Math.max(0.8, cam.eye[2] - 0.6)), q = see([(hash(i + 40) - 0.5) * 9 + Math.sin(t + i) * 0.1, (hash(i + 80) - 0.5) * 6 + Math.cos(t * 0.8 + i) * 0.1, z]); if (q) flakes.push([q.x, q.y, Math.min(9, 0.011 * q.scale)]) }
        out.push(dots(flakes.filter((f) => f[2] < 5), 1, '#e8eefc', 0.75 * a), dots(flakes.filter((f) => f[2] >= 5), 1.2, '#e8eefc', 0.28 * a))
        out.push(sheet('#0a1228', 0.2 * part(t, T.hit, T.hit + 1.4) * a), vignette(1 * a))
        return out
    }))
    s.add(dynamic((t) => {
        const a = t < T.hit ? part(t, T.hit - 0.034, T.hit - 0.005) : 1 - part(t, T.hit + 0.035, T.hit + 0.24)
        return a < 0.01 ? [] : [sheet('#ffffff', 0.98 * a)]
    }))
}

/** Cracks in clear ice: a white edge at the top, and a face that goes down into the dark. */
function cracksFrom(from: Vec) {
    interface Line { p: Vec3[]; start: number; wide: number }
    const lines: Line[] = []
    const grown = (age: number) => (age <= 0 ? 0 : 0.84 * (1 - Math.exp(-age * 6)) + 0.16 * clamp(age / 1.9)), reached = (far: number) => { let age = 0; while (age < 3 && grown(age) < far) age += 0.01; return age }
    const walk = (x: number, y: number, dir: number, long: number, start: number, wide: number, level: number, seed: number): void => {
        const p: Vec3[] = [[x, y, 0]]
        let a = dir, done = 0, n = seed * 57
        let way = dir
        while (done < long) {
            const step = (0.1 + 0.42 * hash(n++) ** 2) * (level === 0 ? 1 : 0.7)
            // Ice breaks in straight pieces, with a sharp turn between two of them.
            a = way + (hash(n++) - 0.5) * 0.75
            way += (hash(n++) - 0.5) * 0.16
            x += Math.cos(a) * step; y += Math.sin(a) * step
            done += step
            p.push([x, y, done])
            if (level < 2 && done > 0.3 && hash(n++) < (level === 0 ? 0.34 : 0.2)) walk(x, y, a + (hash(n++) < 0.5 ? -1 : 1) * (0.35 + hash(n++) * 0.5), long * (0.2 + 0.3 * hash(n++)), start + reached(done / long), wide * 0.5, level + 1, seed * 3 + p.length)
        }
        lines.push({ p, start, wide })
    }
    for (let i = 0; i < 11; i++) walk(from[0], from[1], i / 11 * TAU + (hash(i + 5) - 0.5) * 0.6, 1.3 + hash(i + 33) * 4.2, 0, 0.0075, 0, i + 1)
    // Rings that join the rays, as in glass.
    const faces = lines.filter((l) => l.wide > 0.006)
    return (age: number, see: ReturnType<typeof project>, a: number): Node[] => {
        const white: Vec[][][] = [[], [], []], face: Vec[][][] = [[], [], []], deep: Vec[][] = [], hair: Vec[][] = []
        for (const l of lines) {
            const long = l.p[l.p.length - 1]![2], u = grown(age - l.start)
            if (u <= 0) continue
            const reach = long * u, left: Vec[] = [], right: Vec[] = [], low: Vec[] = [], mid: Vec[] = [], far: number[] = []
            for (let i = 0; i < l.p.length; i++) {
                const q = l.p[i]!
                if (q[2] > reach && i > 1) break
                const n = l.p[Math.min(l.p.length - 1, i + 1)]!, o = l.p[Math.max(0, i - 1)]!, d = Math.hypot(n[0] - o[0], n[1] - o[1]) || 1, w = l.wide * Math.pow(Math.max(0, 1 - q[2] / (reach + 0.2)), 0.7) * (0.5 + 0.9 * hash(i * 7 + l.p.length)), nx = -(n[1] - o[1]) / d * w, ny = (n[0] - o[0]) / d * w
                const x = see([q[0] + nx, q[1] + ny, 0]), y = see([q[0] - nx, q[1] - ny, 0]), z = see([q[0] + (hash(i * 3 + 1) - 0.3) * 0.1 + 0.07, q[1] + 0.12 * (hash(i * 3 + 2) - 0.1), -0.22]), m = see([q[0], q[1], 0])
                if (!x || !y || !z || !m) continue
                left.push([x.x, x.y]); right.push([y.x, y.y]); low.push([z.x, z.y]); mid.push([m.x, m.y]); far.push(Math.hypot(q[0] - from[0], q[1] - from[1]))
            }
            if (left.length < 2) continue
            // Each piece has its own light: a face of ice that looks to the eye shines, and one that does not is dark.
            for (let i = 0; i + 1 < left.length; i++) {
                const g = far[i]! < 0.9 ? 0 : far[i]! < 2.2 ? 1 : 2
                white[g]!.push([left[i]!, left[i + 1]!, right[i + 1]!, right[i]!])
                if (faces.includes(l)) { face[Math.floor(hash(i * 13 + l.p.length * 7) * 3)]!.push([mid[i]!, mid[i + 1]!, low[i + 1]!, low[i]!]); if (hash(i * 5 + l.p.length) < 0.5) deep.push([mid[i]!, low[i]!]) }
            }
            if (!faces.includes(l)) hair.push(mid)
        }
        const shape = (list: Vec[][]) => new Node(list.flatMap((p) => polyPath(p, true)) as never)
        const out: Node[] = []
        for (const k of [0, 1, 2]) if (face[k]!.length) out.push(shape(face[k]!).fill(['#a9c6ee', '#cfe2fb', '#7f9fd0'][k]!, [0.2, 0.34, 0.1][k]! * a))
        if (deep.length) out.push(strokes(deep, '#eaf3ff', 1, 0.3 * a))
        if (hair.length) out.push(strokes(hair, '#dce8fb', 1, 0.3 * a))
        for (const k of [0, 1, 2]) if (white[k]!.length) out.push(shape(white[k]!).fill('#f4f9ff', [0.95, 0.66, 0.4][k]! * a))
        const m = see([from[0], from[1], 0])
        if (m) out.push(haze(m.x, m.y, 0.55 * m.scale, '#dfeaff66', a * clamp(age * 8)))
        return out
    }
}
