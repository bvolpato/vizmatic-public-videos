// Las Vegas, 1961: a wheel that only obeys physics, and the machine that two men built for it. The last part of the
// scene of the wall. Four shots: the wheel, the machine, the two men and the wheel at once, and the ball in its pocket.
import { mesh3d, fadeIn, layer, pose3d, rig3d, part3d, type SceneFunction, type Material3D, type Vec3 } from 'vizmatic/stage'
import { film3d, spotOf, C, Node, TAU, alpha, blow, burst, caps, circle, clamp, dynamic, ease, easeIn, easeOut, haze, hash, heart, lens, lerp, linearGradient, mix, motes, part, plain, polyPath, power, radialGradient, rect, ripple, sky, span, spark, strokes, type Vec } from '../kit'
import { cellAt, chip, computer, cord, ear, layout, pack, shoe, waist } from './gear'
import { FALL, FAVORED, ORDER, SETTLE, WIN, ballSolid, bowl, markLight, pathLight, ringEdge, ringLight, rotor, spin, strobe, tile, timeMarks, type Room } from './wheel'

const { sheet: surface, tube } = mesh3d

type Scene = Parameters<SceneFunction>[0]
type Clock = Parameters<SceneFunction>[1]
const DEG = Math.PI / 180
/** A camera that looks at a place from a side, with angles in degrees. */
const from = (target: Vec3, side: number, up: number, far: number): Vec3 => [target[0] + Math.cos(side * DEG) * Math.cos(up * DEG) * far, target[1] + Math.sin(side * DEG) * Math.cos(up * DEG) * far, target[2] + Math.sin(up * DEG) * far]

// ── The light of the room ───────────────────────────────────────────────────

const SUN: Vec3 = [-0.5, -0.12, 0.95]
const CASINO = { sun: { from: SUN, color: '#ffe9cc', strength: 2.0 }, sky: { top: '#ffe2bd', horizon: '#8a6048', ground: '#241410', strength: 0.36 }, exposure: 0.92 }
const CLOSE = { sun: { from: [-0.55, -0.6, 0.85] as Vec3, color: '#ffe9cc', strength: 1.9 }, sky: { top: '#ffe2bd', horizon: '#b08a6c', ground: '#241410', strength: 0.36 }, exposure: 0.95 }

/** The lights of the room far behind the table, out of focus. */
const GLOWS = Array.from({ length: 64 }, (_, i) => ({ x: (hash(i) - 0.5) * 22, y: 9 + hash(i + 100) * 10, z: -0.6 - hash(i + 200) * 3.6, r: 10 + Math.pow(hash(i + 300), 1.5) * 40, c: ['#ffb45e', '#ffd18a', '#ff7a3c', '#ff4d4d', '#ffc98f', '#e88bff', '#6fd6c8'][Math.floor(Math.pow(hash(i + 400), 1.25) * 7)]!, a: 0.1 + hash(i + 500) * 0.34 }))
function room2d(t: number, view: ReturnType<typeof lens>, a: number): Node[] {
    const out: Node[] = []
    for (const [i, g] of GLOWS.entries()) {
        const p = view(g.x, g.y, g.z)
        if (!p || Math.abs(p.x) > 1050 || p.y > 60 || p.y < -640) continue
        const on = a * g.a * (0.8 + 0.2 * Math.sin(t * (1 + hash(i) * 2) + i * 4))
        // The picture of a small lamp in a lens is a flat disc with a brighter edge.
        out.push(circle(g.r, { fill: radialGradient([0, 0], g.r, [[0, alpha(g.c, 0.62)], [0.8, alpha(g.c, 0.75)], [0.93, alpha(g.c, 1)], [1, alpha(g.c, 0)]]), stroke: null }).at(p.x, p.y).opacity(on).set('blend', 'screen'))
    }
    return out
}
/** A man on the other side of the table, in the dark and out of focus. */
function man(x: number, y: number, k: number, lean: number, a: number): Node {
    const p = (px: number, py: number): Vec => [x + (px + lean * (0.4 - py / 400)) * k, y + py * k]
    const shape = (pts: readonly Vec[]) => polyPath(pts.map(([px, py]) => p(px, py)), true)
    const arc = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = TAU, n = 28): Vec[] => Array.from({ length: n + 1 }, (_, i) => { const g = a0 + (a1 - a0) * i / n; return [cx + Math.cos(g) * rx, cy + Math.sin(g) * ry] as Vec })
    const body: Vec[] = [[-250, 330], [-235, 110], [-190, 30], [-80, -14], [-44, -50], [44, -50], [80, -14], [190, 30], [235, 110], [250, 330]]
    return layer(
        new Node(shape(body)).fill(linearGradient([x, y - 60 * k], [x, y + 300 * k], [[0, '#1c1416'], [0.6, '#3a241d'], [1, '#4b2c20']])),
        new Node(shape([[-40, -44], [0, 120], [40, -44]])).fill('#8d7661'), new Node(shape([[-11, -20], [-15, 110], [0, 140], [15, 110], [11, -20]])).fill('#1b0d0e'),
        new Node(shape(arc(0, -118, 66, 88))).fill(linearGradient([x, y - 205 * k], [x, y - 30 * k], [[0, '#1d100c'], [0.45, '#472a1e'], [1, '#7a4c35']])),
        new Node(shape([...arc(0, -140, 70, 76, Math.PI, TAU), [62, -124], [40, -158], [-40, -160], [-62, -124]])).fill('#120b0a'),
    ).blur(13).opacity(a)
}

