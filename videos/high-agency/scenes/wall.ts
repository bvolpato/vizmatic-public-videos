// Is it physics? A wall of things that people say, and a wheel that only obeys physics.
import { fadeIn, fadeOut, type SceneFunction } from 'vizmatic/stage'
import { C, TAU, Node, alpha, bend, blow, burst, clamp, dynamic, ease, easeOut, faces, glyphs, hash, haze, heartBold, lens, lerp, linearGradient, mix, motes, noise, part, polyPath, poster, quad, rays, ripple, sheet, sky, span, strokes, vignette, type Vec, type Vec3 } from '../kit'
import { brickWall, lit, made, type BrickSpot } from './bricks'
import { roulette } from './roulette'

// ── The wall ────────────────────────────────────────────────────────────────

const W = 2.0, H = 0.78, D = 0.62, ROWS = 17, COLS = 15
interface Brick { x: number; z: number; w: number; seed: number }
const WALL: (Brick & BrickSpot)[] = []
for (let r = 0; r < ROWS; r++) for (let k = 0; k <= COLS; k++) WALL.push({ x: (k - COLS / 2) * W + (r % 2 ? W / 2 : 0), z: (r - (ROWS - 1) / 2) * H, w: W, h: H, seed: r * 31 + k })
const CUBE: readonly (readonly [number, number, number])[][] = [
    [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]],
    [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]],
]
const NORMALS: readonly Vec3[] = [[0, -1, 0], [0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, 0, -1]]
type Turn = (p: Vec3) => Vec3
function spin(ax: number, ay: number, az: number): Turn {
    const [a, b, c, d, e, f] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
    return ([x, y, z]) => { const y1 = y * a - z * b, z1 = y * b + z * a, x2 = x * c + z1 * d, z2 = -x * d + z1 * c; return [x2 * e - y1 * f, x2 * f + y1 * e, z2] }
}
/** Where a piece of the wall is after the blow at `u` seconds: out and at you, and it tumbles. */
function thrown(x: number, z: number, seed: number, u: number): { at: Vec3; turn: Turn; a: number } {
    if (u <= 0) return { at: [x, 0, z], turn: (p) => p, a: 1 }
    const r = Math.hypot(x, z) + 0.4, late = Math.max(0, u - r * 0.016), v = 1 - Math.exp(-late * 1.25)
    const push = 4.5 + hash(seed + 11) * 5.5, side = 4.2 + hash(seed + 12) * 5.5
    return {
        at: [x + (x / r) * side * v + (hash(seed) - 0.5) * 2 * v, -push * v * (0.35 + 1.3 * Math.exp(-r * 0.3)), z + (z / r) * side * v + 1.4 * v - late * late * 2.6],
        turn: spin(late * (hash(seed + 1) - 0.5) * 9, late * (hash(seed + 2) - 0.5) * 9, late * (hash(seed + 3) - 0.5) * 7), a: 1 - part(u, 0.95, 1.6),
    }
}
// What is written on the wall. Each excuse has its own brick places.
const EXCUSES = [['NEVER BEEN DONE', -3.9, 2.12, 'Nobody has ever'], ['TOO LATE', 4.2, 1.92, "You're too late"], ['NOT THE TYPE', -4.1, -2.12, "You're not the type"], ["THEY'LL SAY NO", 3.9, -2.2, "They'll say no"]] as const

