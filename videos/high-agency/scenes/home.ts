// Three years behind a window. A house at night, a room with a lamp, and the years that go by outside.
import { mesh3d, dynamic, layer, pose3d, rig3d, part3d, type Mesh3D, type Pose3D, type SceneFunction, type Part3D } from 'vizmatic/stage'
import { film3d, Node, TAU, C, alpha, clamp, ease, hash, haze, heart, lerp, linearGradient, mix, noise, part, polyPath, power, radialGradient, sheet, span, spark, strokes, vignette, type Vec, type Vec3 } from '../kit'
import { Figure, add3, dot3, len3, mixv, stand, sub3, turn3, app3, type Body, type Cloth } from './figure'
import { project, type Cam } from './ice'
import { snow } from './winter'

const { ball, box, capsule, lathe, merge, sheet: surface } = mesh3d

type Stage = Parameters<SceneFunction>[0]
type Kit = Parameters<SceneFunction>[1]

// ── The light of the room ───────────────────────────────────────────────────
const LAMP: Vec3 = [0.02, 2.62, 1.19], OWN: Vec3 = [-0.3, 1.72, 0.98]
/** The people, as balls and rods that keep the lamp from what is behind them. */
const BLOCKERS: [Vec3, Vec3, number][] = [[[-0.5, 1.78, 0.55], [-0.43, 1.78, 1.0], 0.15], [[-0.36, 1.78, 1.28], [-0.36, 1.78, 1.2], 0.1], [[-0.5, 1.78, 0.55], [-0.1, 1.78, 0.6], 0.1], [[0.44, 2.2, 0.72], [0.62, 2.2, 0.98], 0.15], [[0.66, 2.2, 1.14], [0.66, 2.2, 1.12], 0.1]]
const toRod = (p: Vec3, [a, b, r]: [Vec3, Vec3, number]) => { const d = sub3(b, a), t = clamp(dot3(sub3(p, a), d) / (dot3(d, d) || 1)); return len3(sub3(p, add3(a, d, t))) - r }
function seen(p: Vec3, light: Vec3): number {
    let k = 1
    const d = sub3(p, light), far = len3(d)
    for (let i = 1; i < 18; i++) { const u = i / 19, q = add3(light, d, u); for (const rod of BLOCKERS) k = Math.min(k, 0.5 + toRod(q, rod) / (0.1 * u * far + 0.02)) }
    return clamp(k)
}
const shine = (p: Vec3, n: Vec3, light: Vec3, soft: number) => { const d = sub3(light, p), far = len3(d) || 1; return Math.max(0, (dot3(n, d) / far + 0.12) / 1.12) / (far * far + soft) }
/** Light that a thing in the room has from the lamp and from him, kept in its texture places. */
function lit(mesh: Mesh3D, shadows = true): Mesh3D {
    const uv = new Float32Array(mesh.p.length / 3 * 2)
    for (let k = 0; k < uv.length / 2; k++) {
        const p: Vec3 = [mesh.p[k * 3]!, mesh.p[k * 3 + 1]!, mesh.p[k * 3 + 2]!], n: Vec3 = [mesh.n[k * 3]!, mesh.n[k * 3 + 1]!, mesh.n[k * 3 + 2]!]
        // A thin sheet looks to the side that the eye sees.
        const face: Vec3 = mesh.closed || dot3(n, sub3([0, -3, 1.4], p)) > 0 ? n : [-n[0], -n[1], -n[2]]
        uv[k * 2] = shine(p, face, LAMP, 0.22) * (shadows ? seen(p, LAMP) : 1) + 0.05 / (1 + len3(sub3(p, LAMP)))
        uv[k * 2 + 1] = shine(p, face, OWN, 0.1)
    }
    return { ...mesh, uv }
}
const level = { at: NaN, lamp: 1, own: 1, of: (_t: number): readonly [number, number] => [1, 1] }
/** The light in the room at a time, for the textures of that frame. */
const levelAt = (t: number) => { if (level.at !== t) { [level.lamp, level.own] = level.of(t); level.at = t } return level }
/** How a thing in the room looks: its own color in the light of the room, and nothing of the night outside. */
const inRoom = (color: string, gain = 1) => ({ color, rough: 1, glow: 1, shadow: false, texture: (u: number, v: number, t: number): [number, number, number] => { const l = levelAt(t), a = u * l.lamp * gain, b = v * l.own * gain * 0.2; return [a * 1.75 + b * 1.5 + 0.006, a * 0.98 + b * 0.8 + 0.008, a * 0.42 + b * 0.28 + 0.014] } })
const put = (mesh: Mesh3D, color: string, at: Pose3D | null = null, gain = 1): Part3D => part3d(lit(at ? merge([mesh, at]) : mesh), inRoom(color, gain))
const flat = (f: (u: number, v: number) => Vec3, nu: number, nv: number) => surface(f, nu, nv)

