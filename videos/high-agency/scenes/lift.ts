// Three blades. A propeller that shakes itself apart without one of them, and flies with all three.
import { fadeOut, layer, pose3d, type Pose3D, type SceneFunction } from 'vizmatic/stage'
import { film3d, spotOf, C, TAU, Node, alpha, blow, burst, caps, clamp, dynamic, ease, easeIn, hash, haze, heart, heartBold, lens, lerp, mix, motes, part, plain, polyPath, rays, sheet, sky, spark, strokes, vignette, wide, type Vec, type Vec3 } from '../kit'
import { TAP_TEXT, goldSheet } from './current'
import { picture, project } from './ice'
import { blurred, propeller } from './propeller'

/** Pieces of metal that fly from the break, and turn. */
function shards(x: number, y: number, age: number): Node[] {
    if (age < 0 || age > 1.3) return []
    const bright: Vec[][] = [], dull: Vec[][] = []
    for (let i = 0; i < 26; i++) {
        const g = -2.4 + hash(i + 11) * 3.2, v = 260 + 900 * hash(i + 31) ** 2, s = 0.12 * Math.min(1, age / 0.3) + Math.max(0, age - 0.25), cx = x + Math.cos(g) * v * s, cy = y + Math.sin(g) * v * s + 620 * s * s, w = age * (6 + 14 * hash(i + 51)) * (i % 2 ? 1 : -1) + i, thin = Math.abs(Math.cos(age * 11 + i * 2)), size = 4 + 15 * hash(i + 71) ** 2
        const p = (a: number, r: number): Vec => [cx + Math.cos(w + a) * r * size, cy + Math.sin(w + a) * r * size * (0.2 + 0.8 * thin)]
        ;(thin > 0.6 ? bright : dull).push([p(0, 1), p(1.9, 0.7), p(2.7, 0.9), p(4.4, 0.5)])
    }
    const a = 1 - part(age, 0.8, 1.3)
    return [new Node(bright.flatMap((q) => polyPath(q, true)) as never).fill('#e9ddff', 0.95 * a), new Node(dull.flatMap((q) => polyPath(q, true)) as never).fill('#5c4a86', 0.95 * a)]
}

