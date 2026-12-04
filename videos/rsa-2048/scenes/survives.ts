import {
    Node, Part3D, circle, dynamic, fadeIn, fadeOut, group, halo, impact, linear, mesh3d, part3d, polyPath, polygons, pose3d, rig3d, segments, solid3d,
    type SceneFunction, type Vec, type Vec3,
} from 'vizmatic/stage'
import { COSMOS } from '../../../factory/style'
import { addPoints, curveY, REVEALED_SHARE } from '../math'
import { at, browser, clamp01, cloud, mix, ramp, rand, seen, smooth, title, txt, win } from '../kit'
import { breath, cam, flight, see, shape, wires, type Cam } from '../space'

const { box, lathe, merge, tube } = mesh3d

// ── The wall: one stone is RSA, and the rest do not rest on factoring ───────
const S = 1.34
const hexAt = (q: number, r: number): Vec3 => [q * S * 1.56, -(r + q / 2) * S * 1.8, 0]
const STONES: readonly { at: Vec3; lines: readonly string[]; from: 'AES' | 'SHA' | 'disk' | 'TLS' | 'rest'; shaky?: boolean }[] = [
    { at: hexAt(-1, 0), lines: ['AES'], from: 'AES' },
    { at: hexAt(1, -1), lines: ['SHA-256'], from: 'SHA' },
    { at: hexAt(-1, 1), lines: ['Disk', 'cipher'], from: 'disk' },
    { at: hexAt(1, 0), lines: ['Password', 'hashing'], from: 'rest' },
    { at: hexAt(0, -1), lines: ['TLS 1.3', 'session keys'], from: 'TLS' },
    { at: hexAt(0, 1), lines: ['HMAC'], from: 'rest' },
    { at: hexAt(-2, 0), lines: ['ECDSA'], from: 'rest' },
    { at: hexAt(-2, 1), lines: ['X25519'], from: 'rest' },
    { at: hexAt(-2, 2), lines: ['Ed25519'], from: 'rest' },
    { at: hexAt(2, -2), lines: ['ML-KEM'], from: 'rest', shaky: true },
    { at: hexAt(2, -1), lines: ['Signal'], from: 'rest' },
    { at: hexAt(2, 0), lines: ['ChaCha20'], from: 'rest' },
]
const corner = (k: number, r: number): [number, number] => [Math.cos((k * Math.PI) / 3) * r, Math.sin((k * Math.PI) / 3) * r]
const HIGH = 0.62

/** A stone: its sides that the camera sees, and its top. */
function stone(v: Cam, at3: Vec3, ring: readonly (readonly [number, number])[], high: number, fill: string, side: string, stroke: string, opacity: number, width: number, glow: number): Node[] {
    const n = ring.length, p = (k: number, z: number): Vec3 => [at3[0] + ring[k % n]![0], at3[1] + ring[k % n]![1], at3[2] + z]
    const out: Node[] = [], sides: Vec[][] = []
    for (let k = 0; k < n; k++) {
        const a = ring[k]!, b = ring[(k + 1) % n]!, nx = b[1] - a[1], ny = -(b[0] - a[0])
        if (nx * (v.eye[0] - at3[0] - a[0]) + ny * (v.eye[1] - at3[1] - a[1]) <= 0) continue
        const flat = shape(v, [p(k, -high), p(k + 1, -high), p(k + 1, 0), p(k, 0)])
        if (flat) sides.push(flat)
    }
    if (sides.length) out.push(polygons(sides, { fill: side, stroke, width: width * 0.6 }).opacity(opacity))
    const top = shape(v, Array.from({ length: n }, (_, k) => p(k, 0)))
    if (top) { const face = polygons([top], { fill, stroke, width }).opacity(opacity); out.push(glow > 0 ? face.glow(glow, stroke) : face) }
    return out
}