function room(): Part3D[] {
    const out: Part3D[] = [], BACK = 3.25, SIDE = 1.75, TOP = 2.75
    // Wallpaper in stripes, a rail, and boards below it.
    const stripes = 44
    for (const odd of [0, 1]) out.push(put(merge(...Array.from({ length: stripes / 2 }, (_, i) => { const x0 = -SIDE + (i * 2 + odd) / stripes * 2 * SIDE, x1 = x0 + 2 * SIDE / stripes; return flat((u, v): Vec3 => [lerp(x0, x1, u), BACK, 0.9 + v * (TOP - 0.9)], 2, 30) })), odd ? '#a9825a' : '#8f6a47'))
    out.push(put(flat((u, v): Vec3 => [lerp(-SIDE, SIDE, u), BACK - 0.01, v * 0.9], 60, 16), '#5f4128'), put(box(2 * SIDE, 0.04, 0.06, 0.01), '#6e4c2e', pose3d({ at: [0, BACK - 0.02, 0.9] })))
    for (const x of [-SIDE, SIDE]) out.push(put(flat((u, v): Vec3 => [x, lerp(0.1, BACK, u), v * TOP], 40, 34), '#94704c'))
    out.push(put(flat((u, v): Vec3 => [lerp(-SIDE, SIDE, u), lerp(0.1, BACK, v), TOP], 30, 24), '#b09a7c'))
    for (let i = 0; i < 14; i++) out.push(put(flat((u, v): Vec3 => [lerp(-SIDE, SIDE, u), lerp(0.1 + i * 0.225, 0.1 + i * 0.225 + 0.22, v), 0], 40, 2), i % 2 ? '#543722' : '#4a2f1c'))
    out.push(put(flat((u, v): Vec3 => { const a = u * TAU; return [0.05 + Math.cos(a) * v * 1.1, 1.9 + Math.sin(a) * v * 0.85, 0.008] }, 48, 8), '#6e2f28'))
    // Shelves with the books of his father.
    const wood = '#5a3a20', sx0 = -1.12, sx1 = -0.16, sy = BACK - 0.15
    for (const z of [1.04, 1.37, 1.7, 2.03]) out.push(put(box(sx1 - sx0, 0.26, 0.028, 0.004), wood, pose3d({ at: [(sx0 + sx1) / 2, sy, z] })))
    for (const x of [sx0, sx1]) out.push(put(box(0.03, 0.27, 1.02, 0.004), wood, pose3d({ at: [x, sy, 1.53] })))
    const spines = ['#7a2e26', '#2e4636', '#33435e', '#8a6a34', '#5a2a3a', '#4a3a2a', '#73562e', '#31302e']
    for (let row = 0; row < 3; row++) {
        let x = sx0 + 0.03, n = row * 40
        while (x < sx1 - 0.06) {
            const w = 0.024 + 0.026 * hash(n + 3), h = 0.2 + 0.085 * hash(n + 5), d = 0.16 + 0.04 * hash(n + 8), lean = hash(n + 11) > 0.93 ? 0.16 : 0
            out.push(put(box(w - 0.003, d, h, 0.004), spines[Math.floor(hash(n + 1) * 8)]!, pose3d({ at: [x + w / 2 + lean * 0.12, sy + 0.0, 1.056 + row * 0.33 + h / 2], turn: [0, lean, 0] })))
            if (hash(n + 2) > 0.45) out.push(put(box(w - 0.001, 0.003, 0.008), '#d2ae62', pose3d({ at: [x + w / 2, sy - d / 2, 1.056 + row * 0.33 + h * 0.8] })))
            x += w + 0.001 + lean * 0.5; n++
        }
    }
    // A picture on the wall, and a clock that does not say a time that a viewer can read.
    out.push(put(box(0.42, 0.03, 0.34, 0.012), '#6b4a22', pose3d({ at: [0.62, BACK - 0.03, 1.78] })), put(box(0.34, 0.034, 0.26), '#3a4038', pose3d({ at: [0.62, BACK - 0.032, 1.78] })))
    // The bed: posts, a board, a mattress, a quilt over her legs, and pillows.
    const post = (x: number, y: number, h: number) => put(merge([lathe([[0, 0], [0.032, 0], [0.026, 0.1], [0.034, h * 0.5], [0.024, h * 0.6], [0.032, h * 0.92], [0.02, h * 0.94], [0.034, h * 0.98], [0, h + 0.02]], { sides: 16 }), pose3d({ at: [x, y, 0] })]), '#4d2f18')
    out.push(post(0.98, 1.92, 1.22), post(0.98, 2.62, 1.22), post(-0.22, 1.92, 0.8), post(-0.22, 2.62, 0.8))
    out.push(put(box(0.035, 0.68, 0.5, 0.01), '#55351c', pose3d({ at: [0.98, 2.27, 0.86] })), put(box(0.03, 0.68, 0.24, 0.01), '#55351c', pose3d({ at: [-0.22, 2.27, 0.56] })), put(box(1.18, 0.7, 0.14, 0.04), '#cdbfa2', pose3d({ at: [0.38, 2.27, 0.48] })))
    const quilt = flat((u, v): Vec3 => {
        const x = lerp(-0.2, 0.61, u), y = lerp(1.9, 2.64, v), leg = Math.exp(-Math.pow((y - 2.2) / 0.16, 2)) * 0.105 * clamp((x + 0.16) * 6) * (0.8 + 0.5 * Math.exp(-Math.pow((x - 0.05) / 0.12, 2)) + 0.95 * clamp((x - 0.16) * 4)) * Math.sqrt(clamp((0.615 - x) * 14)), edge = v < 0.1 ? -(0.1 - v) * 3.2 : 0
        return [x, y - (v < 0.1 ? (0.1 - v) * 0.2 : 0), 0.558 + 0.02 * Math.sqrt(clamp((0.615 - x) * 14)) + leg + edge + 0.008 * Math.sin(x * 34) * Math.sin(y * 34) + 0.02 * noise(x * 6, y * 6)]
    }, 60, 40)
    out.push(put(quilt, '#93705a'))
    out.push(put(merge([ball(1, { sides: 24, rings: 14 }), pose3d({ at: [0.8, 2.22, 0.86], turn: [0, 0.55, 0], scale: [0.09, 0.27, 0.21] })]), '#ded4bd'), put(merge([ball(1, { sides: 24, rings: 14 }), pose3d({ at: [0.78, 2.22, 0.66], turn: [0, 0.9, 0], scale: [0.09, 0.27, 0.19] })]), '#d4c8ae'))
    // A table behind the bed, with the lamp.
    out.push(put(merge([lathe([[0, 0.84], [0.24, 0.84], [0.25, 0.855], [0.24, 0.87], [0, 0.87]], { sides: 36 }), pose3d({ at: [LAMP[0], LAMP[1] + 0.02, 0] })], [lathe([[0.16, 0], [0.05, 0.06], [0.035, 0.4], [0.045, 0.84]], { sides: 16 }), pose3d({ at: [LAMP[0], LAMP[1] + 0.02, 0] })]), '#4d2f18'))
    out.push(put(merge([lathe([[0.075, 0], [0.08, 0.012], [0.03, 0.04], [0.022, 0.09], [0.06, 0.12], [0.07, 0.16], [0.045, 0.2], [0.03, 0.215]], { sides: 28 }), pose3d({ at: [LAMP[0], LAMP[1], 0.87] })]), '#c79a4a'))
    // His chair: a ladder back and four legs.
    const c0: Vec3 = [-0.53, 1.78, 0]
    const rod = (a: Vec3, b: Vec3, r = 0.017) => capsule(add3(c0, a), add3(c0, b), r, r, { sides: 10, rings: 3 })
    out.push(put(merge(rod([-0.2, -0.19, 0], [-0.21, -0.19, 0.46]), rod([-0.2, 0.19, 0], [-0.21, 0.19, 0.46]), rod([0.2, -0.2, 0], [0.19, -0.2, 0.44]), rod([0.2, 0.2, 0], [0.19, 0.2, 0.44]), rod([-0.21, -0.19, 0.44], [-0.29, -0.19, 1.04]), rod([-0.21, 0.19, 0.44], [-0.29, 0.19, 1.04]), ...[0.66, 0.8, 0.95].map((z) => rod([-0.235 - (z - 0.6) * 0.12, -0.19, z], [-0.235 - (z - 0.6) * 0.12, 0.19, z], 0.02))), '#4a2d17'), put(box(0.44, 0.42, 0.03, 0.012), '#5a3a20', pose3d({ at: [c0[0] - 0.01, c0[1], 0.45] })))
    // Curtains on both sides, with the lamp behind them.
    for (const q of [-1, 1]) out.push(part3d(lit(flat((u, v): Vec3 => { const tie = Math.exp(-Math.pow((v - 0.36) / 0.2, 2)), w = lerp(0.34, 0.13, tie) * (v < 0.36 ? 0.7 + 0.3 * (1 - tie) : 1), x = q * (0.76 - u * w); return [x, 0.2 + 0.03 * Math.sin(u * 34 + v * 2) * (1 - 0.5 * tie), lerp(0.55, 2.35, v)] }, 60, 40)), { ...inRoom('#e8d3a8'), texture: (u: number, _v: number, t: number): [number, number, number] => { const l = levelAt(t), a = (0.04 + u * 0.5) * l.lamp, b = l.own * 0.01; return [a * 1.5 + b, a * 0.86 + b, a * 0.4 + b + 0.012] } }))
    return out
}