export const lift: SceneFunction = (s, c) => {
    const T = {
        mack: c.beats[0]!.start, three: c.cue('three skills').start, clear: c.beats[1]!.start, act: c.cue('bias').start, dare: c.cue('nerve').start,
        lose: c.cue('Lose one blade').start, shakes: c.cue('shakes itself').start, all: c.cue('But get all three').start, turning: c.cue('turning').start, fly: c.cue('fly').start, end: c.end,
    }
    const gold = goldSheet(), tap = heartBold(...TAP_TEXT)
    c.take([gold, tap], () => { gold.zIndex(20); tap.zIndex(21) })
    s.at(T.mack - 0.28, () => s.play(fadeOut(gold, { duration: 0.75 }), fadeOut(tap, { duration: 0.35, scale: 1.08 })))

    const lit = [T.clear, T.act - 0.35, T.dare - 0.4]
    // The turn of the propeller: slow, then fast enough to lose a blade, then rough without it, then fast. It is the
    // integral of the speed. The third blade points up at the moment when it breaks.
    const STEP = 1 / 240, from = c.window.from - 1
    const speed = (t: number) => {
        const slow = 0.35, wind = 8.5 * easeIn((t - T.lose + 1.7) / 1.7, 2.2), gone = t > T.lose, back = part(t, T.all - 0.75, T.all - 0.02)
        // Time holds its breath when the blade breaks.
        const rough = lerp(1.1, 11.5, part(t, T.lose + 0.3, T.lose + 1.0)) * (1 - back)
        const fast = 62 * easeIn((t - T.all - 0.25) / (T.fly - T.all - 0.2), 2.0)
        return (gone ? rough + slow * back * 0.6 : slow + wind) + fast
    }
    const turns: number[] = [0]
    for (let i = 1; i < (T.end + 2 - from) / STEP; i++) turns.push(turns[i - 1]! + speed(from + i * STEP) * STEP)
    const raw = (t: number) => { const x = clamp((t - from) / STEP, 0, turns.length - 2), i = Math.floor(x); return lerp(turns[i]!, turns[i + 1]!, x - i) }
    const angle = (t: number) => raw(t) - raw(T.lose) - Math.PI / 2 - 2 * TAU / 3

    // ── The propeller, as a thing in space ──
    const R = 412, FAR = 4.4
    const BACK = T.all + 0.4
    const rough = (t: number) => part(t, T.lose + 0.2, T.shakes) * (1 - part(t, T.all - 0.5, T.all + 0.1)), worse = (t: number) => part(t, T.shakes - 0.3, T.shakes + 1.1)
    const go = (t: number) => ease((t - T.all - 0.3) / Math.max(0.5, T.fly - T.all - 0.35)), away = (t: number) => easeIn((t - T.fly + 0.02) / 0.62, 2.2)
    // The weight of two blades pulls the hub around with the turn, and the axis goes around with it.
    const middle = (t: number): Vec => {
        const r = rough(t) * (7 + 24 * worse(t)), a = angle(t) + 1.1, j = rough(t) * (1.5 + 7 * worse(t)), hit = blow(t, T.lose, 0.35) * 16
        return [lerp(430, 0, go(t)) + Math.cos(a) * r + Math.sin(t * 173) * j + Math.sin(t * 91) * hit, 10 + Math.sin(a) * r + Math.cos(t * 157) * j + Math.cos(t * 83) * hit]
    }
    const tilt = (t: number): Pose3D => { const r = rough(t) * (0.02 + 0.075 * worse(t)), a = angle(t), k = 1 - go(t); return pose3d({ turn: [-0.1 * k + Math.sin(a) * r + 0.02 * Math.sin(t * 0.7) * k, 0, -0.36 * k + Math.cos(a) * r + 0.03 * Math.sin(t * 0.5) * k] }) }
    const all = (t: number) => part(t, T.all + 0.5, T.fly - 0.1)
    const looks = [C.clear, C.act, C.dare].map((hue, i) => ({ color: hue, on: (t: number) => part(t, lit[i]!, lit[i]! + 0.12), wave: (t: number) => (t - lit[i]!) / 0.62 * 1.4, gold: (t: number) => 0.85 * all(t) }))
    // The blade that breaks goes on along the way that it had, and it tumbles. Then it comes back.
    const thrown = (t: number): Pose3D | null => {
        if (t <= T.lose || t >= BACK) return null
        const u = t - T.lose, leaves = t < T.all - 0.2, s = leaves ? 0.28 * clamp(u / 0.34) + Math.max(0, u - 0.3) * 3.4 : 2.6 * Math.pow(1 - clamp((t - T.all + 0.35) / 0.72), 1.7)
        const seat = pose3d(tilt(t), pose3d({ turn: [0, leaves ? -Math.PI / 2 : angle(t) + 2 * TAU / 3, 0] }))
        // In the place of the blade, x is out from the hub and -z is the way that it turns.
        const flight = pose3d({ at: [s * 0.62, -s * 0.5, -s * 1.2] }), spin = pose3d(pose3d({ at: [0.62, 0, 0] }), pose3d(pose3d({ turn: [s * 3.1, s * 1.9, s * 0.8] }), pose3d({ at: [-0.62, 0, 0] })))
        return pose3d(seat, pose3d(flight, spin))
    }
    // The spinner comes off at the end of the shaking.
    const off = T.shakes + 0.62
    const cone = (t: number): Pose3D => {
        const own = pose3d({ turn: [0, angle(t), 0] })
        if (t < off || t > BACK) return own
        const s = t < T.all - 0.25 ? (t - off) * 1.9 : 2.4 * Math.pow(1 - clamp((t - T.all + 0.35) / 0.72), 1.8)
        return pose3d(pose3d({ at: [s * 0.3, -s * 1.5, s * 0.66], turn: [s * 2.3, s * 0.5, s * 1.1] }), own)
    }
    const prop = propeller(looks, angle, (t) => t > T.lose && t < BACK, cone, thrown, tilt)
    const LIGHT = {
        sun: (t: number) => { const g = all(t), a = t * 0.35; return { from: [-0.62 + 0.25 * Math.sin(a), -0.72, 0.78 + 0.2 * Math.cos(a)] as Vec3, color: mix('#eaf2ff', '#ffd9a0', g), strength: 3.4 } },
        sky: (t: number) => { const g = all(t), bad = part(t, T.lose, T.lose + 0.4) * (1 - part(t, T.all - 0.3, T.all + 0.1)); return { top: mix(mix('#c9dcff', '#ffb0a0', bad * 0.7), '#ffe2b0', g), horizon: mix(mix('#35508f', '#6a2438', bad), '#b8763c', g), ground: mix(mix('#0d1630', '#1c0812', bad), '#3a2030', g), strength: 0.75 } },
        exposure: 0.8, soft: 0.012,
    }
    const scale = (t: number) => lerp(1, 1.06, go(t))
    const camera = { eye: [0, -FAR, 0] as Vec3, target: [0, 0, 0] as Vec3, lens: (t: number) => R * FAR * scale(t), center: middle }
    const whole = film3d({ ...camera, ...LIGHT, detail: 1.7, corners: 0.7 }).add(...prop.scene)
    const behind = film3d({ ...camera, ...LIGHT, detail: 1.2, corners: 0.7 }).add(...prop.back), ahead = film3d({ ...camera, ...LIGHT, detail: 1.7, corners: 0.5 }).add(...prop.front), flying = film3d({ ...camera, ...LIGHT, detail: 1.5 }).add(prop.outer)
    /** How far the blades turn while the shutter is open. */
    const arc = (t: number) => { const w = speed(t); return Math.min(TAU * 0.98, w / 60 * lerp(0.7, 4.6, clamp((w - 12) / 34))) }
    const disc = picture((t) => {
        const a = arc(t), m = middle(t), k = scale(t), shut = a / speed(t), pose0 = tilt(t), see = project({ eye: camera.eye, target: camera.target, lens: R * FAR * k, center: m })
        return blurred(prop.blades, { eye: camera.eye, target: camera.target, lens: R * FAR * k, center: m, sun: LIGHT.sun(t), sky: LIGHT.sky(t), exposure: LIGHT.exposure, soft: LIGHT.soft }, (i, n) => t + ((i + 0.5) / n - 0.5) * shut, a, (x, z) => { const q = see([pose0[0] * x + pose0[2] * z, pose0[4] * x + pose0[6] * z, pose0[8] * x + pose0[10] * z]); return q ? [q.x, q.y] : m }, a > 0.5 ? 4 : 2, a > 0.35 ? 1 : 1.5, { x: m[0], y: m[1], r: R * k * 1.12 })
    })

    s.add(dynamic((t) => {
        const fly = part(t, T.fly - 0.1, T.fly + 0.5), bad = part(t, T.lose, T.lose + 0.4) * (1 - part(t, T.all - 0.3, T.all + 0.1))
        const top = mix(mix('#081231', '#210a1c', bad), '#142a6b', fly), low = mix(mix('#13254f', '#3a1020', bad), '#ffc068', fly)
        const out: Node[] = [sky([[0, top], [lerp(0.55, 0.4, fly), mix(mix('#0d1a3f', '#2a0d20', bad), '#6b4a8c', fly)], [0.7, mix(mix('#102045', '#320e20', bad), '#f07f55', fly)], [1, low]])]
        out.push(...motes(t, 46, 0.4 * (1 - fly), '#cfe0ff', [10, -8], 4))
        return out
    }))

    s.add(dynamic((t) => {
        const [x, y] = middle(t), z = away(t), k = scale(t) * (1 + 7 * z), a = 1 - part(t, T.fly + 0.3, T.fly + 0.58), gold = all(t)
        const out: Node[] = []
        if (a < 0.01) return out
        out.push(haze(x, y, 720 * k, '#ffb85a66', gold * a), haze(x, y, 600, '#3f6fe04d', (1 - gold) * a))
        out.push(...rays(x, y, 60, 1300, 40, t * 3, 0.5 * gold * a, C.spark, 0.7))
        const on = (i: number, r: number): Vec => { const m = pose3d(tilt(t), pose3d({ turn: [0, angle(t) + i * TAU / 3, 0] })), q = spotOf(whole, [m[0] * r, m[4] * r, m[8] * r], t); return q ? [q.x, q.y] : [x, y] }
        // A blade wakes up: the light goes from the hub to its tip.
        for (let i = 0; i < 3; i++) { const u = (t - lit[i]!) / 0.62; if (u > 0 && u < 2.2) { const q = on(i, Math.min(1, u)); out.push(haze(q[0], q[1], 260, alpha([C.clear, C.act, C.dare][i]!, 0.7), Math.sin(Math.PI * Math.min(1, u / 2.2 + 0.2)) * a)) } }
        if (arc(t) < 0.012) out.push(whole.opacity(a))
        else {
            // The picture of the disc is spread so wide that it can grow with the eye that goes through it.
            const parts = layer(behind.opacity(1 - gold), disc, ahead.opacity(1))
            out.push(z > 0 ? parts.scale(1 + 7 * z, [x, y]).opacity(a) : parts.opacity(a), flying.opacity(a))
        }
        // The moment when the metal gives way.
        if (t > T.lose - 0.02 && t < T.lose + 1.4) {
            const q = spotOf(whole, [0, 0, 0.3], T.lose + 0.0001) ?? { x, y }
            out.push(haze(q.x, q.y, 420, '#fff0d8ff', blow(t, T.lose, 0.28)), haze(q.x, q.y, 120, '#ffffffff', blow(t, T.lose, 0.2)), ...burst(q.x, q.y, t, T.lose, 190, 1250, 0.8, '#ffc27a', 5, 600, -2.8, 1.0, 1.9), ...burst(q.x, q.y, t, T.lose, 70, 700, 1.3, '#fff2dc', 71, 900, -2.4, 0.6, 1.5))
            out.push(...shards(q.x, q.y, t - T.lose))
        }
        if (rough(t) > 0.05) for (const d of [0, 0.33, 0.62, 0.95]) out.push(...burst(x + Math.cos(d * 9) * 60, y + Math.sin(d * 9) * 60, t, T.shakes + d, 70, 950, 0.8, d > 0.5 ? '#ffc27a' : '#ff8a6a', 21 + d * 20, 600, 0, TAU, 1.8))
        out.push(...spark(x, y, (12 + 22 * gold) * Math.min(k, 2.4), t, a * (0.55 + 0.45 * part(t, T.three, T.three + 1)) * (t > off && t < BACK ? 0.5 : 1)))
        // It is whole again.
        out.push(haze(x, y, 560, '#fff0d0dd', blow(t, BACK, 0.4) * a), sheet('#fff0cf', 0.9 * Math.exp(-Math.pow((t - T.fly - 0.42) / 0.2, 2))))
        return out
    }))

    // The three skills.
    const credit = [caps('after the essay', -890, -206, 28, C.spark, 'left'), heart('High Agency in 30 Minutes', -890, -118, 82, C.ink, 'left'), plain('by George Mack', -890, -34, 44, C.muted, 'left'), plain('highagency.com', -890, 30, 38, C.dim, 'left')]
    c.show(0, credit, { lead: -0.4 })
    c.hide(1, credit, { fade: 0.25, lead: 0.3 })
    const rows = [
        ['Clear thinking', 'see the problem as it really is', C.clear], ['A bias to action', 'move before it feels comfortable', C.act], ['The nerve to disagree', 'a no is where the thinking starts', C.dare],
    ] as const
    const list = rows.map(([title, under, tone], i) => {
        const y = -250 + i * 230
        return [strokes([[[-900, y - 52], [-900, y + 66]]], tone, 8, 1), wide(title, -864, y - 22, 64, C.ink, 'left'), plain(under, -862, y + 46, 38, tone, 'left')]
    })
    c.show(1, list[0]!, { lead: 0.05 })
    c.show('bias', list[1]!, { lead: 0.35 })
    c.show('nerve', list[2]!, { lead: 0.4 })
    c.on('Lose one blade', () => s.play(...list[2]!.map((n) => fadeOut(n, { duration: 0.6, shift: [90, 60] }))), 0.1)
    c.on('But get all three', () => s.play(...[...list[0]!, ...list[1]!].map((n) => fadeOut(n, { duration: 0.35, shift: [-70, 0] }))), 0.05)

    // Through the disc: clouds, speed, and the first color of the morning.
    s.add(dynamic((t) => {
        const u = t - T.fly - 0.2
        if (u < 0) return []
        const a = part(t, T.fly + 0.2, T.fly + 0.5), eye = u * 9, view = lens({ eye: [Math.sin(u * 0.6) * 0.5, eye, 1.5 + u * 0.6], target: [0, eye + 10, 2.6 + u * 0.3], focal: 900, roll: Math.sin(u * 0.8) * 0.06 })
        const out: Node[] = [haze(0, 190, 1250, '#ff9d45aa', a), haze(0, 190, 380, '#ffe6b0dd', a), ...rays(0, 190, 20, 1500, 46, t * 2, 0.42 * a, '#ffd08a', 0.7)]
        const puffs: { d: number; n: Node }[] = []
        for (let i = 0; i < 70; i++) {
            const y = eye + ((hash(i) * 60 - eye * 0.2 + 600) % 60) + 1.2, p = view((hash(i + 50) * 2 - 1) * 15, y, -1.5 + hash(i + 90) * 2.4 - (hash(i + 13) > 0.75 ? -6 : 0))
            if (!p) continue
            const r = (0.5 + hash(i + 7) * 1.1) * p.scale, near = clamp((p.depth - 1) / 4) * clamp((60 - p.depth) / 25)
            for (let b = 0; b < 4; b++) puffs.push({ d: p.depth, n: haze(p.x + (b - 1.5) * r * 0.7, p.y + Math.sin(b * 2 + i) * r * 0.14, r * (2.1 + 0.5 * hash(i * 4 + b)), mix('#ff9f7a', '#ffd9a8', hash(i + 2)) + '3a', near * a, 0.3) })
        }
        puffs.sort((m, n) => n.d - m.d)
        out.push(...puffs.map((p) => p.n))
        const lines: Vec[][] = []
        for (let i = 0; i < 110; i++) {
            const g = hash(i + 300) * TAU, r = 1.3 + hash(i + 400) * 6, y = eye + ((hash(i + 500) * 40 - u * 12 + 400) % 40) + 1, p = view(Math.cos(g) * r, y, 2.4 + Math.sin(g) * r), q = view(Math.cos(g) * r, y + 0.9, 2.4 + Math.sin(g) * r)
            if (p && q) lines.push([[p.x, p.y], [q.x, q.y]])
        }
        out.push(strokes(lines, '#ffffff', 2.4, 0.55 * a))
        out.push(...spark(0, 100 - u * 60, 22, t, a))
        return out
    }))
    const fly = heartBold('and you fly!', 0, -300, 196, C.ink).glow(20, '#1b1440')
    c.at(T.fly - c.start + 0.42, () => { s.add(fly.zIndex(6)) })
    s.add(vignette(0.6).zIndex(5))
}
