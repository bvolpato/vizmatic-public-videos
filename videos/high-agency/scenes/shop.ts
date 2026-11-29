// A bicycle shop in the morning, and birds outside of its window.
import { mesh3d, dynamic, layer, pose3d, rig3d, part3d, type Mesh3D, type Pose3D, type SceneFunction, type Part3D } from 'vizmatic/stage'
import { film3d, Node, TAU, C, alpha, clamp, ease, hash, haze, heart, heartBold, lerp, linearGradient, motes, noise, part, polyPath, rays, sheet, sky, stars, vignette, type Vec, type Vec3 } from '../kit'
import { Figure, add3, app3, mixv, stand, turn3, unit3, type Body, type Cloth } from './figure'
import { project, type Cam } from './ice'

const { box: block, capsule, lathe, loft, merge, sheet: surface, tube } = mesh3d

type Stage = Parameters<SceneFunction>[0]
type Kit = Parameters<SceneFunction>[1]

// ── Bicycles ────────────────────────────────────────────────────────────────
// They stand on z = 0 and go to +x. A wheel turns around y.
const ring = (R: number, r: number, sides = 8, n = 64) => tube(Array.from({ length: n + 1 }, (_, i): Vec3 => [Math.cos(i / n * TAU) * R, 0, Math.sin(i / n * TAU) * R]), r, { sides, caps: false })
const turnZ = pose3d({ turn: [Math.PI / 2, 0, 0] })
const spokes = (R: number, count: number) => merge(...Array.from({ length: count }, (_, i) => {
    const a = i / count * TAU, b = a + (i % 4 < 2 ? 0.55 : -0.55), y = i % 2 ? 0.03 : -0.03
    return tube([[Math.cos(b) * 0.022, y, Math.sin(b) * 0.022], [Math.cos(a) * R, 0, Math.sin(a) * R]], 0.0016, { sides: 5, caps: false })
}))
const hub = merge([lathe([[0.008, -0.055], [0.008, -0.036], [0.024, -0.034], [0.024, -0.028], [0.013, -0.022], [0.013, 0.022], [0.024, 0.028], [0.024, 0.034], [0.008, 0.036], [0.008, 0.055]], { sides: 20 }), turnZ])
const RUBBER = { color: '#1b1714', rough: 0.85 }, STEEL = { color: '#cfd3d8', rough: 0.28, metal: 1 }, ENAMEL = { color: '#16181c', rough: 0.3 }, BRASS = { color: '#c89a4e', rough: 0.3, metal: 1 }, WOODRIM = { color: '#8a5a2e', rough: 0.45 }, LEATHER = { color: '#4a2c18', rough: 0.6 }
const R = 0.34
const TIRE = ring(R - 0.018, 0.0185), RIM = ring(R - 0.042, 0.011), SPOKES = spokes(R - 0.045, 32)
const wheel = (spin: (t: number) => number, at: Vec3): Part3D => rig3d([part3d(TIRE, RUBBER), part3d(RIM, WOODRIM), part3d(SPOKES, STEEL), part3d(hub, STEEL)], (t) => pose3d({ at, turn: [0, spin(t), 0] }))
const pipe = (points: readonly Vec3[], r: number) => tube(points, r, { sides: 12 })
const FRAME = merge(
    pipe([[-0.08, 0, 0.29], [-0.215, 0, 0.83]], 0.0145), pipe([[-0.21, 0, 0.81], [0.335, 0, 0.83]], 0.013), pipe([[0.395, 0, 0.66], [-0.08, 0, 0.29]], 0.015), pipe([[0.325, 0, 0.86], [0.4, 0, 0.64]], 0.018),
    ...[-0.05, 0.05].flatMap((y) => [pipe([[-0.08, y * 0.6, 0.29], [-0.54, y, R]], 0.0085), pipe([[-0.208, y * 0.5, 0.81], [-0.54, y, R]], 0.0075), pipe([[0.4, y * 0.5, 0.65], [0.425, y * 0.9, 0.55], [0.47, y, 0.43], [0.54, y, R]], 0.0095)]),
    pipe([[0.395, -0.035, 0.655], [0.395, 0.035, 0.655]], 0.012),
)
const BARS = merge(pipe([[0.327, 0, 0.85], [0.305, 0, 0.955]], 0.011), pipe([[0.16, -0.27, 0.96], [0.24, -0.255, 0.975], [0.32, -0.16, 0.965], [0.31, -0.05, 0.955], [0.305, 0, 0.955], [0.31, 0.05, 0.955], [0.32, 0.16, 0.965], [0.24, 0.255, 0.975], [0.16, 0.27, 0.96]], 0.0105), pipe([[-0.215, 0, 0.83], [-0.235, 0, 0.91]], 0.0105))
const SADDLE = loft(Array.from({ length: 12 }, (_, i) => { const u = i / 11, w = 0.018 + 0.075 * Math.pow(1 - u, 1.6), x = -0.35 + 0.27 * u, h = 0.925 + 0.012 * Math.cos(u * 5); return Array.from({ length: 12 }, (_, k): Vec3 => { const a = k / 12 * TAU; return [x, Math.cos(a) * w, h + Math.sin(a) * 0.018] }) }))
const CHAIN = merge(ring(0.075, 0.006, 6, 40), ...[0, 1, 2, 3, 4].map((i) => [tube([[0, 0, 0], [Math.cos(i / 5 * TAU) * 0.075, 0, Math.sin(i / 5 * TAU) * 0.075]], 0.005, { sides: 5 }), pose3d({})] as const))
const bicycle = (at: Pose3D, spin: (t: number) => number = () => 0): Part3D => rig3d([
    wheel(spin, [-0.54, 0, R]), wheel(spin, [0.54, 0, R]), part3d(FRAME, ENAMEL), part3d(BARS, STEEL), part3d(SADDLE, LEATHER), part3d(CHAIN, STEEL, pose3d({ at: [-0.08, -0.045, 0.29] })),
    part3d(merge(pipe([[-0.08, -0.06, 0.29], [-0.02, -0.065, 0.14]], 0.008), pipe([[-0.08, 0.06, 0.29], [-0.14, 0.065, 0.44]], 0.008), [block(0.09, 0.07, 0.022, 0.005), pose3d({ at: [-0.02, -0.11, 0.14] })], [block(0.09, 0.07, 0.022, 0.005), pose3d({ at: [-0.14, 0.11, 0.44] })]), STEEL),
    part3d(merge(...[-1, 1].map((q) => [capsule([0, 0, 0], [0.11, 0, 0], 0.016, 0.015, { sides: 12 }), pose3d({ at: [0.11, q * 0.272, 0.957], turn: [0, 0, -q * 0.18] })] as const)), LEATHER),
], at)