// ── The people ──────────────────────────────────────────────────────────────
const dress = (color: string, gain = 1) => inRoom(color, gain)
const CLOTHES: Cloth = { coat: dress('#3a3230'), sleeves: dress('#c9bda4'), trousers: dress('#332a26'), skin: dress('#a9745a'), hair: dress('#20140d'), boots: dress('#1c130e') }
const HERS: Cloth = { coat: dress('#b9ab98'), skin: dress('#b08066'), hair: dress('#5d5148'), boots: dress('#2a201a') }
const glowOn = (p: Vec3, n: Vec3): readonly [number, number] => [shine(p, n, LAMP, 0.16), shine(p, n, OWN, 0.06)]

interface Sit { lean: number; head: number; reach: number; book: number }
/** He sits and reads, or he leans to her and holds her hand. */
function sitting({ lean, head, reach, book }: Sit, t: number): Body {
    const breathe = Math.sin(t * 1.5) * 0.008, pelvis: Vec3 = [0, -0.03, 0.56], up = (v: Vec3): Vec3 => add3(add3(pelvis, [0, 0, 0.13]), app3(turn3(lean, 0, 0), v))
    const lap = (q: number): Vec3 => add3(up([q * 0.11, 0.33, 0.1]), [0, 0.02 - 0.02 * reach, 0.0 + book * 0.03])
    return {
        pelvis, hips: [0.1 + lean * 0.3, 0, 0], chest: [lean + breathe, 0, 0], head: [head, 0, 0],
        feet: [{ at: [-0.12, 0.36, 0.1], yaw: 0.12 }, { at: [0.13, 0.44, 0.1], yaw: -0.1 }],
        hands: [{ at: mixv(lap(-1), [-0.12, 0.66, 0.74], reach), elbow: [-0.7, -0.4, -0.8] }, { at: mixv(lap(1), [0.02, 0.6, 0.7], reach * 0.7), elbow: [0.7, -0.4, -0.8] }],
    }
}
const SITS: readonly (readonly [number, Sit])[] = [
    [0, { lean: 0.24, head: 0.62, reach: 0, book: 1 }], [0.9, { lean: 0.2, head: 0.52, reach: 0, book: 1 }], [1.5, { lean: 0.46, head: 0.26, reach: 0.85, book: 0 }], [2.0, { lean: 0.3, head: 0.6, reach: 0, book: 1 }],
    [2.7, { lean: 0.5, head: 0.3, reach: 1, book: 0 }], [3.3, { lean: 0.55, head: 0.4, reach: 1, book: 0 }], [3.8, { lean: 0.5, head: 0.75, reach: 0.7, book: 0 }], [4.6, { lean: 0.42, head: 0.95, reach: 0.1, book: 0 }], [9, { lean: 0.36, head: 0.8, reach: 0, book: 0 }],
]
const sitAt = (y: number): Sit => {
    let i = 0
    while (i + 2 < SITS.length && SITS[i + 1]![0] <= y) i++
    const [a, p] = SITS[i]!, [b, q] = SITS[i + 1]!, u = ease((y - a) / (b - a))
    return { lean: lerp(p.lean, q.lean, u), head: lerp(p.head, q.head, u), reach: lerp(p.reach, q.reach, u), book: lerp(p.book, q.book, u) }
}