export function roulette(s: Scene, c: Clock, boom: number): void {
    const W = (phrase: string) => c.cue(phrase).start
    const T = {
        year: c.beats[3]!.start, ed: W('Ed Thorpe'), saw: W('saw a ball'), ball: W('a ball, obeying'), obey: W('obeying physics'), built: c.beats[4]!.start, first: W('the first wearable'), size: W('the size of'), pack: W('cigarette pack'), worked: W('and worked'), toe: W('toe'), edge: W('Their expected edge'), expected: W('expected edge'), win: W('forty-four percent'), end: c.end,
    }
    const CUT1 = T.built + 0.14, CUT2 = T.worked - 0.06, SPLIT = T.toe + 0.44, CUT3 = T.win - 0.44
    const firstTap = T.toe + 0.03

    // ── The spins ──
    // The first one is seen to its end. In the second one, the men time one turn of the ball, with four turns to go. Its
    // end is seen a little slower than it is, and slower again when the ball is in its pocket.
    const spinA = spin(Math.PI / 4 * 5 - 2.45, 5, 1.0), leaveA = T.ball + 0.4
    const spinB = spin(Math.PI / 4 * 3 - 2.45, WIN, 1.1), TAP1 = -7.601, TAP2 = -6.084
    const secondTap = firstTap + (TAP2 - TAP1), SLOW = 0.82, rest = T.win + 0.16
    const uA = (t: number) => t - leaveA, uB = (t: number) => TAP1 + t - firstTap, uC = (t: number) => FALL + SETTLE + (t < rest ? (t - rest) * SLOW : 0.36 * (t - rest) + (SLOW - 0.36) / 2.4 * (1 - Math.exp(-2.4 * (t - rest))))
    const beforeA = (t: number) => t < CUT1, splitOn = (t: number) => t >= CUT2 && t < CUT3 + 0.01
    const ballAt = (t: number): Vec3 => (beforeA(t) ? spinA.ball(uA(t)) : t < CUT3 ? spinB.ball(uB(t)) : spinB.ball(uC(t)))
    const turnAt = (t: number) => (beforeA(t) ? spinA.turn(uA(t)) : t < CUT3 ? spinB.turn(uB(t)) : spinB.turn(uC(t)))
    const speedAt = (t: number) => { const a = ballAt(t - 0.004), b = ballAt(t + 0.004); return Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.008 / 1.8 }

    // ── The tones ──
    // Eight tones go up the scale, one for each eighth of the rotor. After the first tap they run faster. At the second
    // tap they stop, and the last one is the eighth to bet on.
    const QUICK = (secondTap - firstTap) / 8
    const tones: { at: number; step: number }[] = []
    for (let k = 1; k <= 8; k++) tones.push({ at: firstTap + (k - 1) * QUICK + 0.06, step: k - 1 })
    const stepAt = (t: number) => { let q = -1; for (const tone of tones) if (t >= tone.at) q = tone.step; return q }
    const ring = (pocket: number, middle: number) => { const d = Math.abs(((pocket - middle) % 38 + 57) % 38 - 19); return d <= 2.4 ? 1 : 0 }
    const middleOf = (step: number) => 12 + (step - 7) * 4.75
    const octant = (pocket: number, t: number): number => {
        if (t < CUT2) return 0
        if (t >= secondTap - 0.02) return FAVORED.includes(pocket) ? 0.8 + 0.2 * Math.sin(t * 5) * 0.4 + (pocket === WIN ? 0.5 * part(t, rest - 0.05, rest + 0.1) : 0) : 0
        let level = 0
        for (const tone of tones) if (t >= tone.at) level = Math.max(level, ring(pocket, middleOf(tone.step)) * 0.9 * Math.exp(-(t - tone.at) / (QUICK * 0.75)))
        return level
    }
    const favored = (t: number) => part(t, secondTap - 0.02, secondTap + 0.12)

    // ── The wheel on its table ──
    const eyeA = { target: [0, 0, 0.12] as Vec3, side: (t: number) => lerp(259, 276, ease(clamp((t - boom - 1) / (CUT1 - boom - 1)))), up: (t: number) => lerp(lerp(23, 27, clamp((t - boom - 1) / 6)), 58, part(t, T.ed + 0.45, T.ball + 0.6)), far: (t: number) => lerp(10.4, 9.5, ease(part(t, boom, T.ball))) }
    const shot = (t: number): { eye: Vec3; target: Vec3; lens: number; center: Vec } => {
        if (t < CUT1) return { eye: from(eyeA.target, eyeA.side(t), eyeA.up(t), eyeA.far(t)), target: eyeA.target, lens: lerp(2620, 2120, part(t, T.ed + 0.45, T.ball + 0.6)), center: [lerp(420, 428, part(t, T.ed, T.ball)), lerp(112, 12, part(t, T.ed + 0.5, T.ball + 0.5))] }
        if (t < CUT3) { const g = ease(part(t, SPLIT, SPLIT + 0.34)); return { eye: from([0, 0, 0.1], 50 + (t - CUT2) * 1.2, 60, 9.6), target: [0, 0, 0.1], lens: lerp(2240, 2020, g), center: [0, lerp(0, 46, g)] } }
        const u = easeOut((t - CUT3) / 3.4, 1.8)
        return { eye: from([-0.2, -0.1, 0.1], lerp(266, 275, u), lerp(43, 38, u), lerp(7.7, 6.9, u)), target: [-0.2, -0.1, 0.1], lens: 2280, center: [lerp(440, 470, u), 10] }
    }
    // In the panel the camera is on the other side of the wheel, so the lamp is too, and no glare covers the numbers.
    const sunOf = (t: number): Vec3 => (t >= CUT1 && t < CUT3 ? [0.28, 0.52, 0.95] : SUN)
    const room: Room = { eye: [0, -8, 6], time: 0 }
    let thrown: [number, number] = [0.263, 0.063]
    const eye = (t: number): Vec3 => { const q = shot(t); room.eye = q.eye; room.time = t; room.lamp = t >= CUT1 && t < CUT3 ? 0.3 : 1; const l = sunOf(t); thrown = [-l[0] / l[2] * 0.5, -l[1] / l[2] * 0.5]; return q.eye }
    room.sync = eye
    const CASINO_AT = { ...CASINO, sun: (t: number) => ({ ...CASINO.sun, from: sunOf(t) }) }
    const camera = { eye, target: (t: number) => shot(t).target, lens: (t: number) => shot(t).lens, center: (t: number) => shot(t).center }

    // The felt is soft, so a picture of fewer points is enough for it. The shadow of the wheel is painted on it.
    const shade = (x: number, y: number) => {
        const [sx, sy] = thrown, k = clamp((x * sx + y * sy) / (sx * sx + sy * sy)), d = Math.hypot(x - sx * k, y - sy * k) - 2.07
        return (1 - 0.86 * (1 - clamp(d / 0.09 + 0.5))) * (1 - 0.5 * Math.exp(-Math.max(0, Math.hypot(x, y) - 2.06) / 0.16))
    }
    const felt: Material3D = { color: '#0b412f', rough: 0.96, shadow: false, texture: (u, v, t) => { if (room.time !== t) eye(t); const x = -12 + u * 22, y = -8 + v * 11.5, d = Math.hypot(x * 0.82, y); return (0.86 + 0.28 * tile(x * 0.31, y * 0.31)) * (0.9 + 0.2 * tile(x * 2.1, y * 2.1)) * (0.016 + Math.exp(-d * d / 8.4)) * shade(x, y) } }
    const rail: Material3D = { color: '#3a1712', rough: 0.72, texture: (u, v) => { const x = -12 + v * 22; return (0.75 + 0.4 * tile(u * 2.3, v * 40)) * (0.02 + 1.1 * Math.exp(-(x - 1) * (x - 1) / 9)) } }
    const table = film3d({ ...camera, ...CASINO_AT, detail: 0.75, corners: 0.3, width: 1940, height: 1100 })
    table.add(part3d(surface((u, v): Vec3 => [-12 + u * 22, -8 + v * 11.5, 0], 22, 12), felt), part3d(tube(Array.from({ length: 23 }, (_, k) => [-12 + k, 3.75, 0.02] as Vec3), 0.36, { sides: 24 }), rail))

    const mark = spinB.leave, times = Array.from({ length: 34 }, (_, i) => -1.9 + i * 0.1).filter((u) => u < FALL - 0.02)
    const past = (u: number, t: number) => { const gone = uA(t) - u; return gone < 0 ? 0 : 1 }
    const physics = (t: number) => part(t, T.saw, T.ball + 0.1) * (t < CUT1 ? 1 : 0)
    const parts = () => [
        bowl(room), rotor(turnAt, octant), ballSolid(ballAt, speedAt),
        ringLight(turnAt, room, octant), ringEdge(turnAt, room, FAVORED[0]!, FAVORED[FAVORED.length - 1]!, (t) => (t >= CUT2 ? favored(t) : 0)),
        markLight(mark, room, (t) => (splitOn(t) ? 0.42 + 0.9 * Math.max(blow(t, firstTap, 0.5), blow(t, secondTap, 0.5)) : 0)),
        pathLight(spinA, -0.75, FALL + 0.02, room, (t) => lerp(-0.75, FALL + 0.02, ease(part(t, T.ball + 0.1, T.obey + 0.35))), (t) => physics(t) * 0.85),
        timeMarks(spinA, times.filter((u) => u < 0.45), room, (i, t) => physics(t) * past(times[i]!, t) * (0.5 + 0.8 * Math.exp(-(uA(t) - times[i]!) / 0.3))),
        strobe(spinA, times.filter((u) => u > -1.5), room, (i, t) => { const u = times.filter((q) => q > -1.5)[i]!; return physics(t) * past(u + 0.04, t) * 0.62 }),
    ]
    const wheel = film3d({ ...camera, ...CASINO_AT, detail: 2, soft: 0.05, corners: 0.75, width: 1940, height: 1100 })
    wheel.add(...parts())

    s.add(dynamic((t) => {
        const a = part(t, boom + 1.1, boom + 1.7)
        if (a < 0.01 || (t >= CUT1 && t < CUT3)) return []
        const q = shot(t), view = lens({ eye: q.eye, target: q.target, focal: q.lens, center: q.center }), out: Node[] = []
        out.push(sky([[0, '#1d0d10'], [0.35, '#2b1113'], [1, '#0a0506']], a), haze(q.center[0], -330, 900, '#b0481f66', a, 0.5))
        out.push(...room2d(t, view, a))
        if (t < CUT1) {
            const seen = part(t, T.ed - 0.35, T.ed + 0.3), both = part(t, T.ed + 0.2, T.ed + 0.8)
            const p = view(-0.75, 4.6, -0.1), r = view(1.75, 4.6, -0.1)
            if (p && seen > 0.01) out.push(man(p.x, p.y - 44, p.scale / 215, 10, seen))
            if (r && both > 0.01) out.push(man(r.x, r.y - 34, r.scale / 225, -14, both))
        }
        return out
    }))
    const shown = (t: number) => part(t, boom + 1.1, boom + 1.7)
    s.add(dynamic((t) => {
        if (shown(t) < 0.01 || (t >= CUT1 && t < CUT3)) return []
        const p = spotOf(wheel, ballAt(t), t), out: Node[] = [table.opacity(shown(t)), wheel.opacity(shown(t)), ...motes(t, 46, 0.4 * shown(t), '#ffd9a6', [6, -8], 7)]
        // The table is dark behind the words.
        out.push(rect(1000, 1120, { fill: linearGradient([-500, 0], [500, 0], [[0, '#050304fa'], [0.48, '#050304f2'], [0.72, '#050304a0'], [1, '#05030400']]), stroke: null }).at(-460, 0).opacity(shown(t)))
        // The lamp over the table, as a fall of light.
        if (t < CUT1) out.push(haze(400, -560, 900, '#ffd9a033', shown(t), 0.7))
        if (p) {
            const hot = t < CUT1 ? 0.35 + 0.5 * physics(t) : 0.3 + 0.7 * part(t, rest - 0.3, rest)
            out.push(...spark(p.x, p.y, (t < CUT1 ? lerp(5, 9, physics(t)) : 8) * (1 + blow(t, rest, 0.8)), t, shown(t) * hot))
            if (t >= CUT3) out.push(haze(p.x, p.y, 420, alpha(C.spark, 0.55), blow(t, rest, 0.9)), ...burst(p.x, p.y, t, rest, 64, 760, 0.9, C.spark, 12, 240, 0, TAU, 2), ...ripple(p.x, p.y, t, rest, 300, 0.75, C.spark, 3, 0.75))
        }
        return out
    }))

    // ── The machine, and a pack of cigarettes ──
    const desk: Room = { eye: [0, -5, 1.5], time: 0 }
    const eyeB = (t: number): Vec3 => { const u = (t - CUT1) / (CUT2 - CUT1); desk.eye = from([0.18, 0, 0.5], lerp(264, 277, ease(clamp(u))), lerp(13, 17, u), lerp(5.2, 4.7, easeOut(u, 1.6))); desk.time = t; return desk.eye }
    const counted = (i: number, t: number) => { const at = lerp(T.first - 0.1, T.size - 0.1, i / 11); return 0.1 * part(t, at, at + 0.12) + 0.75 * blow(t, at + 0.03, 0.55) }
    const arrived = (t: number) => ease(clamp((t - T.pack + 0.22) / 0.5))
    const deskCamera = { eye: eyeB, target: () => [0.18, 0, 0.5] as Vec3, lens: () => 3300, center: () => [262, 14] as Vec }
    const bench: Material3D = { color: '#3b2518', rough: 0.55, shadow: false, texture: (u, v) => { const x = -12 + u * 24, y = -4 + v * 24, d = Math.hypot((x - 0.4) * 0.8, y - 0.1); return (0.6 + 0.6 * tile(x * 0.06, y * 1.1)) * (0.86 + 0.26 * tile(x * 0.3, y * 6)) * Math.exp(-d * d / 2.6) } }
    const benchScene = film3d({ ...deskCamera, ...CLOSE, detail: 0.75, corners: 0, width: 1940, height: 1100 })
    benchScene.add(part3d(surface((u, v): Vec3 => [-12 + u * 24, -4 + v * 24, 0], 20, 20), bench))
    const boxPose = (t: number) => pose3d({ at: [-0.12, 0, 0], turn: [0, 0, 0.26] })
    const deskScene = film3d({ ...deskCamera, ...CLOSE, detail: 2, soft: 0.035, corners: 0.8, width: 1940, height: 1100 })
    const leads = cord(desk, [[0.12, 0.12, 0.86], [0.16, 0.16, 1.0], [0.3, 0.3, 0.98], [0.42, 0.42, 0.6], [0.36, 0.5, 0.1], [0.1, 0.5, 0.02], [-0.6, 0.2, 0.02], [-0.95, -0.4, 0.02], [-1.3, -1.1, 0.02], [-1.9, -1.8, 0.02]], () => [], 16, 0.0095)
    deskScene.add(
        part3d(surface((u, v): Vec3 => [-2 + u * 4.4, -1.9 + v * 3.5, 0.001], 4, 4), { color: '#000000', catcher: 0.59 }),
        computer(desk, counted, boxPose), ...leads,
        rig3d([pack(() => pose3d({ turn: [0, 0, -0.16] }))], (t) => pose3d({ at: [lerp(2.6, 0.72, arrived(t)), lerp(0.5, 0.04, arrived(t)), 0] })),
    )
    s.add(dynamic((t) => {
        if (t < CUT1 || t > CUT2 + 0.34) return []
        const out: Node[] = [sky([[0, '#000000'], [1, '#000000']]), benchScene, haze(300, -120, 1000, '#8a451f40', 1), deskScene]
        // The two are of one size: lines from the top and the foot of one to the other.
        const same = part(t, T.pack + 0.34, T.pack + 0.7)
        if (same > 0.01) for (const z of [0.885, 0.0]) {
            const a = spotOf(deskScene, [-0.44, -0.212, z], t), b = spotOf(deskScene, [1.06, -0.138, z], t)
            if (a && b) out.push(strokes([[[a.x, a.y], [lerp(a.x, b.x, same), lerp(a.y, b.y, same)]]], C.spark, 3.5, 0.9 * same, 12))
        }
        return [...out, ...motes(t, 40, 0.35, '#ffd9a6', [5, -6], 9)]
    }))

    // ── The two men and the wheel at once ──
    const gear = { time: 0, eye: [0, 0, 0] as Vec3 }
    const look = (at: (t: number) => Vec3) => (t: number): Vec3 => { gear.time = t; return (gear.eye = at(t)) }
    const press = (t: number) => Math.max(...[firstTap, secondTap].map((at) => span(t, at - 0.11, at + 0.2, 0.1, 0.14)))
    const pulse = (t: number) => [firstTap, secondTap].map((at) => ({ at: (t - at) / 0.3, power: t > at && t < at + 0.36 ? 0.75 : 0 }))
    const g = (t: number) => ease(part(t, SPLIT, SPLIT + 0.34))
    const shoeScene = film3d({ eye: look((t) => from([0.42, 0, 0.62], lerp(288, 283, clamp((t - CUT2) / 2)), 15, 6.4)), target: () => [0.42, 0, 0.62], lens: (t) => lerp(1820, 1330, g(t)), center: (t) => [lerp(-6, -22, g(t)), lerp(20, -38, g(t))], ...CLOSE, detail: 2, soft: 0.04, corners: 0.8, width: 790, height: 1080 })
    const floor: Material3D = { color: '#4a1a1c', rough: 0.95, shadow: false, texture: (u, v) => { const x = -4 + u * 9, y = -3 + v * 8, d = Math.hypot(x - 0.7, (y - 0.2) * 1.2); return (0.8 + 0.4 * tile(x * 0.9, y * 0.9)) * (0.85 + 0.3 * tile(x * 4, y * 4)) * (0.03 + Math.exp(-d * d / 3)) } }
    shoeScene.add(part3d(surface((u, v): Vec3 => [-4 + u * 9, -3 + v * 8, 0], 10, 10), floor), shoe(gear, press, pulse))
    const boxScene = film3d({ eye: look((t) => from([0, 0, 0.4], 278, 8, 4.4)), target: () => [0, 0, 0.4], lens: () => 1640, center: () => [0, 34], ...CLOSE, exposure: 1.12, detail: 2, soft: 0.03, corners: 0.8, width: 500, height: 545 })
    const step = (i: number, t: number) => Math.max(0.25 * blow(t, firstTap + 0.25, 1.5), ...tones.map((q) => (i % 8 === q.step || (i >= 8 && i - 4 === q.step) ? blow(t, q.at, 0.3) : 0)))
    boxScene.add(waist(), computer(gear, step, () => pose3d({ at: [0, 0, 0.02], turn: [0, 0, 0.0] })), ...cord(gear, [[0.18, 0.02, 0.06], [0.2, 0.02, -0.1], [0.16, 0.1, -0.35], [0.1, 0.12, -0.7], [0.12, 0.12, -1.2]], (t) => [firstTap, secondTap].map((at) => ({ at: 1 - (t - at - 0.14) / 0.22, power: t > at + 0.12 && t < at + 0.4 ? 0.75 : 0 })), 6, 0.0105))
    const heard = (t: number) => Math.max(0, ...tones.map((q) => blow(t, q.at + 0.1, 0.25)))
    const earScene = film3d({ eye: look((t) => from([0.02, 0, -0.06], 259, 4, 4.4)), target: () => [0.02, 0, -0.06], lens: () => 2080, center: () => [0, 0], sun: { from: [-0.75, -0.3, 0.75], color: '#fff0dc', strength: 1.45 }, sky: { top: '#ffe2bd', horizon: '#8a6a58', ground: '#241410', strength: 0.34 }, exposure: 0.95, detail: 2, soft: 0.04, corners: 0.8, width: 500, height: 545 })
    earScene.add(ear(gear, (t) => tones.map((q) => ({ at: 1 - (t - q.at) / 0.16, power: t > q.at && t < q.at + 0.2 ? 0.6 : 0 }))))
    const chipsDown = FAVORED.map((pocket, i) => ({ n: Number(ORDER[pocket]!), at: secondTap + 0.06 + [1, 3, 4, 0, 2][i]! * 0.085 }))
    const feltScene = film3d({ eye: look((t) => from([-1.75, 0.0, 0], 6 + (t - SPLIT) * 2, 44, 4.6)), target: () => [-1.75, 0.0, 0], lens: () => 860, center: () => [0, 8], ...CASINO, detail: 2, soft: 0.03, corners: 0.7, width: 500, height: 545 })
    const cloth: Material3D = { color: '#0b412f', rough: 0.96, shadow: false, texture: (u, v) => { const x = -6 + u * 12, y = -4 + v * 8, d = Math.hypot((x + 1.7) * 0.6, y * 0.8); return (0.86 + 0.28 * tile(x * 0.5, y * 0.5)) * (0.9 + 0.2 * tile(x * 3, y * 3)) * (0.1 + 1.0 * Math.exp(-d * d / 3.4)) } }
    feltScene.add(part3d(surface((u, v): Vec3 => [-6 + u * 12, -4 + v * 8, 0], 12, 8), cloth), layout())
    for (const d of chipsDown) {
        const one = rig3d([chip('#1c3f94')], (t) => { const k = clamp((t - d.at) / 0.16), [x, y] = cellAt(d.n); return pose3d({ at: [x + (1 - k) * 0.25, y, (1 - k * k) * 0.9], turn: [0.35 * (1 - k), 0.2 * (1 - k), d.n] }) })
        one.visible = (t) => t >= d.at && d.n < 20
        feltScene.add(one)
    }
    const panelWheel = film3d({ ...camera, ...CASINO_AT, detail: 2, soft: 0.05, corners: 0.75, width: 1150, height: 1080 })
    const panelTable = film3d({ ...camera, ...CASINO_AT, detail: 0.75, corners: 0.3, width: 1150, height: 1080 })
    panelWheel.parts.push(...wheel.parts)
    panelTable.parts.push(...table.parts)

    type Box = readonly [number, number, number, number]
    const grow = (a: Box, b: Box, k: number): Box => [0, 1, 2, 3].map((i) => lerp(a[i]!, b[i]!, k)) as unknown as Box
    const panel = (box: Box, nodes: readonly Node[], dark = 0.5): Node[] => {
        const [x0, y0, x1, y1] = box
        if (x1 - x0 < 4 || y1 - y0 < 4 || x1 < -960 || x0 > 960 || y1 < -540 || y0 > 540) return []
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0
        const cut = new Node().add(rect(w, h, { fill: '#0a0606', stroke: null }), ...nodes, rect(w, h, { fill: radialGradient([0, 0], Math.hypot(w, h) * 0.56, [[0, '#00000000'], [0.55, '#00000000'], [1, alpha('#000000', dark)]]), stroke: null })).at(cx, cy)
        cut.clipPath = polyPath([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], true)
        return [cut]
    }
    const G = 6
    const names = { left: caps('Shannon', 0, -218, 28, C.ink), right: caps('Thorp', 0, -218, 28, C.ink) }
    s.add(dynamic((t) => {
        const open = easeOut((t - CUT2) / 0.32, 3), shut = t < CUT3 ? 0 : easeIn((t - CUT3) / 0.22, 2)
        if (open <= 0 || shut >= 1) return []
        const k = g(t), out: Node[] = []
        const off = (1 - open) * 1000
        const shoeBox = grow([-962, -542, -190, 542], [-962, G, -478, 542], k), wheelBox = grow([-190 + 2 * G, -542, 962, 542], [-478 + 2 * G, -542, 478 - 2 * G, 542], k)
        const slideL = (b: Box): Box => [b[0] - off - shut * 520, b[1], b[2] - off - shut * 520, b[3]], slideR = (b: Box): Box => [b[0] + off + shut * 520, b[1], b[2] + off + shut * 520, b[3]]
        if (t < CUT3) {
            if (open >= 1) out.push(rect(1960, 1120, { fill: '#000000', stroke: null }))
            out.push(...panel(slideR([wheelBox[0] - 12, -560, wheelBox[2] + 12, 560]), [rect(3000, 1200, { fill: '#000000', stroke: null })], 0))
            out.push(...panel(slideR(wheelBox), [panelTable, panelWheel, ...overWheel(t)], 0.55))
        }
        out.push(...panel(slideL([shoeBox[0], -560, shoeBox[2] + 12, 560]), [rect(3000, 1200, { fill: '#000000', stroke: null })], 0))
        out.push(...panel(slideL(shoeBox), [haze(lerp(-190, -120, k), lerp(-240, -150, k), lerp(620, 420, k), '#a85a2c66', 1), shoeScene], 0.6))
        if (k > 0.001) {
            out.push(...panel(slideL(grow([-962, -1100, -478, -G - 560], [-962, -542, -478, -G], k)), [boxScene, ...overBox(t), rect(500, 150, { fill: linearGradient([0, -75], [0, 75], [[0, '#050304f0'], [0.5, '#050304b0'], [1, '#05030400']]), stroke: null }).at(0, -198), names.left.opacity(part(t, SPLIT + 0.2, SPLIT + 0.45))], 0.6))
            out.push(...panel(slideR(grow([1000, -560, 1500, 560], [478, -560, 962, 560], k)), [rect(1000, 1200, { fill: '#000000', stroke: null })], 0))
            out.push(...panel(slideR(grow([1000, -542, 1484, -G], [478, -542, 962, -G], k)), [earScene, ...overEar(t), names.right.opacity(part(t, SPLIT + 0.2, SPLIT + 0.45))], 0.6))
            out.push(...panel(slideR(grow([1000, G, 1484, 542], [478, G, 962, 542], clamp(k * 1.15 - 0.15))), [feltScene], 0.55))
        }
        out.push(...overAll(t, k * (1 - shut) * (t < CUT3 ? 1 : 0)))
        return out
    }))
    /** The flash at the mark when the ball goes by. */
    const overWheel = (t: number): Node[] => {
        const out: Node[] = [], p = spotOf(panelWheel, [Math.cos(mark) * 1.82, Math.sin(mark) * 1.82, 0.44], t), b = spotOf(panelWheel, ballAt(t), t)
        if (b) out.push(...spark(b.x, b.y, 4.5, t, 0.5))
        if (p) for (const at of [firstTap, secondTap]) out.push(haze(p.x, p.y, 260, alpha(C.clear, 0.75), blow(t, at, 0.4)), ...ripple(p.x, p.y, t, at, 190, 0.55, C.clear, 6, 0.85))
        return out
    }
    const overBox = (t: number): Node[] => [haze(10, 10, 300, alpha(C.spark, 0.4), 0.5 * heard(t))]
    const overEar = (t: number): Node[] => {
        const p = spotOf(earScene, [0.02, -0.09, -0.04], t), out: Node[] = []
        if (!p) return out
        out.push(haze(p.x, p.y, 150, alpha(C.spark, 0.8), 0.75 * heard(t)))
        for (const q of tones) out.push(...ripple(p.x, p.y, t, q.at + 0.06, 120, 0.4, C.spark, 4))
        return out
    }
    /** The tones go from the machine to the ear: eight steps up, and the last one stays. */
    const overAll = (t: number, a: number): Node[] => {
        if (a < 0.01) return []
        const out: Node[] = [], now = stepAt(t), done = t >= secondTap
        for (let i = 0; i < 8; i++) {
            const x = -392 + i * 112, y = -404 - i * 15, on = i <= now ? 1 : 0, hit = tones[i]!.at, last = done && i === 7
            out.push(rect(88, 15, { radius: 7.5, fill: mix('#4b3a2a', C.spark, on * (last ? 1 : 0.55 + 0.45 * blow(t, hit, 0.5))), stroke: null }).at(x, y - 8 * blow(t, hit, 0.3)).opacity(a * (on ? 1 : 0.55)))
            if (last) out.push(haze(x, y, 130, alpha(C.spark, 0.8), a))
        }
        // The spark carries each tone over the wheel.
        for (const q of tones) { const u = (t - q.at + 0.1) / 0.2; if (u > 0 && u < 1) { const x = lerp(-478, 478, u), y = -404 - (x + 392) / 112 * 15; out.push(...spark(x, y, 5, t, a * Math.sin(u * Math.PI))) } }
        return out
    }

    // ── The words ──
    const place1 = [caps('Las Vegas', -886, -352, 30, C.spark, 'left'), power('1961', -896, -232, 150, C.ink, 'left')]
    s.at(T.year - 0.15, () => { for (const n of place1) s.play(fadeIn(n, { duration: 0.3 })) })
    const who = [heart('Ed Thorp', -890, -88, 86, C.ink, 'left'), heart('Claude Shannon', -890, 10, 86, C.ink, 'left')]
    c.show('Ed Thorpe', who[0]!)
    c.show('Claude Shannon', who[1]!)
    c.hide(4, [...who, ...place1], { fade: 0.12, lead: -0.0 })
    const pc = [heart('the first', -890, -120, 80, C.ink, 'left'), heart('wearable computer', -890, -32, 80, C.ink, 'left')]
    c.show('the first wearable', pc, { lead: 0.0 })
    const size = [heart('the size of a', -890, 96, 62, C.spark, 'left'), heart('cigarette pack', -890, 168, 62, C.spark, 'left')]
    c.show('the size of a', size[0]!)
    c.show('cigarette pack', size[1]!)
    c.hide('and worked', [...pc, ...size], { fade: 0.12, lead: 0.22 })
    const toe = heart('toe', -880, 470, 96, C.ink, 'left')
    c.show('toe', toe, { lead: 0.04, fade: 0.14 })
    c.hide('forty-four percent', toe, { fade: 0.12, lead: 0.5 })
    const plus = power('+44%', -904, 24, 190, C.spark, 'left').glow(18, C.ember)
    const label = [caps('expected gain', -886, -150, 32, C.ink, 'left'), plain('on the favored eighth of the wheel', -884, 176, 40, C.muted, 'left'), plain('Thorp, 1998', -884, 232, 32, C.dim, 'left')]
    c.show('forty-four percent', [label[0]!, plus, label[1]!, label[2]!], { lead: 0.02, fade: 0.18 })
    for (const n of [...place1, ...who, ...pc, ...size, toe, plus, ...label]) n.zIndex(4)
}