// ── The shop ────────────────────────────────────────────────────────────────
const WALL = 5, LEFT = -2.1, RIGHT = 2.1, SILL = 0.95, HEAD = 2.75
function shop(spin: (t: number) => number): Part3D[] {
    const boards = (u: number, v: number) => { const k = Math.floor(u * 26), line = (u * 26) % 1; return (0.72 + 0.28 * hash(k + 3)) * (line < 0.05 ? 0.4 : 1) * (0.9 + 0.1 * Math.sin(v * 130 + hash(k) * 40 + Math.sin(v * 31) * 2)) }
    const plank = { color: '#6a4c33', rough: 0.72, texture: boards }, wallC = { color: '#5a4636', rough: 0.92 }, frame = { color: '#4a3524', rough: 0.7 }, bench = { color: '#6b4a2c', rough: 0.65, texture: (u: number, v: number) => 0.85 + 0.15 * Math.sin(v * 60 + Math.sin(u * 9) * 3) }
    const out: Part3D[] = []
    out.push(part3d(surface((u, v): Vec3 => [lerp(-3.6, 3.6, u), lerp(-3, WALL + 0.1, v), 0], 30, 30), plank))
    // The wall with the window, the other walls, and the ceiling, so that the sun comes in only where it can.
    const box = (w: number, d: number, h: number, at: Vec3, m: Parameters<typeof part3d>[1] = wallC, b = 0) => out.push(part3d(block(w, d, h, b), m, pose3d({ at })))
    box(3.6 + LEFT, 0.24, 3.4, [(-3.6 + LEFT) / 2, WALL + 0.12, 1.7]); box(3.6 - RIGHT, 0.24, 3.4, [(3.6 + RIGHT) / 2, WALL + 0.12, 1.7]); box(RIGHT - LEFT, 0.24, SILL, [0, WALL + 0.12, SILL / 2]); box(RIGHT - LEFT, 0.24, 3.4 - HEAD, [0, WALL + 0.12, (3.4 + HEAD) / 2])
    box(0.2, 9, 3.4, [-3.7, 1, 1.7]); box(0.2, 9, 3.4, [3.7, 1, 1.7]); box(7.6, 9, 0.2, [0, 1, 3.5])
    for (let i = 0; i < 6; i++) box(7.2, 0.16, 0.22, [0, -1.6 + i * 1.2, 3.28], frame, 0.02)
    for (let i = 0; i <= 5; i++) box(i % 5 === 0 ? 0.11 : i === 2 || i === 3 ? 0.05 : 0.05, 0.1, HEAD - SILL, [lerp(LEFT, RIGHT, i / 5), WALL, (SILL + HEAD) / 2], frame, 0.012)
    for (let i = 0; i <= 3; i++) box(RIGHT - LEFT + 0.1, 0.1, i % 3 === 0 ? 0.11 : 0.045, [0, WALL, lerp(SILL, HEAD, i / 3)], frame, 0.012)
    // A bench under the window: a vise, tins, tools, a lamp that is not lit.
    box(4.0, 0.62, 0.07, [0, WALL - 0.5, 0.86], bench, 0.012)
    for (const x of [-1.85, -0.6, 0.6, 1.85]) box(0.1, 0.1, 0.83, [x, WALL - 0.72, 0.41], bench, 0.01)
    box(4.0, 0.03, 0.2, [0, WALL - 0.79, 0.74], bench, 0.006)
    const iron = { color: '#4a4d52', rough: 0.5, metal: 0.7 }
    out.push(part3d(merge([block(0.12, 0.14, 0.1, 0.01), pose3d({ at: [1.3, WALL - 0.62, 0.95] })], [block(0.16, 0.04, 0.08, 0.008), pose3d({ at: [1.3, WALL - 0.72, 1.03] })], [block(0.16, 0.04, 0.08, 0.008), pose3d({ at: [1.3, WALL - 0.64, 1.03] })], [capsule([0, 0, 0], [0.22, 0, 0], 0.009, 0.009), pose3d({ at: [1.19, WALL - 0.8, 0.98] })], [capsule([0, 0, 0], [0, 0.18, 0], 0.016, 0.016), pose3d({ at: [1.3, WALL - 0.86, 0.98] })]), iron))
    const tin = (x: number, y: number, r: number, h: number, color: string) => out.push(part3d(merge([lathe([[0, 0], [r, 0], [r, h], [r * 0.86, h], [r * 0.86, h - 0.01], [0, h - 0.01]], { sides: 26 }), pose3d({ at: [x, y, 0.895] })]), { color, rough: 0.45, metal: 0.4 }))
    tin(-1.5, WALL - 0.4, 0.055, 0.13, '#6f2f22'); tin(-1.36, WALL - 0.48, 0.04, 0.1, '#8f7a3a'); tin(-1.62, WALL - 0.3, 0.07, 0.19, '#3a4a3a'); tin(0.98, WALL - 0.34, 0.05, 0.12, '#3a4456'); tin(1.7, WALL - 0.4, 0.06, 0.15, '#73562e')
    out.push(part3d(merge([lathe([[0, 0], [0.075, 0], [0.07, 0.07], [0.02, 0.1], [0.012, 0.2], [0.006, 0.22]], { sides: 24 }), pose3d({ at: [-0.95, WALL - 0.36, 0.895] })]), BRASS))
    out.push(part3d(merge(...[0, 1, 2].map((i) => [capsule([0, 0, 0], [0.2 - i * 0.03, 0, 0], 0.011, 0.008), pose3d({ at: [0.2 + i * 0.06, WALL - 0.6 - i * 0.04, 0.905], turn: [0, 0, 0.3 + i * 0.5] })] as const)), iron))
    // The stand with the wheel that he trues.
    out.push(part3d(merge(pipe([[0.52, WALL - 1.13, 0.9], [0.52, WALL - 1.13, 1.3]], 0.016), pipe([[0.52, WALL - 1.27, 0.9], [0.52, WALL - 1.27, 1.3]], 0.016), pipe([[0.52, WALL - 1.13, 0.9], [0.52, WALL - 1.27, 0.9]], 0.018), [block(0.34, 0.3, 0.05, 0.012), pose3d({ at: [0.52, WALL - 1.2, 0.87] })], pipe([[0.52, WALL - 1.2, 0.86], [0.52, WALL - 1.2, 0.04]], 0.028), [block(0.5, 0.4, 0.05, 0.012), pose3d({ at: [0.52, WALL - 1.2, 0.03] })]), iron), wheel(spin, [0.52, WALL - 1.2, 1.3]))
    // Wheels and rims on hooks.
    const hang = (x: number, y: number, z: number, yaw: number) => out.push(rig3d([wheel(() => 0.3, [0, 0, 0])], (t) => pose3d({ at: [x, y, z - R + 0.02], turn: [0.02 * Math.sin(t * 0.9 + x), 0, yaw] })), part3d(pipe([[x, y, z + 0.03], [x, y, 3.2]], 0.006), iron))
    hang(-2.55, 4.1, 2.75, 0.35); hang(-2.3, 3.5, 2.75, 0.5); hang(2.5, 3.9, 2.8, -0.45); hang(2.75, 3.2, 2.8, -0.6)
    // Frames on the wall on the right, and shelves on the left.
    out.push(rig3d([part3d(FRAME, ENAMEL)], pose3d({ at: [3.5, 3.1, 1.5], turn: [0, 0, Math.PI / 2] })), rig3d([part3d(FRAME, { color: '#5a1f1a', rough: 0.3 })], pose3d({ at: [3.5, 1.7, 1.45], turn: [0, 0, Math.PI / 2] })))
    for (const z of [1.1, 1.55, 2.0]) box(0.3, 2.2, 0.03, [-3.4, 3.1, z], bench, 0.004)
    for (let i = 0; i < 26; i++) { const z = [1.115, 1.565, 2.015][i % 3]!, h = 0.1 + 0.16 * hash(i + 5), w = 0.1 + 0.12 * hash(i + 9); box(0.2, w, h, [-3.4, 2.2 + (i / 26) * 1.9, z + h / 2], { color: ['#7a5a36', '#5c3a26', '#6a6250', '#3d4a3e'][i % 4]!, rough: 0.85 }, 0.006) }
    out.push(bicycle(pose3d({ at: [-1.95, 3.0, 0], turn: [0.06, 0, 0.5] })), bicycle(pose3d({ at: [2.0, 2.35, 0], turn: [-0.05, 0, Math.PI - 0.42] })))
    return out
}