export function home(s: Stage, c: Kit): void {
    const T = { hit: c.cue('smashes').start, home: c.beats[1]!.start, mother: c.cue('caring for').start, life: c.cue('Life is happening').start, later: c.beats[2]!.start }
    const from = T.home + 0.2, YEAR = 1.15
    /** Years since the start of 1886. They go by until the winter after she died. */
    const years = (t: number) => Math.max(0, Math.min(4, (t - from) / YEAR))
    const winter = (y: number) => Math.pow(0.5 + 0.5 * Math.cos(y * TAU), 1.7), bump = (y: number, at: number, wide: number) => { const d = Math.abs(((y - at) % 1 + 1.5) % 1 - 0.5) / wide; return d > 1 ? 0 : Math.pow(0.5 + 0.5 * Math.cos(d * Math.PI), 1) }
    const died = from + 3.52 * YEAR
    const lamp = (t: number) => { const low = part(t, died - 0.45, died + 0.4), f = 0.94 + 0.06 * noise(t * 6) - 0.2 * Math.max(0, noise(t * 13 + 7) - 0.55) * part(t, died - 1.2, died - 0.2); return f * (1 - low) }
    const own = (t: number) => lerp(0.5, 1, part(t, died, died + 1.4)) * (0.93 + 0.07 * noise(t * 5 + 3))
    level.at = NaN
    level.of = (t) => [lamp(t), own(t)]
    const go = (t: number) => Math.pow(clamp((t - T.later + 0.35) / 1.25), 2.4)
    const there = (t: number) => part(t, T.home - 0.25, T.home + 0.5) * (1 - part(t, T.later + 0.6, T.later + 0.95))
    const cam = (t: number): Cam => {
        const u = clamp((t - T.home) / (T.later - T.home)), g = go(t), e: Vec3 = [lerp(-0.34, 0.0, u), lerp(-3.75, -2.95, u), 1.5]
        return { eye: mixv(e, [-0.2, 0.95, 1.12], g), target: mixv([lerp(0.02, 0.0, u), 1.5, 1.43], [-0.36, 1.78, 1.0], Math.min(1, g * 1.6)), lens: 1680, center: [lerp(170, 0, g), lerp(-30, 0, g)], roll: 0 }
    }
    const eyes = { eye: (t: number) => cam(t).eye, target: (t: number) => cam(t).target, lens: 1680, center: (t: number) => cam(t).center ?? ([0, 0] as Vec) }

    // The room.
    const him = new Figure({ coat: 'vest', fine: 1.15 }, CLOTHES, (t) => sitting(sitAt(t < died + 1.2 ? (t - from) / YEAR : 4 + (t - died) * 0.5), t), () => stand([-0.5, 1.78, 0], -Math.PI / 2))
    him.lit = glowOn
    const her = new Figure({ coat: 'dress', hair: 'bun', fine: 1.0 }, HERS, (t): Body => ({
        pelvis: [0, 0, 0.6], hips: [-0.5, 0, 0], chest: [-0.72 + Math.sin(t * 1.2) * 0.012, 0, 0], head: [lerp(-0.35, -0.6, part(t, died - 0.6, died + 0.2)), lerp(0, 0.16, part(t, died - 0.6, died + 0.2)), 0],
        feet: [{ at: [-0.09, 0.66, 0.52], pitch: -1 }, { at: [0.09, 0.66, 0.52], pitch: -1 }], hands: [{ at: [-0.1, 0.16, 0.78], elbow: [-1, -0.6, -0.6] }, { at: [0.07, 0.24, 0.76], elbow: [1, -0.6, -0.6] }],
    }), () => stand([0.44, 2.2, 0], Math.PI / 2))
    her.lit = glowOn
    her.rig.visible = (t) => t < died + 0.5
    const roomLight = { sun: { from: [0, -1, 1] as Vec3, strength: 0 }, sky: { top: '#000000', horizon: '#000000', ground: '#000000', strength: 0 }, exposure: 0.62, corners: 0.75 }
    // Only the part of the room that the window shows is drawn, until the eye goes in.
    const inside = film3d({ ...eyes, ...roomLight, center: [0, 0], width: 740, height: 780, detail: 1.35 }), within = film3d({ ...eyes, ...roomLight, detail: 1 })
    const globe = part3d(merge([lathe([...Array.from({ length: 22 }, (_, i) => { const a = -1.25 + i / 21 * 2.45; return [Math.cos(a) * 0.1, 0.09 + Math.sin(a) * 0.092] as const }), [0.034, 0.19], [0.031, 0.27]], { sides: 48 }), pose3d({ at: [LAMP[0], LAMP[1], 1.085] })]), { color: '#ffe3b0', rough: 1, glow: 1, shadow: false, texture: (_u: number, _v: number, t: number) => { const k = levelAt(t).lamp; return [0.05 + 2.6 * k, 0.04 + 1.85 * k, 0.04 + 1.0 * k] } })
    // The book that he reads. It goes down when he needs his hands.
    const bookAt = (t: number) => him.joint(t, (j) => [(j.wrists[0][0] + j.wrists[1][0]) / 2, (j.wrists[0][1] + j.wrists[1][1]) / 2 + 0.06, (j.wrists[0][2] + j.wrists[1][2]) / 2 + 0.02])
    const sideOf = (q: number) => surface((u, v): Vec3 => [(u - 0.5) * 0.19, q * v * 0.12, 0.035 * v - 0.012 * Math.sin(v * 3)], 4, 8)
    const pages = part3d(merge(sideOf(1), sideOf(-1)), { color: '#e9dcc0', rough: 1, glow: 1, shadow: false, texture: (_u: number, _v: number, t: number) => { const l = levelAt(t), k = l.own * 0.5 + l.lamp * 0.12; return [k * 1.25, k * 0.95, k * 0.6] } }, (t) => { const p = bookAt(t); return pose3d({ at: p, turn: [0, -0.75, 0] }) })
    pages.visible = (t) => sitAt(t < died + 1.2 ? (t - from) / YEAR : 9).reach < 0.35
    const things = [...room(), globe, him.rig, her.rig, pages]
    inside.add(...things)
    within.add(...things)

    // The wall of the house.
    const W = 0.62, Z0 = 0.76, Z1 = 2.06, boards: Mesh3D[] = []
    const board = (x0: number, x1: number, z: number) => surface((u, v): Vec3 => [lerp(x0, x1, u), -0.004 - 0.02 * (1 - v), z + v * 0.128], 1, 1)
    for (let z = -0.6; z < 4; z += 0.122) {
        const cut = z + 0.12 > Z0 + 0.02 && z < Z1 + 0.1
        if (!cut) boards.push(board(-4.5, 4.5, z)); else boards.push(board(-4.5, -W - 0.08, z), board(W + 0.08, 4.5, z))
    }
    // The grain of painted wood, made one time: it is looked up for each pixel of the wall.
    const GRAIN = Float32Array.from({ length: 4096 }, (_, i) => 0.9 + 0.1 * noise((i % 512) / 3.2, Math.floor(i / 512) * 0.7))
    const grain = (u: number, v: number) => GRAIN[(((v * 7.99) | 0) << 9) + ((u * 511) | 0)]! - (v > 0.94 ? 0.12 : 0)
    const paint = { color: '#8f97a3', rough: 0.9, texture: grain }, trim = { color: '#b9bcc4', rough: 0.8 }
    const bar = (w: number, d: number, h: number, at: Vec3) => part3d(box(w, d, h, 0.008), trim, pose3d({ at }))
    const midZ = (Z0 + Z1) / 2
    const frame: Part3D[] = [
        bar(0.11, 0.07, Z1 - Z0 + 0.1, [-W - 0.055, -0.035, midZ]), bar(0.11, 0.07, Z1 - Z0 + 0.1, [W + 0.055, -0.035, midZ]), bar(2 * W + 0.34, 0.09, 0.13, [0, -0.045, Z1 + 0.06]), bar(2 * W + 0.4, 0.13, 0.04, [0, -0.065, Z1 + 0.14]), bar(2 * W + 0.34, 0.15, 0.045, [0, -0.075, Z0 - 0.02]), bar(2 * W + 0.22, 0.05, 0.16, [0, -0.02, Z0 - 0.12]),
        // Two sashes, each of two panes.
        ...[[Z0, midZ + 0.02, 0.06], [midZ - 0.02, Z1, 0.03]].flatMap(([a, b, y]) => [bar(0.045, 0.035, b! - a!, [-W + 0.022, y!, (a! + b!) / 2]), bar(0.045, 0.035, b! - a!, [W - 0.022, y!, (a! + b!) / 2]), bar(2 * W, 0.035, 0.045, [0, y!, a! + 0.022]), bar(2 * W, 0.035, 0.045, [0, y!, b! - 0.022]), bar(0.022, 0.03, b! - a!, [0, y!, (a! + b!) / 2])]),
    ]
    const shutter = (q: number): Part3D => {
        const x = q * (W + 0.3), slats = Array.from({ length: 24 }, (_, i) => [box(0.28, 0.012, 0.055), pose3d({ at: [x, -0.05, Z0 + 0.06 + i * (Z1 - Z0 - 0.08) / 23], turn: [0.7, 0, 0] })] as const)
        return rig3d([part3d(merge(...slats, [box(0.045, 0.04, Z1 - Z0 + 0.06, 0.006), pose3d({ at: [x - 0.155, -0.05, midZ] })], [box(0.045, 0.04, Z1 - Z0 + 0.06, 0.006), pose3d({ at: [x + 0.155, -0.05, midZ] })], ...[Z0 - 0.01, midZ, Z1 + 0.01].map((z) => [box(0.32, 0.04, 0.05, 0.006), pose3d({ at: [x, -0.05, z] })] as const)), { color: '#2c4038', rough: 0.85 })])
    }
    const drift = surface((u, v): Vec3 => { const k = Math.sqrt(clamp(Math.min(u, 1 - u) * 14)) * Math.sqrt(clamp((1 - v) * 3)) * (0.5 + 0.8 * noise(u * 9, 3)); return [lerp(-W - 0.16, W + 0.16, u), lerp(-0.005, -0.15, v), Z0 + 0.003 + 0.085 * k * (1 - v * 0.4)] }, 80, 14)
    const snowy = { color: '#dfe6f6', rough: 0.97 }
    const height = (t: number) => { const y = years(t); return Math.max(0.0001, winter(y)) }
    // The light outside goes around with the year.
    const tone = (y: number, hot: string, cold: string) => mix(cold, hot, 1 - winter(y))
    const day = {
        ...eyes, sun: (t: number) => { const y = years(t), a = y * TAU; return { from: [0.95 * Math.sin(a * 1 + 2.4) - 0.2, -0.75, 0.75 + 0.3 * Math.sin(a * 2)] as Vec3, color: mix(tone(y, '#f0bd84', '#8fb0ee'), '#e07a3c', bump(y, 0.8, 0.16) * 0.7), strength: lerp(0.55, 1.5, 1 - winter(y)) } },
        sky: (t: number) => { const y = years(t); return { top: mix(tone(y, '#4a5a80', '#31487e'), '#5a3a3a', bump(y, 0.8, 0.16) * 0.5), horizon: tone(y, '#56506a', '#33415f'), ground: tone(y, '#3a4438', '#46557c'), strength: 0.3 } }, exposure: 0.62, soft: 0.02,
    }
    const heaped = part3d(drift, snowy, (t) => pose3d({ at: [0, 0, Z0 * (1 - height(t))], scale: [1, 1, height(t)] }))
    const wall = film3d({ ...day, detail: 0.8, corners: 0 }).add(part3d(merge(...boards), paint), ...frame, shutter(-1), shutter(1)), sash = film3d({ ...day, detail: 1.35, corners: 0 }).add(...frame, heaped)
    const book = { inside: layer(inside).at(170, -30), within: layer(within), outside: layer(wall, sash) }
    const tree = branch()
    s.add(dynamic((t) => {
        const a = there(t)
        if (a < 0.01) return []
        const view = cam(t), see = project(view), y = years(t), w = winter(y), g = go(t), open = clamp(g * 3)
        const out: Node[] = [sheet('#05070f', a), (g > 0 ? book.within : book.inside).opacity(a)]
        // The lamp, and the light that he has of his own.
        const l = see([LAMP[0], LAMP[1], LAMP[2] + 0.01]), me = see(him.joint(t, (j) => j.chest)), k = lamp(t)
        if (l) out.push(haze(l.x, l.y, 1.5 * l.scale, '#ffae5a66', a * k), haze(l.x, l.y, 0.32 * l.scale, '#ffe2aacc', a * k))
        if (l && t > died - 0.1 && t < died + 2.2) { const q = part(t, died, died + 0.5) * (1 - part(t, died + 1.2, died + 2.2)); out.push(strokes([Array.from({ length: 24 }, (_, j) => [l.x + Math.sin(j * 0.42 - t * 3) * j * j * 0.035, l.y - 0.18 * l.scale - j * 0.018 * l.scale] as Vec)], '#cfd4e2', 2.4, 0.4 * q * a), haze(l.x, l.y - 0.4 * l.scale, 60, '#cfd4e233', q * a)) }
        if (me) out.push(...spark(me.x, me.y + 4, (5 + 5 * part(t, died, died + 1.4)) * Math.pow(me.scale / 330, 1.1), t, a * 0.95))
        // The glass: frost in the corners in winter, and a little of the sky.
        if (view.eye[1] < -0.2) {
            const pane = [[-W + 0.045, -0.011], [0.011, W - 0.045]].flatMap(([x0, x1]) => [[Z0 + 0.045, midZ - 0.025], [midZ + 0.025, Z1 - 0.045]].map(([z0, z1]) => [x0!, x1!, z0!, z1!] as const))
            for (const [x0, x1, z0, z1] of pane) {
                const p = see([x0, 0.05, z1]), q = see([x1, 0.05, z0])
                if (!p || !q) continue
                const shape = polyPath([[p.x, p.y], [q.x, p.y], [q.x, q.y], [p.x, q.y]], true)
                out.push(new Node(shape).fill(linearGradient([p.x, p.y], [q.x, q.y], [[0, alpha('#9fb6e8', 0.16)], [0.32, alpha('#9fb6e8', 0.02)], [0.5, alpha('#9fb6e8', 0)], [0.52, alpha('#b9c8ee', 0.07)], [0.62, alpha('#9fb6e8', 0)], [1, alpha('#9fb6e8', 0.04)]]), a * (1 - open)))
                out.push(...frost(p.x, p.y, q.x, q.y, w * a * (1 - open), x0 * 10 + z0))
            }
        }
        out.push(book.outside.opacity(a))
        const mid = see([0, 0, midZ])
        if (mid) out.push(haze(mid.x, mid.y + 40, 1.5 * mid.scale, '#ff9d4a55', a * (0.16 + 0.84 * k) * (1 - open)), haze(mid.x, mid.y + 0.75 * mid.scale, 0.8 * mid.scale, '#ffb56a66', a * (0.12 + 0.88 * k) * (1 - open), 0.28))
        // The seasons.
        out.push(layer(...tree(t, y, w, a * (1 - open), view)).blur(1.8))
        if (w > 0.02) out.push(...snow(t * 1.6, view, Math.round(420 * w), a * Math.min(1, w * 1.6) * (1 - open), { around: [0, -1.9, 1.4], size: [5, 3.4, 4] }, [0.22, 0.05, -0.62], 7, '#e6eefc'))
        const dark = part(t, died, died + 0.8) * 0.16
        out.push(sheet('#04060d', dark * a * (1 - open)), new Node(polyPath([[-1060, 250], [1060, 250], [1060, 640], [-1060, 640]], true)).fill(linearGradient([0, 250], [0, 560], [[0, '#04060d00'], [0.5, '#04060d99'], [1, '#04060dee']]), a * (1 - open)), vignette(1))
        const flash = part(t, T.later + 0.2, T.later + 0.72)
        if (flash > 0) out.push(haze(0, 0, 1500, '#ffd9a0ff', flash * a), sheet('#ffdca6', Math.pow(flash, 2.2) * a))
        return out
    }))
    for (let i = 0; i < 4; i++) {
        const at = from + i * YEAR, year = power(String(1886 + i), -670, 0, 92, i === 3 ? C.ink : '#c3cfee')
        s.add(dynamic((t) => { const a = span(t, at, i === 3 ? T.life - 0.1 : at + YEAR, 0.2); return a < 0.01 ? [] : [year.clone().at(-670, -20 + (1 - part(t, at, at + 0.3)) * 24).opacity(a)] }))
    }
    const life = heart('Life is happening to Wilbur.', 0, 450, 108, '#e6ecfa')
    c.showWords(life)
    c.hide(2, life, { fade: 0.3, lead: 0.2 })
}