// ── The vault ───────────────────────────────────────────────────────────────
const STEEL = { color: '#b4bbc9', metal: 0.95, rough: 0.36 }
const DARK = { color: '#4b5366', metal: 0.95, rough: 0.4 }
const BRASS = { color: '#e6b655', metal: 1, rough: 0.28 }
const around = (count: number, build: (a: number) => ReturnType<typeof box>) => merge(...Array.from({ length: count }, (_, i) => build((i / count) * Math.PI * 2)))
const FLAT = pose3d({ turn: [Math.PI / 2, 0, 0] })
const doorFace = lathe([[0, 0.2], [0.56, 0.2], [0.6, 0.13], [1.12, 0.13], [1.18, 0.22], [1.4, 0.22], [1.46, 0.14], [1.5, 0.05], [1.5, -0.2]], { sides: 120 })
const doorRim = lathe([[1.56, -0.2], [1.56, 0.02], [1.62, 0.1], [1.98, 0.1], [2.06, 0.02], [2.06, -0.3]], { sides: 120 })
const doorBolts = around(20, (a) => { const m = lathe([[0.075, 0], [0.075, 0.06], [0.055, 0.09], [0, 0.09]], { sides: 18 }); return merge([m, pose3d({ at: [Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0.09] })]) })
const doorStuds = around(8, (a) => merge([lathe([[0.1, 0], [0.1, 0.08], [0.07, 0.12], [0, 0.12]], { sides: 22 }), pose3d({ at: [Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0.13] })]))
const WHEEL_R = 0.66
const wheelMesh = merge(
    tube(Array.from({ length: 65 }, (_, i): Vec3 => { const a = (i / 64) * Math.PI * 2; return [Math.cos(a) * WHEEL_R, Math.sin(a) * WHEEL_R, 0.5] }), 0.055, { sides: 14, caps: false }),
    ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return tube([[Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.44], [Math.cos(a) * WHEEL_R, Math.sin(a) * WHEEL_R, 0.5]], 0.042, { sides: 12 }) }),
    lathe([[0.2, 0.18], [0.17, 0.4], [0.15, 0.52], [0.1, 0.58], [0, 0.6]], { sides: 36 }),
)

// ── The coins: one hundred for all bitcoin ──────────────────────────────────
const coinMesh = merge(
    lathe([[0, 0.028], [0.215, 0.028], [0.225, 0.044], [0.285, 0.044], [0.3, 0.03], [0.3, -0.03], [0.285, -0.044], [0, -0.044]], { sides: 44 }),
    ...[0.2, 0.26].map((r) => tube(Array.from({ length: 33 }, (_, i): Vec3 => { const a = (i / 32) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, 0.04] }), 0.006, { sides: 6, caps: false })),
)
// ── The curve: y^2 = x^3 + 7, and the chord rule ────────────────────────────
const CURVE: readonly Vec[] = (() => {
    const top: Vec[] = [], x0 = -Math.cbrt(7)
    for (let i = 0; i <= 160; i++) { const x = x0 + (4.2 - x0) * Math.pow(i / 160, 1.7); top.push([x, curveY(x)]) }
    return [...top.map(([x, y]): Vec => [x, -y]).reverse(), ...top]
})()
const onCurve = ([x, y]: readonly [number, number]): Vec3 => [(x - 1) * 1.02, 0, y * 0.37]