export const wall: SceneFunction = (s, c) => {
    const T = {
        word: c.beats[0]!.start, imp: c.cue('Impossible').start, ask: c.cue('ask one question').start, does: c.cue('Does this').start, physics0: c.cue('laws of physics').end,
        look: c.cue('Look closely').start, not: c.cue('Not one of those').start, boom: c.cue('Not one of those is physics').end, year: c.beats[3]!.start, ed: c.cue('Ed Thorpe').start, ball: c.cue('obeying physics').start,
        built: c.beats[4]!.start, toe: c.cue('with a toe').start, edge: c.cue('Their expected edge').start, win: c.cue('forty-four percent').start, end: c.end,
    }
    const said = EXCUSES.map(([, , , phrase]) => c.cue(phrase).start)
    const eye0 = (t: number): Camera3 => {
        const push = easeOut((t - T.word) / 14, 1.6), hit = blow(t, T.imp, 0.4) * 0.12 + blow(t, T.boom, 0.5) * 0.28
        return { eye: [Math.sin(t * 0.3) * 0.5 + Math.sin(t * 61) * hit, lerp(lerp(-21, -12.2, easeOut((t - T.word + 0.6) / (T.imp - T.word + 0.6), 2.4)), -10.4, push * part(t, T.imp, T.imp + 2)), 0.2 + Math.cos(t * 0.27) * 0.2 + Math.cos(t * 53) * hit], target: [0, 0, 0], focal: 1300 }
    }
    const big = glyphs(poster('IMPOSSIBLE', 0, 0, 100, C.ink))
    const texts = EXCUSES.map(([words]) => glyphs(poster(words, 0, 0, 40, C.ink)))
    const PAINT = '#efe6d3', LETTER = 0.0262, WORD = 0.0188
    // Where paint never got to, or came off again: the joints take it, and the clay sheds it.
    const worn = Array.from({ length: 300 }, (_, i) => { const x = (hash(i + 7000) - 0.5) * 11.4, z = (hash(i + 7100) - 0.5) * 2.3, r = 0.012 + Math.pow(hash(i + 7200), 4) * 0.13; return Array.from({ length: 6 }, (_, k) => { const g = k / 6 * TAU, q = r * (0.5 + 0.8 * hash(i * 7 + k)); return [x + Math.cos(g) * q * 1.5, z + Math.sin(g) * q] as Vec }) })
    const joints: Vec[][] = []
    for (let r = 0; r <= ROWS; r++) joints.push([[-12, (r - ROWS / 2) * H], [12, (r - ROWS / 2) * H]])
    for (const b of WALL) joints.push([[b.x + W / 2, b.z - H / 2], [b.x + W / 2, b.z + H / 2]])
    const drips = Array.from({ length: 9 }, (_, i) => ({ x: -4.5 + i * 1.06 + (hash(i + 70) - 0.5) * 0.7, z: -0.96 - hash(i + 71) * 0.08, l: 0.12 + Math.pow(hash(i + 72), 2) * 0.62, w: 0.02 + hash(i + 73) * 0.022 }))

    s.add(dynamic((t) => {
        if (t > T.boom + 1.9) return []
        const u = t - T.boom, view = lens(eye0(t)), out: Node[] = []
        const dawn = part(t, T.boom - 0.05, T.boom + 0.25)
        out.push(sky([[0, mix('#04050c', '#ffb24d', dawn)], [0.5, mix('#070a16', '#ffe6b4', dawn)], [1, mix('#04050c', '#ff8f3d', dawn)]]))
        if (dawn > 0.01) out.push(...rays(0, 0, 20, 1700, 60, t * 3, 0.8 * dawn, '#fff3d4', 0.8), haze(0, 0, 900, '#ffffff', dawn))
        const beam = lerp(-9, 9, ease((t - T.does) / (T.physics0 - T.does + 0.2))), reading = span(t, T.does - 0.1, T.physics0 + 0.4, 0.3)
        const leak = part(t, T.look, T.boom) * (1 - dawn)
        // A lamp over the wall comes up, and swings until the word is there.
        const on = part(t, T.word - 0.6, T.word + 0.9), swing = Math.sin(t * 1.9) * 4.2 * (1 - part(t, T.imp - 0.8, T.imp)), wideL = lerp(9, 46, part(t, T.imp - 0.6, T.imp + 0.1)), hum = 0.96 + 0.04 * noise(t * 8)
        const light = (x: number, z: number) => on * hum * (0.12 + 1.2 * Math.exp(-((x - swing) ** 2 / wideL + (z - 0.6) ** 2 / 15))) + reading * 0.9 * Math.exp(-(((x - beam) / 1.2) ** 2)) + leak * 0.9 * Math.exp(-(x * x / 12 + z * z / 4))
        const face = (x: number, z: number, o: number): Vec | null => { const p = view(x, -o, z); return p ? [p.x, p.y] : null }
        const ink = part(t, T.imp - 0.02, T.imp + 0.1), zoom = 1 + 0.5 * Math.pow(1 - clamp((t - T.imp) / 0.24), 3)
        const color = (at: number, hot: number) => mix(lit(PAINT, clamp(at, 0.3, 1.3)), C.spark, hot)
        if (u <= 0) {
            const tremble = leak * 0.05
            const spots = tremble > 0 ? WALL.map((b) => ({ ...b, x: b.x + tremble * (noise(t * 15 + b.seed) - 0.5), z: b.z + tremble * (noise(t * 13 + b.seed + 9) - 0.5) })) : WALL
            out.push(...brickWall(face, spots, light, true, 0.07 + leak * 0.03))
            // Light comes through the joints before it all goes.
            if (leak > 0.02) { const lines = joints.map((l) => l.map(([x, z]) => face(x, z, 0.02))).filter((l) => !l.some((p) => !p)) as Vec[][]; out.push(strokes(lines, '#ffcf7a', 4, leak * 0.75, 14).set('blend', 'screen')) }
            const put = (list: ReturnType<typeof glyphs>, cx: number, cz: number, scale: number, fill: string, a: number, k = 1) => {
                for (const letter of list) { const path = bend(letter.path, (x, y) => face((cx + x * scale) * k, (cz - y * scale) * k, 0.085)); if (path) out.push(new Node(path).fill(fill, a)) }
            }
            if (ink > 0.01) {
                put(big, 0.0, 0.0, LETTER, color(0.95 * on, leak * 0.4), 0.93 * ink, zoom)
                const run = part(t, T.imp + 0.1, T.imp + 2.6)
                out.push(...drips.map((d) => { const a = face(d.x, d.z, 0.09), b = face(d.x, d.z - d.l * run, 0.09); return a && b ? strokes([[a, b]], color(0.95 * on, leak * 0.4), d.w * (view(d.x, 0, d.z)?.scale ?? 100), 0.9 * ink) : new Node() }))
            }
            EXCUSES.forEach(([, x, z], i) => { const a = part(t, said[i]! - 0.06, said[i]! + 0.14); if (a > 0.01) put(texts[i]!, x, z, WORD * (1 + 0.3 * Math.pow(1 - clamp((t - said[i]!) / 0.26), 2)), color(0.9, leak * 0.7), 0.9 * a) })
            if (ink > 0.01) {
                // The joints and the clay show through the paint.
                const gaps = joints.map((l) => l.map(([x, z]) => face(x, z, 0.09))).filter((l) => !l.some((p) => !p)) as Vec[][], chips = worn.map((l) => l.map(([x, z]) => face(x, z, 0.09))).filter((l) => !l.some((p) => !p)) as Vec[][]
                out.push(strokes(gaps, leak > 0.02 ? mix('#171210', '#ffcf7a', leak) : '#171210', 0.05 * 110, 0.5 * ink), faces(chips, lit('#6f3526', 0.6 * on), 0.82 * ink))
            }
            // The lamp itself, as a fall of light, and dust in it.
            out.push(haze(swing * 95, -330, 900, '#ffd9a03a', on), ...[1, 0.82, 0.64, 0.46, 0.28].map((w) => new Node(polyPath([[swing * 95 - 70 * w, -640], [swing * 95 + 70 * w, -640], [swing * 70 + 980 * w, 640], [swing * 70 - 980 * w, 640]], true)).fill(linearGradient([0, -600], [0, 420], [[0, '#ffe2b012'], [1, '#ffe2b000']]), on).set('blend', 'screen')), ...motes(t, 70, 0.55 * on, '#ffe7c4', [7, 9], 73))
            if (reading > 0.01) {
                const a = quad(view, [[beam - 0.04, -0.12, -5], [beam + 0.04, -0.12, -5], [beam + 0.04, -0.12, 5], [beam - 0.04, -0.12, 5]]), q = view(beam, -0.1, 0)
                if (a && q) out.push(new Node(polyPath(a, true)).fill('#e6f6ff', 0.9 * reading).glow(22, C.clear), haze(q.x, 0, 460, alpha(C.clear, 0.4), reading))
            }
        } else {
            const pieces: { d: number; nodes: Node[] }[] = []
            const eye = eye0(t).eye
            for (const b of WALL) {
                const g = thrown(b.x, b.z, b.seed, u)
                if (g.a < 0.01) continue
                const c0 = view(...g.at)
                if (!c0) continue
                const own = made(b.seed), nodes: Node[] = []
                for (let f = 0; f < CUBE.length; f++) {
                    const n = g.turn(NORMALS[f]!), pts = CUBE[f]!.map(([x, y, z]) => { const p = g.turn([x * (b.w / 2 - 0.03), y * D / 2, z * (H / 2 - 0.03)]); return [g.at[0] + p[0], g.at[1] + p[1] + D / 2, g.at[2] + p[2]] as Vec3 })
                    const mid = pts.reduce((m, p) => [m[0] + p[0] / 4, m[1] + p[1] / 4, m[2] + p[2] / 4] as Vec3, [0, 0, 0] as Vec3)
                    if (n[0] * (mid[0] - eye[0]) + n[1] * (mid[1] - eye[1]) + n[2] * (mid[2] - eye[2]) >= 0) continue
                    const shape = quad(view, pts)
                    if (!shape) continue
                    // The blast is behind them: the edges that face it burn, and the fronts are dark.
                    const back = clamp(0.5 + 0.5 * n[1]), up = clamp(0.5 + 0.5 * n[2])
                    nodes.push(faces([shape], mix(lit(own.clay, 0.28 + 0.4 * up), '#ffc98a', back * 0.75), g.a), strokes([[...shape, shape[0]!]], '#ffdca8', 1.6, 0.35 * g.a))
                    if (f === 0 && c0.scale > 60) {
                        const on2 = ([x, z]: Vec): Vec | null => { const p = g.turn([x * (b.w / 2 - 0.04), -D / 2 - 0.004, z * (H / 2 - 0.04)]), q = view(g.at[0] + p[0], g.at[1] + p[1] + D / 2, g.at[2] + p[2]); return q ? [q.x, q.y] : null }
                        const pits = own.marks.pits.map((l) => l.map(on2)).filter((l) => !l.some((p) => !p)) as Vec[][]
                        nodes.push(faces(pits, '#120807', 0.4 * g.a))
                    }
                }
                pieces.push({ d: c0.depth, nodes })
            }
            const paint = (list: ReturnType<typeof glyphs>, cx: number, cz: number, scale: number, seed: number) => list.forEach((letter, i) => {
                const px = cx + letter.x * scale, pz = cz - letter.y * scale, g = thrown(px, pz, seed + i, u)
                const path = bend(letter.path, (x, y) => { const p = g.turn([(x - letter.x) * scale, 0, -(y - letter.y) * scale]), q = view(g.at[0] + p[0], g.at[1] + p[1] - 0.04, g.at[2] + p[2]); return q ? [q.x, q.y] : null })
                const q = view(g.at[0], g.at[1] - 0.05, g.at[2])
                if (path && q && g.a > 0.01) pieces.push({ d: q.depth - 0.4, nodes: [new Node(path).fill('#fff1d2', g.a)] })
            })
            paint(big, 0, 0, LETTER, 4000)
            EXCUSES.forEach(([, x, z], i) => paint(texts[i]!, x, z, WORD, 5000 + i * 40))
            pieces.sort((m, n) => n.d - m.d)
            for (const p of pieces) out.push(...p.nodes)
            // Grit and dust of the mortar.
            out.push(...burst(0, 0, t, T.boom, 420, 3200, 1.6, '#e8c39a', 80, 500, 0, TAU, 4), haze(0, 60, 1100, '#e0b48a88', blow(t, T.boom + 0.1, 1.2)))
        }
        out.push(...burst(0, 0, t, T.imp, 120, 1300, 1.1, '#e9dcc6', 3, 320, 0, TAU, 3), ...burst(0, 0, t, T.boom, 300, 3400, 1.5, '#fff1cf', 8, 200, 0, TAU, 5))
        for (const d of [0, 0.12, 0.3]) out.push(...ripple(0, 0, t, T.boom + d, 1500, 1.2, '#fffaf0', 9))
        out.push(sheet('#fff6e0', 0.8 * Math.max(0, 1 - Math.abs(t - T.boom - 0.02) / 0.1)), sheet('#fff0cf', part(t, T.boom + 0.85, T.boom + 1.3) * (1 - part(t, T.boom + 1.35, T.boom + 1.9))))
        return out
    }))
    const question = heartBold('Does this break the laws of physics?', 0, -424, 104, C.ink)
    c.showWords(question)
    c.hide('Nobody has ever done it', question, { fade: 0.3 })
    const verdict = heartBold('Not one of those is physics.', 0, 438, 110, C.spark)
    c.showWords(verdict.zIndex(4))
    // The light in the mortar is as bright as the letters, so the foot of the wall goes dark behind them.
    s.add(dynamic((t) => {
        const a = part(t, T.not - 0.35, T.not + 0.15) * (1 - part(t, T.boom - 0.02, T.boom + 0.12))
        return a < 0.01 ? [] : [new Node(polyPath([[-1060, 250], [1060, 250], [1060, 620], [-1060, 620]], true)).fill(linearGradient([0, 250], [0, 430], [[0, '#0b060500'], [0.55, '#0b0605c8'], [1, '#0b0605ee']]), a)]
    }).zIndex(3))
    c.at(T.boom - c.start, () => s.play(fadeOutFast(verdict)))

    roulette(s, c, T.boom)
    s.add(vignette(0.8).zIndex(3))
}
type Camera3 = { eye: Vec3; target: Vec3; focal: number; center?: Vec }
const fadeOutFast = (n: Node) => fadeOut(n, { duration: 0.2 })
const fadeInFast = (n: Node) => fadeIn(n, { duration: 0.3 })