/** Frost that grows from the corners of a pane. */
function frost(x0: number, y0: number, x1: number, y1: number, a: number, seed: number): Node[] {
    if (a < 0.02) return []
    const lines: Vec[][] = [], fine: Vec[][] = [], fill: Node[] = [], w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), pane = polyPath([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true)
    for (const [k, [cx, cy, sx, sy]] of ([[x0, y1, 1, -1], [x1, y1, -1, -1], [x0, y0, 1, 1], [x1, y0, -1, 1]] as const).entries()) {
        const big = (k < 2 ? 1 : 0.55) * (0.8 + 0.4 * hash(seed + k)), r = Math.min(w, h) * 0.62 * big
        fill.push(new Node(pane).fill(radialGradient([cx, cy], r, [[0, '#e4ecfb77'], [0.35, '#e4ecfb40'], [0.7, '#e4ecfb12'], [1, '#e4ecfb00']]), a))
        // A fern of ice: a stem that bends, with shorter and shorter arms.
        for (let i = 0; i < 7; i++) {
            let g = (i + 0.2 + 0.6 * hash(seed * 7 + i + k * 20)) / 7 * Math.PI / 2, x = cx, y = cy
            const long = (0.16 + 0.36 * hash(seed * 3 + i + k * 31)) * Math.min(w, h) * big, turn = (hash(seed + i * 3 + k) - 0.5) * 0.22, stem: Vec[] = [[x, y]]
            for (let j = 1; j <= 9; j++) {
                g += turn
                x += Math.cos(g) * sx * long / 9; y += Math.sin(g) * sy * long / 9
                stem.push([x, y])
                for (const q of [-1, 1]) { const e = g + q * 0.85, b = long * 0.24 * (1 - j / 10) * (0.6 + 0.8 * hash(seed + i * 11 + j + q)); fine.push([[x, y], [x + Math.cos(e) * sx * b, y + Math.sin(e) * sy * b]]) }
            }
            lines.push(stem)
        }
    }
    return [...fill, strokes(lines, '#f2f7ff', 1.2, 0.3 * a), strokes(fine, '#f2f7ff', 0.8, 0.26 * a)]
}