export const survives: SceneFunction = (s, c) => {
    const clock = s.value(0)
    const length = c.end - c.start - 0.3
    const T = {
        AES: at(c, 'other stone') + 0.75,
        SHA: at(c, 'and the cipher') - 1.0,
        disk: at(c, 'the cipher on'),
        TLS: at(c, 'one point three'),
        rest: at(c, 'do not rest'),
        sealed: at(c, 'so that recorded'),
        bank: at(c, 'Your bank bends') - 0.4,
        cards: at(c, 'When a chip card'),
        symmetric: at(c, 'symmetric keys'),
        ledgers: at(c, 'and ledgers'),
        corrected: at(c, 'corrected'),
        danger: at(c, 'The danger you'),
        coin: at(c, 'Bitcoin does not') - 0.4,
        factoring: at(c, 'so factoring cannot'),
        nothing: at(c, 'forge its signatures'),
        quantum: at(c, 'A large quantum'),
        curve: at(c, 'Bitcoin\'s curve'),
        third: at(c, 'over a third'),
    }
    const start = c.start

    // ── Stones ──────────────────────────────────────────────────────────────
    const SHOCK = 0.75
    const wallView = (t: number): Cam => {
        const v = flight([
            { t: 0, eye: [-3.4, -8.2, 5.2], target: [0, 0.2, 0.2], lens: 1150 },
            { t: 3.2, eye: [-0.6, -9.4, 8.0], target: [0, -0.15, 0], lens: 1400 },
            { t: T.bank, eye: [1.4, -9.0, 8.6], target: [0, -0.15, 0], lens: 1400 },
        ], t), [x, y, z] = breath(t, 0.16)
        return { ...v, eye: [v.eye[0] + x, v.eye[1] + y, v.eye[2] + z] }
    }
    const stones = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, -1, T.bank, 0.3, 0.2), (a) => {
            const v = wallView(t), out: Node[] = []
            const waves = [0, 1, 2, 3, 4, 5].map((k) => (t - SHOCK - k * 2.5) * 3.6).filter((r) => r > 0 && r < 9 && a > 0.97)
            const lift = (d: number) => waves.reduce((sum, r) => sum + 0.34 * Math.exp(-(((d - r) / 0.65) ** 2)) * Math.exp(-r * 0.16), 0)
            const pit = see(v, [0, 0, -0.4])
            if (pit) out.push(halo({ radius: 460, color: COSMOS.rose, strength: 0.5 }).scale([1, 0.62]).at(pit.x, pit.y).opacity(a * ramp(t, SHOCK, 0.4)))
            for (const r of waves.filter((far) => far < 5.4)) {
                const flat: Vec[] = []
                for (let i = 0; i <= 80; i++) { const g = (i / 80) * Math.PI * 2, q = see(v, [Math.cos(g) * r, Math.sin(g) * r, -HIGH]); if (q) flat.push([q.x, q.y]) }
                out.push(new Node(polyPath(flat)).stroke(COSMOS.rose, 3).glow(12, COSMOS.rose).opacity(a * 0.75 * clamp01(1.3 - r / 4.6)).set('blend', 'screen'))
            }
            const whole = t < SHOCK
            const order = [...STONES.map((item) => ({ ...item, rsa: false })), { at: hexAt(0, 0), lines: ['RSA'], from: 'rest' as const, rsa: true, shaky: false }].sort((p, q) => q.at[1] - p.at[1])
            for (const item of order) {
                const d = Math.hypot(item.at[0], item.at[1]), z = lift(d)
                if (item.rsa) {
                    if (whole) { out.push(...stone(v, [0, 0, 0], Array.from({ length: 6 }, (_, k) => corner(k, S * 0.97)), HIGH, '#17213c', '#0e1630', '#6b86c9', a, 2.4, 0)); continue }
                    // It breaks into six, and they fly.
                    const u = t - SHOCK
                    for (let k = 0; k < 6; k++) {
                        const b = ((k + 0.5) * Math.PI) / 3, go = 1.5 * u, high = 3.6 * u - 3.1 * u * u
                        const fade = clamp01(1.9 - u)
                        if (fade < 0.02 || high < -2.4) continue
                        const spin = u * (1.2 + k * 0.3), turn = (q: readonly [number, number]): [number, number] => [q[0] * Math.cos(spin) - q[1] * Math.sin(spin), q[0] * Math.sin(spin) + q[1] * Math.cos(spin)]
                        const c0 = corner(k, S * 0.95), c1 = corner(k + 1, S * 0.95), m: [number, number] = [(c0[0] + c1[0]) / 3, (c0[1] + c1[1]) / 3]
                        const ring = [[0, 0] as const, c0, c1].map((q) => turn([q[0] - m[0], q[1] - m[1]]))
                        out.push(...stone(v, [m[0] + Math.cos(b) * go, m[1] + Math.sin(b) * go, high], ring, 0.4, '#3a1324', '#220b17', COSMOS.rose, a * fade, 2.6, 10))
                    }
                    const ring = shape(v, Array.from({ length: 6 }, (_, k): Vec3 => [corner(k, S * 0.93)[0], corner(k, S * 0.93)[1], -0.3]))
                    if (ring) out.push(polygons([ring], { fill: '#1d0912', stroke: COSMOS.rose, width: 3 }).glow(14, COSMOS.rose).opacity(a))
                    continue
                }
                const from = T[item.from] + (item.from === 'rest' ? rand(item.at[0] * 3 + item.at[1]) * 0.6 : 0)
                const lit = ramp(t, from, 0.5), hue = item.shaky ? COSMOS.amber : COSMOS.emerald
                const fill = lit > 0.4 ? (item.shaky ? '#2a2410' : '#0f2f29') : '#121b31', side = lit > 0.4 ? (item.shaky ? '#171307' : '#081a18') : '#0a1122'
                out.push(...stone(v, [item.at[0], item.at[1], z + 0.12 * lit], Array.from({ length: 6 }, (_, k) => corner(k, S * 0.97)), HIGH, fill, side, lit > 0.4 ? hue : '#3d5084', a, mix(2, 3, lit), lit * (6 + 34 * z)))
            }
            return out
        }))
    })
    const stoneWords = dynamic(() => {
        const t = clock.value, v = wallView(t), all = win(t, 0.1, T.bank)
        return group(...seen(all, (a) => {
            const out: Node[] = []
            const rsa = see(v, [0, -0.06, t < SHOCK ? 0 : -0.3])
            if (rsa && a > 0.97) out.push(txt('RSA', rsa.x, rsa.y, 50, t < SHOCK ? COSMOS.ink : COSMOS.rose, 'sans').opacity(a))
            for (const item of STONES) {
                // The names come when the pieces of RSA are down.
                if (ramp(t, 2.2, 0.4) < 0.02) break
                const lit = ramp(t, T[item.from] - 0.1, 0.4), q = see(v, [item.at[0], item.at[1], 0.12])
                if (!q) continue
                const k = q.k / 106
                item.lines.forEach((value, i) => out.push(txt(value, q.x, q.y + (i - (item.lines.length - 1) / 2) * 37 * k, Math.max(26, (item.lines.length > 1 ? 31 : 38) * k), lit > 0.4 ? COSMOS.ink : COSMOS.dim, 'sans').opacity(a * ramp(t, 2.2, 0.4) * mix(0.6, 1, lit))))
            }
            return out
        }), ...seen(Math.min(all, ramp(t, 1.2)), (a) => [title('What a factoring break does not touch', 0, -470, 54).opacity(a)]),
        ...seen(Math.min(all, ramp(t, T.TLS)), (a) => [txt('A quantum computer, or a break in curves or lattices, changes this map.', 0, 492, 31, COSMOS.amber, 'sans').opacity(a)]))
    })

    // ── The bank ────────────────────────────────────────────────────────────
    // The time of a solid is the time of the film, so that each frame is the same in every render.
    const own = (time: number): number => time - start
    const bankEye = (t: number): Vec3 => { const k = smooth((t - T.bank) / (T.coin - T.bank)); return [mix(-3.2, 1.0, k), mix(-9.2, -8.6, k), mix(1.5, 0.7, k)] }
    const wheelTurn = (t: number): number => 0.25 * Math.sin((t - T.bank) * 0.5) + smooth((t - T.symmetric - 0.4) / 1.6) * 2.5
    const cardAt = (t: number): Vec3 => [-3.55 + 0.05 * Math.sin(t * 0.9), -1.5, -0.1 + 0.1 * Math.sin(t * 1.2)]
    const vault = solid3d({
        eye: (time) => bankEye(own(time)), target: [0, 0, 0.12], lens: 1330, center: [0, -70], tone: 'film', detail: 1, exposure: 0.86, soft: 0.05,
        sun: { from: [-0.72, -0.42, 0.72], color: '#ffeedd', strength: 3.0 },
        sky: { top: '#c3c9d6', horizon: '#858c9e', ground: '#12151f', strength: 0.62 },
        fog: { color: '#070910', from: 8.2, to: 12.6 }, corners: { strength: 0.85, reach: 0.35 },
    }).add(
        part3d(box(26, 0.3, 14), { color: '#1b2235', metal: 0, rough: 0.8, texture: (u, w) => 0.82 + 0.2 * (Math.abs((u * 16) % 1 - 0.5) < 0.015 || Math.abs((w * 9) % 1 - 0.5) < 0.02 ? -1 : 0.4) }, pose3d({ at: [0, 0.62, 0] })),
        rig3d([
            part3d(doorRim, DARK), part3d(doorBolts, STEEL), part3d(doorFace, { ...STEEL, texture: (_u, w) => 0.93 + 0.07 * Math.sin(w * 260) }), part3d(doorStuds, BRASS),
            rig3d([part3d(wheelMesh, BRASS)], (time) => pose3d({ turn: [0, 0, wheelTurn(own(time))] })),
        ], FLAT),
        rig3d([
            part3d(box(1.9, 0.05, 1.18, 0.02), { color: '#1c4a68', metal: 0.4, rough: 0.35, texture: (u, w) => 0.7 + 0.5 * u + 0.05 * Math.sin((u + w) * 34) }),
            part3d(box(0.36, 0.03, 0.28, 0.012), BRASS, pose3d({ at: [-0.56, -0.03, 0.1] })),
            part3d(box(1.0, 0.012, 0.05), { color: '#d8ecff', rough: 0.4 }, pose3d({ at: [-0.2, -0.03, -0.3] })),
            part3d(box(0.5, 0.012, 0.05), { color: '#d8ecff', rough: 0.4 }, pose3d({ at: [-0.45, -0.03, -0.42] })),
        ], (time) => { const t = own(time); return pose3d({ at: cardAt(t), turn: [0.06 * Math.sin(t), 0.12 * Math.sin(t * 0.8), 0.36 + 0.06 * Math.sin(t * 0.7)] }) }),
    )
    const hub: Vec3 = [0, -0.62, 0]
    const bankAir = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.bank + 0.15, T.coin, 0.4, 0.22), (a) => [halo({ radius: 820, color: COSMOS.blue, strength: 0.22 }).at(0, 0).opacity(a)]))
    })
    const bankLight = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.bank + 0.2, T.coin, 0.4, 0.22), (a) => {
            const out: Node[] = [], v = cam(bankEye(t), [0, 0, 0.12], 1330, 0, -70)
            const card = see(v, [cardAt(t)[0] + 0.1, cardAt(t)[1] - 0.1, cardAt(t)[2] + 0.1]), mid = see(v, hub)
            // One secret at both ends: a question, and an answer.
            if (card && mid) {
                const on = ramp(t, T.cards - 0.1) * a
                const path = (u: number, side: number): Vec => [mix(card.x + 70, mid.x - 60, u), mix(card.y, mid.y, u) - Math.sin(Math.PI * u) * 80 * side]
                const line2 = (side: number): Vec[] => Array.from({ length: 31 }, (_, i) => path(i / 30, side))
                if (on > 0.02) {
                    out.push(segments([line2(1), line2(-1)], { stroke: COSMOS.emerald, width: 2.6, opacity: 0.45 * on }).glow(8, COSMOS.emerald))
                    const photons: Vec[] = []
                    for (let i = 0; i < 4; i++) { photons.push(path((t * 0.5 + i / 4) % 1, 1)); photons.push(path(1 - ((t * 0.5 + i / 4 + 0.12) % 1), -1)) }
                    out.push(...cloud(photons.map((p) => [p[0], p[1], 1] as const), '#d6ffee', 6, on, 14))
                }
                const key2 = ramp(t, T.symmetric - 0.1) * a
                for (const [x, y] of [[card.x + 46, card.y - 14], [mid.x, mid.y]] as const) if (key2 > 0.02) out.push(
                    halo({ radius: 130, color: COSMOS.emerald, strength: 0.6 }).at(x, y).opacity(key2),
                    circle(15, { fill: null, stroke: '#d6ffee', width: 4.5 }).at(x - 18, y).glow(12, COSMOS.emerald).opacity(key2),
                    segments([[[x - 3, y], [x + 34, y]], [[x + 21, y], [x + 21, y + 13]], [[x + 33, y], [x + 33, y + 13]]], { stroke: '#d6ffee', width: 4.5 }).glow(12, COSMOS.emerald).opacity(key2),
                )
            }
            // The ledger: lines of light around the door. One is wrong, it is found, and it is corrected.
            const open = ramp(t, T.ledgers - 0.3, 0.8) * a
            if (open > 0.02) {
                const good: Vec[][] = [], bad: Vec[][] = []
                const fixed = ramp(t, T.corrected - 0.1, 0.4)
                for (let i = 0; i < 90; i++) {
                    if (i / 90 > open) break
                    const g = (i / 90) * Math.PI * 2 + t * 0.05, long = 0.16 + 0.22 * rand(i, 4)
                    const p = see(v, [Math.cos(g) * 2.18, -0.1, Math.sin(g) * 2.18]), q = see(v, [Math.cos(g) * (2.18 + long), -0.1, Math.sin(g) * (2.18 + long)])
                    if (p && q) (i === 11 ? bad : good).push([[p.x, p.y], [q.x, q.y]])
                }
                out.push(segments(good, { stroke: COSMOS.cyan, width: 4, opacity: 0.85 * open }).glow(8, COSMOS.cyan))
                const scan = t * 1.9, sp = see(v, [Math.cos(scan) * 2.12, -0.1, Math.sin(scan) * 2.12]), sq = see(v, [Math.cos(scan) * 2.6, -0.1, Math.sin(scan) * 2.6])
                if (sp && sq) out.push(segments([[[sp.x, sp.y], [sq.x, sq.y]]], { stroke: COSMOS.emerald, width: 6, opacity: open }).glow(18, COSMOS.emerald))
                if (bad.length) out.push(segments(bad, { stroke: fixed > 0.5 ? COSMOS.emerald : COSMOS.rose, width: 9, opacity: open }).glow(20, fixed > 0.5 ? COSMOS.emerald : COSMOS.rose))
            }
            return out
        }))
    })
    const door = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.bank + 0.3, T.coin, 0.4, 0.22) * mix(0.22, 1, ramp(t, T.danger - 0.1)), (a) => {
            const alarm = ramp(t, T.danger - 0.1), jolt = alarm * 3 * Math.sin(t * 13) * (1 - ramp(t, T.danger + 0.3, 1.4)), x = 650 + jolt
            const nodes: Node[] = [
                ...(alarm > 0.02 ? [halo({ radius: 420, color: COSMOS.rose, strength: 0.4 * alarm }).at(x, -70)] : []),
                ...browser(x, -70, 450, 380, alarm > 0.5 ? COSMOS.rose : COSMOS.blue, 'bank.example', COSMOS.emerald),
                rect2(x, -64), rect2(x, 12),
                ...Array.from({ length: Math.floor(clamp01((t - T.danger) / 1.8) * 9) }, (_, i) => circle(7, { fill: COSMOS.rose, stroke: null }).at(x - 140 + i * 26, 12)),
            ]
            return nodes.map((node) => node.opacity(Math.min(1, a) * (node.get('opacity') ?? 1)))
        }))
    })
    const rect2 = (x: number, y: number): Node => new Node(polyPath([[x - 165, y - 27], [x + 165, y - 27], [x + 165, y + 27], [x - 165, y + 27]], true)).fill('#151c31').stroke('#4a3550', 2)
    const bankWords = dynamic(() => {
        const t = clock.value, all = win(t, T.bank + 0.25, T.coin)
        const col = (from: number, x: number, head: string, sub: string, color: string) => seen(Math.min(all, ramp(t, from)), (a) => [title(head, x, 412, 46, color).opacity(a), txt(sub, x, 470, 30, COSMOS.muted, 'sans').opacity(a)])
        return group(
            ...seen(all * (1 - ramp(t, T.cards - 0.25, 0.2)), (a) => [title('Your bank bends. It does not vanish.', 0, 430, 64).opacity(a)]),
            ...col(T.symmetric - 0.1, -620, 'Online chip approvals hold', 'shared 3DES or AES keys', COSMOS.emerald),
            ...col(T.ledgers, 0, 'Ledgers hold', 'audited, then corrected', COSMOS.emerald),
            ...col(T.danger, 620, 'Websites and apps', 'the door that RSA guards', COSMOS.rose),
        )
    })

    // ── Bitcoin ─────────────────────────────────────────────────────────────
    const coinLit = (i: number): number => T.third + 0.1 + (i / REVEALED_SHARE) * 1.2
    const hoard = solid3d({
        eye: (time) => { const k = smooth((own(time) - T.coin) / (length - T.coin)); return [mix(2.4, -0.9, k), -11.6, mix(1.3, 0.5, k)] as Vec3 }, target: [0, 0, 0], lens: 1200, center: [470, -6], tone: 'film', detail: 1, exposure: 0.82,
        sun: { from: [-0.6, -0.5, 0.8], color: '#fff0dc', strength: 2.8 }, sky: { top: '#93a2c8', horizon: '#8d8478', ground: '#17120e', strength: 0.6 }, soft: 0.03,
    })
    for (let i = 0; i < 100; i++) {
        const x = ((i % 10) - 4.5) * 0.69, z = (4.5 - Math.floor(i / 10)) * 0.69
        const pose = (time: number) => pose3d({ at: [x, 0, z], turn: [Math.PI / 2 + 0.16 * Math.sin(own(time) * 1.1 - x * 0.8 + z * 0.5), 0, 0.34 * Math.sin(own(time) * 0.9 - x * 0.7 - z * 0.6)] })
        const calm: Part3D = part3d(coinMesh, { color: '#a58a5c', metal: 0.95, rough: 0.4 }, pose)
        if (i < REVEALED_SHARE) {
            calm.visible = (time) => own(time) < coinLit(i)
            const hot = part3d(coinMesh, { color: '#ff8a2a', metal: 0.4, rough: 0.4, glow: 0.5 }, pose)
            hot.visible = (time) => own(time) >= coinLit(i)
            hoard.add(hot)
        }
        hoard.add(calm)
    }
    const hoardLight = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.coin + 0.05, 99, 0.4), (a) => {
            const hot = ramp(t, T.third, 1.4)
            return [halo({ radius: 640, color: COSMOS.violet, strength: 0.26 }).at(-470, 0).opacity(a), halo({ radius: 640, color: COSMOS.gold, strength: 0.2 }).at(470, 0).opacity(a), ...(hot > 0.02 ? [halo({ radius: 620, color: COSMOS.amber, strength: 0.5 }).scale([1, 0.5]).at(470, -150).opacity(a * hot)] : [])]
        }))
    })
    const curveView = (t: number): Cam => { const [x, y, z] = breath(t, 0.5); return cam([x - 2.6 + 1.6 * smooth((t - T.coin) / 12), -11 + y, 0.8 + z], [0, 0, 0], 1230, -470, 10) }
    const curvePicture = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.coin + 0.02, 99, 0.35), (a) => {
            const v = curveView(t), out: Node[] = []
            const hit = ramp(t, T.curve + 0.1, 0.5), color = hit > 0.5 ? COSMOS.rose : COSMOS.violet
            out.push(...wires(v, [[[-3.4, 0, 0], [3.6, 0, 0]], [[-1.02, 0, -3.3], [-1.02, 0, 3.3]]], '#324a80', 2, 0.8 * a))
            const shake = hit * (1 - ramp(t, T.curve + 1.2, 0.8)) * 0.06
            const at3 = (dy: number) => shape(v, CURVE.map((p, i): Vec3 => { const q = onCurve(p); return [q[0] + shake * Math.sin(i * 1.7 + t * 40), dy, q[2]] }))
            const far = at3(0.55), near = at3(0)
            if (far) out.push(new Node(polyPath(far)).stroke(color, 2).opacity(0.3 * a))
            if (near) out.push(new Node(polyPath(near)).stroke(color, 14).blur(12).opacity(0.4 * a).set('blend', 'screen'), new Node(polyPath(near)).stroke(hit > 0.5 ? '#ffd0da' : '#e2d8ff', 4.6).glow(14, color).opacity(a))
            // One key step: a chord through two points, and its third point turned over the axis.
            const fixed: readonly [number, number] = [-1.5, curveY(-1.5)], qx = 2.3 + 1.0 * Math.sin(t * 0.8)
            const moving: readonly [number, number] = [qx, -curveY(qx)], sum = addPoints(fixed, moving), third: readonly [number, number] = [sum[0], -sum[1]]
            const end = third[0] > moving[0] ? third : moving
            out.push(...wires(v, [[onCurve(fixed), onCurve(end)]], COSMOS.gold, 3, 0.9 * a, 6))
            const p = see(v, onCurve(third)), q = see(v, onCurve(sum))
            if (p && q) out.push(new Node(polyPath([[p.x, p.y], [q.x, q.y]])).stroke(COSMOS.gold, 3).dash([10, 9], -t * 20).opacity(0.9 * a), ...cloud([[q.x, q.y, 1]], COSMOS.gold, 12, a, 20))
            const white = [fixed, moving].map((m) => see(v, onCurve(m))).filter((m) => m !== null).map((m) => [m!.x, m!.y, 1] as const)
            out.push(...cloud(white, '#ffffff', 9, a, 14))
            // The wave of a factoring break goes by and changes nothing.
            const wave = (t - T.factoring) / 1.9
            if (wave > 0 && wave < 1) {
                const x = mix(-3.1, 4.4, wave), flat = shape(v, Array.from({ length: 61 }, (_, i): Vec3 => [x + 0.2 * Math.sin(i * 0.4 + t * 8), -0.4, -3.2 + i * 0.107]))
                if (flat) out.push(new Node(polyPath(flat)).stroke(COSMOS.rose, 5).glow(18, COSMOS.rose).opacity(a * Math.sin(Math.PI * wave) * 0.85).set('blend', 'screen'))
            }
            for (let k = 0; k < 3; k++) {
                const u = (t - T.quantum - 0.2 - k * 0.5) / 1.8
                if (u > 0 && u < 1) out.push(circle(30 + u * 470, { fill: null, stroke: COSMOS.amber, width: 5 * (1 - u) + 1 }).at(-470, 10).glow(16, COSMOS.amber).opacity(a * (1 - u)))
            }
            return out
        }))
    })
    const coinWords = dynamic(() => {
        const t = clock.value, all = win(t, T.coin + 0.25, 99), early = Math.min(all, 1 - ramp(t, T.quantum - 0.3, 0.16)), late = Math.min(all, ramp(t, T.quantum + 0.05))
        return group(
            ...seen(early, (a) => [title('Bitcoin does not use RSA', 0, -450, 64).opacity(a)]),
            ...seen(Math.min(early, ramp(t, T.nothing)), (a) => [title('Factoring forges no signature here', -470, 462, 42, COSMOS.emerald).opacity(a)]),
            ...seen(late, (a) => [title('A quantum computer is another story', 0, -450, 64).opacity(a)]),
            ...seen(Math.min(late, ramp(t, T.curve)), (a) => [title('Shor’s algorithm breaks the curve too', -470, 462, 42, COSMOS.rose).opacity(a)]),
            ...seen(all, (a) => [txt('y² = x³ + 7', -820, -346, 38, COSMOS.violet, 'sans').opacity(a)]),
            ...seen(Math.min(all, ramp(t, T.coin + 0.6)) * (1 - ramp(t, T.third - 0.3, 0.16)), (a) => [txt('signed with secp256k1', 470, 462, 36, COSMOS.violet, 'sans').opacity(a)]),
            ...seen(Math.min(all, ramp(t, T.third)), (a) => [title('over 34% has shown its public key', 470, 462, 42, COSMOS.amber).opacity(a)]),
        )
    })

    for (const node of [bankLight, door, bankWords, curvePicture, coinWords]) node.zIndex(5)
    s.add(stones, stoneWords, bankAir, bankLight, door, bankWords, hoardLight, curvePicture, coinWords)
    c.at(0, () => s.play(clock.to(length, { duration: length, ease: linear })))
    c.at(SHOCK - 0.05, () => { const q = see(wallView(SHOCK), [0, 0, 0])!; s.play(impact([q.x, q.y], { color: COSMOS.rose, duration: 1.1 })) })
    c.at(T.bank - 0.12, () => s.play(fadeIn(vault, { duration: 0.35 })))
    c.at(T.coin - 0.24, () => s.play(fadeOut(vault, { duration: 0.24 })))
    c.at(T.coin - 0.1, () => s.play(fadeIn(hoard, { duration: 0.35 })))
    c.at(T.curve + 0.05, () => s.play(impact([-470, 10], { color: COSMOS.amber, duration: 1.0 })))
}