// ── Birds ───────────────────────────────────────────────────────────────────
// A bird looks to +y. Its wing has an arm and a hand, and the hand comes later than the arm.
const TRUNK: readonly (readonly [number, number, number])[] = [[-0.27, 0.01, 0.006], [-0.2, 0.036, 0.0], [-0.1, 0.066, -0.006], [0.0, 0.078, -0.012], [0.09, 0.074, -0.01], [0.16, 0.058, 0.0], [0.21, 0.045, 0.01], [0.26, 0.043, 0.016], [0.3, 0.036, 0.018], [0.325, 0.02, 0.014], [0.345, 0.011, 0.008], [0.385, 0.0015, 0.0]]
const BIRD_BODY = loft(TRUNK.map(([y, r, z]) => Array.from({ length: 12 }, (_, k): Vec3 => { const a = -k / 12 * TAU; return [Math.cos(a) * r, y, z + Math.sin(a) * r * 0.9] })))
const TAIL = surface((u, v): Vec3 => { const a = (u - 0.5) * 0.75, r = 0.06 + v * (0.22 + 0.016 * Math.cos(u * 34)); return [Math.sin(a) * r, -0.19 - Math.cos(a) * r, 0.0] }, 24, 3)
// The arm, from the shoulder to the wrist, and the hand, with feathers that part at its tip.
const ARM = surface((u, v): Vec3 => { const x = u * 0.3, lead = 0.1 + 0.05 * Math.sin(u * Math.PI * 0.6), trail = -0.11 - 0.012 * u + 0.006 * Math.cos(u * 40); return [x, lerp(lead, trail, v), 0.028 * Math.sin(Math.PI * Math.pow(v, 0.6)) * (1 - u * 0.4)] }, 18, 6)
const HAND_PART = surface((u, v): Vec3 => { const x = -0.035 + u * 0.43, lead = 0.145 - 0.05 * u - 0.2 * u * u, trail = -0.118 + 0.02 * u, chord = Math.sqrt(1 - Math.pow(u, 3)), mid = (lead + trail) / 2 - 0.0; return [x, mid + (lead - trail) / 2 * chord * (1 - 2 * v) - (v > 0.5 ? 0.012 * Math.cos(u * 46) * u : 0), 0.02 * Math.sin(Math.PI * v) * (1 - u)] }, 26, 6)
const mirrorX = (m: Mesh3D): Mesh3D => merge([m, [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]])
const WING = { r: [ARM, HAND_PART] as const, l: [mirrorX(ARM), mirrorX(HAND_PART)] as const }
const PLUME = { color: '#3a2d44', rough: 0.9, through: 0.5 }, DOWN = { color: '#2e2438', rough: 0.9 }
function bird(place: (t: number) => Pose3D, beat: (t: number) => number): Part3D {
    const arm = (q: number, t: number) => pose3d({ at: [q * 0.045, 0.02, 0.02], turn: [0.06 * Math.cos(beat(t)), -q * (0.12 + 0.62 * Math.sin(beat(t))), 0] })
    const hand = (q: number, t: number) => pose3d({ at: [q * 0.3, 0, 0], turn: [0, q * (0.1 - 0.55 * Math.sin(beat(t) - 0.95)), -q * (0.12 + 0.3 * Math.max(0, Math.cos(beat(t))))] })
    return rig3d([
        part3d(BIRD_BODY, DOWN), part3d(TAIL, PLUME),
        rig3d([part3d(WING.r[0], PLUME), rig3d([part3d(WING.r[1], PLUME)], (t) => hand(1, t))], (t) => arm(1, t)), rig3d([part3d(WING.l[0], PLUME), rig3d([part3d(WING.l[1], PLUME)], (t) => hand(-1, t))], (t) => arm(-1, t)),
    ], place)
}