/** A branch near the eye. It has leaves in summer, loses them in fall, and holds snow in winter. */
function branch() {
    interface Twig { a: Vec3; b: Vec3; wa: number; wb: number }
    const twigs: Twig[] = [], leaves: { at: Vec3; dir: number; n: number }[] = []
    let n = 0
    const rnd = () => hash(n++ * 1.37 + 4)
    const grow = (p: Vec3, g: number, long: number, wide: number, depth: number) => {
        let q = p, a = g, w = wide
        for (let k = 0; k < 5; k++) {
            a += (rnd() - 0.5) * 0.34
            const b: Vec3 = [q[0] + Math.cos(a) * long / 5, q[1] + (rnd() - 0.5) * 0.06, q[2] + Math.sin(a) * long / 5]
            twigs.push({ a: q, b, wa: w, wb: w * 0.82 })
            if (depth >= 1) for (let j = 0; j < 2; j++) leaves.push({ at: mixv(q, b, rnd()), dir: a + (rnd() - 0.5) * 2.4, n: leaves.length })
            q = b; w *= 0.82
            if (depth < 3 && k > 0 && rnd() < 0.75) grow(q, a + (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.6), long * (0.45 + 0.2 * rnd()), w * 0.66, depth + 1)
        }
    }
    grow([1.95, -1.5, 2.42], Math.PI - 0.24, 1.25, 0.02, 0)
    grow([1.75, -1.35, 1.9], Math.PI - 0.5, 0.75, 0.014, 1)
    return (t: number, y: number, w: number, a: number, cam: Cam): Node[] => {
        if (a < 0.02) return []
        const see = project(cam), f = ((y % 1) + 1) % 1, wind = Math.sin(t * 1.7) * 0.012
        const move = (p: Vec3): Vec3 => [p[0], p[1], p[2] + (2.2 - p[0]) * wind]
        const wood: Vec[][] = [], white: Vec[][] = []
        for (const { a: p, b: q, wa, wb } of twigs) {
            const m = see(move(p)), k = see(move(q))
            if (!m || !k) continue
            const d = Math.hypot(k.x - m.x, k.y - m.y) || 1, nx = -(k.y - m.y) / d, ny = (k.x - m.x) / d, r = wa * m.scale, e = wb * k.scale
            wood.push([[m.x + nx * r, m.y + ny * r], [k.x + nx * e, k.y + ny * e], [k.x - nx * e, k.y - ny * e], [m.x - nx * r, m.y - ny * r]])
            if (w > 0.1) white.push([[m.x, m.y - r * 0.4], [k.x, k.y - e * 0.4], [k.x, k.y - e * (1 + 1.5 * w)], [m.x, m.y - r * (1 + 1.3 * w)]])
        }
        const out: Node[] = [new Node(wood.flatMap((p) => polyPath(p, true)) as never).fill('#120f16', a)]
        if (white.length) out.push(new Node(white.flatMap((p) => polyPath(p, true)) as never).fill('#c9d6f0', 0.9 * a * clamp(w * 1.6)))
        // A leaf comes in spring, turns in fall, and falls at its own day.
        const groups = new Map<string, Vec[][]>()
        for (const { at, dir, n: i } of leaves) {
            const born = 0.2 + 0.12 * hash(i + 11), dies = 0.66 + 0.14 * hash(i + 31), size = part(f, born, born + 0.12)
            if (size < 0.05 || f > dies + 0.15 || y >= 4) continue
            const fall = Math.max(0, (f - dies) / 0.15), p = move(at), m = see([p[0] - fall * 0.4 * (0.3 + hash(i)) + Math.sin(fall * 9 + i) * 0.06, p[1], p[2] - fall * fall * 1.3 - fall * 0.5])
            if (!m) continue
            const long = 0.036 * size * m.scale * (0.7 + 0.6 * hash(i + 3)), g = dir + Math.sin(t * 2 + i) * 0.12 + fall * 7 * (hash(i + 8) - 0.5), thin = fall > 0 ? Math.abs(Math.cos(fall * 8 + i)) * 0.4 + 0.1 : 0.34
            const turned = part(f, 0.56 + 0.1 * hash(i + 5), 0.7 + 0.08 * hash(i + 5)), key = `${Math.round(turned * 4)}${i % 3}`
            const px = (u: number, v: number): Vec => [m.x + (Math.cos(g) * u - Math.sin(g) * v * thin) * long, m.y - (Math.sin(g) * u + Math.cos(g) * v * thin) * long]
            const shape = [px(0, 0), px(0.25, 0.6), px(0.55, 0.75), px(0.85, 0.4), px(1.15, 0), px(0.85, -0.4), px(0.55, -0.75), px(0.25, -0.6)]
            groups.set(key, [...(groups.get(key) ?? []), shape])
        }
        for (const [key, shapes] of groups) out.push(new Node(shapes.flatMap((p) => polyPath(p, true)) as never).fill(mix(['#1f3322', '#263d23', '#1a2d20'][Number(key[1])]!, ['#8f461c', '#a3712a', '#6f2a1a'][Number(key[1])]!, Number(key[0]) / 4), a))
        return out
    }
}