export function bicycleShop(s: Stage, c: Kit): void {
    const T = { later: c.beats[2]!.start, bicycle: c.cue('bicycle').start, question: c.cue('a question').start, birds: c.cue('Birds fly').start, start: c.beats[3]!.start }
    const CUT = T.later + 0.62
    const through = (t: number) => Math.pow(clamp((t - T.question - 0.2) / (T.birds - T.question - 0.42)), 2.1)
    const cam = (t: number): Cam => {
        const u = clamp((t - CUT) / 2.4), g = through(t), e: Vec3 = [lerp(-0.62, -0.1, ease(u)), lerp(-1.1, 0.15, u), lerp(1.36, 1.5, u)]
        return { eye: mixv(e, [0.32, WALL + 0.9, 1.75], g), target: mixv([lerp(0.0, 0.1, u), 5, 1.5], [0.42, WALL + 8, 2.0], Math.min(1, g * 1.2)), lens: 1430, center: [0, lerp(20, 60, g)] }
    }
    const here = (t: number) => t > CUT - 0.1 && cam(t).eye[1] < WALL - 0.05
    // He turns the wheel, and it runs down. Then he looks up.
    const spinAt = (t: number) => { const u = Math.max(0, t - T.bicycle + 0.25); return -(0.15 * (t - T.later) + 3.4 * (1 - Math.exp(-u * 0.75))) }
    const up = (t: number) => ease((t - T.question + 0.15) / 0.8)
    const push = (t: number) => { const u = (t - T.bicycle + 0.3) / 0.55; return u < 0 || u > 1 ? 0 : Math.sin(u * Math.PI) }
    const CLOTHES: Cloth = { coat: { color: '#3a332f', rough: 0.9 }, sleeves: { color: '#d8cdb8', rough: 0.95, through: 0.25 }, trousers: { color: '#37302b', rough: 0.95 }, skin: { color: '#a9745a', rough: 0.7 }, hair: { color: '#20140d', rough: 0.8 }, boots: { color: '#1c130e', rough: 0.5 } }
    const him = new Figure({ coat: 'vest', fine: 1.15 }, CLOTHES, (t): Body => {
        const k = up(t), b = Math.sin(t * 1.4) * 0.006, lean = lerp(0.3, 0.05, k), chest = turn3(lean, 0, lerp(-0.12, 0, k)), at = (v: Vec3): Vec3 => add3([0, 0, 1.08], app3(chest, v))
        const p = push(t)
        return {
            pelvis: [0, -0.02 - 0.06 * lean, 0.955], hips: [lean * 0.4, 0, 0], chest: [lean + b, 0, lerp(-0.12, 0.02, k)], head: [lerp(0.5, -0.24, k), 0, lerp(-0.3, 0.02, k)],
            feet: [{ at: [-0.14, -0.04, 0.1], yaw: 0.18 }, { at: [0.15, 0.1, 0.1], yaw: -0.1 }],
            hands: [{ at: mixv([0.02, 0.46, 1.06], [-0.24, 0.3, 1.0], k), elbow: [-0.8, -0.7, -0.4] }, { at: mixv([lerp(0.5, 0.4, p), 0.44, lerp(1.34, 1.14, p)] as Vec3, at([0.26, 0.2, -0.12]), k), elbow: [0.8, -0.7, -0.4] }],
        }
    }, () => stand([-0.12, WALL - 1.62, 0], -0.1))
    const light = { sun: { from: [0.2, 1, 0.58] as Vec3, color: '#ffbe7a', strength: 5.2 }, sky: { top: '#5a5488', horizon: '#c99a80', ground: '#a87a58', strength: 0.4 }, exposure: 0.85, soft: 0.025 }
    const scene = film3d({ eye: (t) => cam(t).eye, target: (t) => cam(t).target, lens: 1430, center: (t) => cam(t).center ?? ([0, 0] as Vec), ...light, detail: 1.25, corners: 0.7 }).add(...shop(spinAt), him.rig)
    const picture = layer(scene)

    // The birds come from behind, on the right, and go to the light.
    const FLOCK = Array.from({ length: 34 }, (_, i) => ({ side: (hash(i + 2) - 0.5) * 6.4, late: hash(i + 21) * 10 - 3, high: (hash(i + 41) - 0.5) * 3.4, f: 8.5 + hash(i + 61) * 3, p: hash(i + 81) * 9 }))
    const view: Cam = { eye: [0, -7, 1], target: [0.6, 8, 2.9], lens: 1200 }
    const way = (w: number): Vec3 => { const u = clamp(w / 34); return [4.4 + 1.2 * Math.sin(w * 0.16 + 0.4) + u * 5.4, -8 + w, -0.6 + 4.6 * (1 - Math.exp(-w * 0.1)) + w * 0.11] }
    const flying = FLOCK.map((b) => {
        const at = (t: number): Vec3 => { const w = way((t - T.birds + 1.5) * 4.1 - b.late), k = t * 0.5 + b.p; return [w[0] + b.side + Math.sin(k) * 0.35, w[1], w[2] + b.high + Math.sin(k * 1.4 + b.p) * 0.28] }
        const glide = (t: number) => noise(t * 0.45 + b.p * 3)
        const beat = (t: number) => t * b.f + b.p
        return bird((t) => { const p = at(t), q = at(t + 0.05), d = unit3([q[0] - p[0], q[1] - p[1], q[2] - p[2]]), n = at(t + 0.25), turn = Math.atan2(n[0] - q[0], n[1] - q[1]) - Math.atan2(d[0], d[1]); return pose3d({ at: [p[0], p[1], p[2] + 0.04 * Math.sin(beat(t) + 2)], turn: [Math.asin(clamp(d[2], -1, 1)) + 0.05, clamp(turn * 1.6, -0.5, 0.5), -Math.atan2(d[0], d[1])], scale: 1.12 }) }, (t) => (glide(t) > 0.68 ? 0.35 : beat(t)))
    })
    // Others cross far away, outside of the window of the shop.
    const others = Array.from({ length: 15 }, (_, i) => {
        const at = (t: number): Vec3 => [-21 + (t - T.question + 1.3) * 6.6 + (hash(i + 5) - 0.5) * 9, 44 + hash(i + 15) * 8, 3.4 + (t - T.question) * 0.35 + (hash(i + 25) - 0.5) * 3.2 + Math.sin(t * 0.9 + i) * 0.3]
        return bird((t) => pose3d({ at: at(t), turn: [0.06, 0.05 * Math.sin(t + i), -1.35], scale: 1.7 }), (t) => t * (8 + hash(i) * 2) + hash(i + 35) * 9)
    })
    const air = film3d({ eye: view.eye, target: view.target, lens: 1200, sun: { from: [0.16, 1, 0.1], color: '#ffb878', strength: 2.4 }, sky: { top: '#3c3266', horizon: '#6a4a72', ground: '#7a4a58', strength: 0.24 }, fog: { color: '#c07a78', from: 12, to: 130 }, exposure: 0.8, detail: 1.6, corners: 0 }).add(...flying, ...others)
    const flock = layer(air)
    s.add(dynamic((t) => {
        const a = part(t, CUT - 0.08, CUT + 0.1) * (1 - part(t, T.start - 0.35, T.start + 0.25))
        if (a < 0.01) return []
        const out: Node[] = [sky([[0, '#16265c'], [0.42, '#5f4a94'], [0.7, '#e07b62'], [1, '#ffc37a']], a), ...stars(t, 0.3 * a, 120, 12), haze(260, 380, 900, '#ffb05acc', a), haze(260, 390, 260, '#fff0cc', a), ...rays(260, 390, 30, 1400, 40, t, 0.3 * a, '#ffd9a0', 0.8, -Math.PI, 0)]
        out.push(flock.opacity(a))
        if (here(t)) {
            const v = cam(t), see = project(v), g = through(t)
            out.push(picture.opacity(a))
            // The light of the morning comes in through each pane, and the dust shows it.
            const beam: Vec[][] = []
            for (let i = 0; i < 5; i++) {
                const x0 = lerp(LEFT, RIGHT, i / 5) + 0.06, x1 = lerp(LEFT, RIGHT, (i + 1) / 5) - 0.06, k = 4.6
                const q = [see([x0, WALL, HEAD - 0.1]), see([x1, WALL, HEAD - 0.1]), see([x1 - 0.2 * k, WALL - k, HEAD - 0.1 - 0.5 * k]), see([x0 - 0.2 * k, WALL - k, HEAD - 0.1 - 0.5 * k])]
                if (q.every((p) => p)) beam.push(q.map((p) => [p!.x, p!.y] as Vec))
            }
            out.push(layer(...beam.map((b, i) => new Node(polyPath(b, true)).fill(linearGradient(b[0]!, b[3]!, [[0, alpha('#ffc98a', 0.03)], [0.3, alpha('#ffc080', 0.2)], [0.6, alpha('#ffb070', 0.1)], [1, alpha('#ffb070', 0)]]), 0.3 + 0.4 * noise(t * 0.3 + i * 3)))).blur(16).opacity(a * (1 - g)).set('blend', 'screen'))
            out.push(...motes(t, 90, 0.75 * a * (1 - g), '#ffe2b0', [7, -5], 3, 1.2))
            out.push(vignette(0.95 * (1 - g)))
        } else out.push(vignette(0.6 * a))
        out.push(sheet('#ffdca6', a * Math.max(0, 1 - part(t, CUT, CUT + 0.5))))
        return out
    }))
    const reasons = [heartBold('Birds fly.', -870, -330, 130, C.ink, 'left'), heart("So flying doesn't break\nthe laws of physics.", -870, -132, 100, C.ink, 'left'), heartBold("So why can't we?", -870, 96, 136, C.spark, 'left')]
    for (const n of reasons) c.showWords(n)
    c.hide(3, reasons, { fade: 0.25, lead: 0.35 })
}
