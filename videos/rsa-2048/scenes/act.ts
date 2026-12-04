import {
    Node, circle, dynamic, fadeIn, fadeOut, group, halo, impact, linear, mesh3d, part3d, polyPath, pose3d, rect, rig3d, segments, solid3d,
    type SceneFunction, type Vec, type Vec3,
} from 'vizmatic/stage'
import { COSMOS } from '../../../factory/style'
import { at, clamp01, cloud, mix, padlock, ramp, seen, smooth, title, txt, win } from '../kit'
import { breath, cam, ring3, see, unit, type Cam } from '../space'

const { ball, box, extrude, lathe, merge, tube } = mesh3d

// ── The lock: a body with a bore, a shackle, and a core ─────────────────────
const bodyPath = (() => {
    const w = 1.22, top = 0.98, low = -1.12, r = 0.3, out: Vec[] = []
    for (const [cx, cy, from] of [[w - r, low + r, -90], [w - r, top - r, 0], [-w + r, top - r, 90], [-w + r, low + r, 180]] as const) {
        for (let i = 0; i <= 8; i++) { const a = ((from + (i / 8) * 90) * Math.PI) / 180; out.push([cx + Math.cos(a) * r, -(cy + Math.sin(a) * r)]) }
    }
    const bore = Array.from({ length: 72 }, (_, i): Vec => { const a = (-i / 72) * Math.PI * 2; return [Math.cos(a) * 0.68, -(Math.sin(a) * 0.68 - 0.08)] })
    return [...polyPath(out, true), ...polyPath(bore, true)]
})()
const BODY = extrude(bodyPath, 0.86)
const LIP = lathe([[0.69, 0], [0.69, 0.06], [0.78, 0.06], [0.83, 0]], { sides: 90 })
const SHACKLE = tube([
    [-0.8, 0, 0.6], [-0.8, 0, 1.15],
    ...Array.from({ length: 25 }, (_, i): Vec3 => { const a = Math.PI - (i / 24) * Math.PI; return [Math.cos(a) * 0.8, 0, 1.35 + Math.sin(a) * 0.8] }),
    [0.8, 0, 1.15], [0.8, 0, 0.6],
], 0.19, { sides: 26 })
const CORE = lathe([[0, -0.4], [0.64, -0.4], [0.64, 0.4], [0.6, 0.44], [0, 0.44]], { sides: 80 })
const KEYWAY = merge([box(0.1, 0.5, 0.04), pose3d({ at: [0, -0.04, 0.45] })], [lathe([[0.13, 0], [0.13, 0.02], [0, 0.02]], { sides: 30 }), pose3d({ at: [0, 0.2, 0.44] })])
// The new core carries a lattice on its face.
const STUDS = (() => {
    const parts = []
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        const x = i * 0.18 + j * 0.05, y = j * 0.17
        if (Math.hypot(x, y) < 0.53) parts.push([ball(0.05, { sides: 12, rings: 8 }), pose3d({ at: [x, y, 0.46] })] as const)
    }
    return merge(...parts)
})()
const FACE = pose3d({ turn: [Math.PI / 2, 0, 0] })

export const act: SceneFunction = (s, c) => {
    const clock = s.value(0)
    const length = c.end - c.start - 0.3
    const T = {
        updates: at(c, 'install updates'),
        messenger: at(c, 'use an encrypted'),
        alerts: at(c, 'turn on bank'),
        ignore: at(c, 'and ignore anyone'),
        systems: at(c, 'If you run systems') - 0.4,
        hybrid: at(c, 'turn on hybrid'),
        fall: at(c, 'if lattices fall'),
        holds: at(c, 'classical half'),
        ssh: at(c, 'keys in'),
        secret: at(c, 'every secret'),
        sign: at(c, 'signature that'),
        swap: at(c, 'Then make the lock') - 0.4,
        swappable: at(c, 'swappable'),
        plan: at(c, 'United States standards'),
        after: at(c, 'after twenty'),
    }
    const own = (time: number): number => time - c.start

    // ── Most people: a phone, and a shield for each habit ───────────────────
    const phoneEye = (t: number): Vec3 => [mix(1.8, -1.4, smooth(t / T.systems)), -9.2, 0.7]
    const phoneView = (t: number): Cam => cam(phoneEye(t), [0, 0, 0], 1400, 0, 20)
    const phone = solid3d({
        eye: (time) => phoneEye(own(time)), target: [0, 0, 0], lens: 1400, center: [0, 20], tone: 'film', detail: 1, exposure: 0.9, soft: 0.04,
        sun: { from: [-0.7, -0.5, 0.7], color: '#fff3e6', strength: 2.8 }, sky: { top: '#c3c9d6', horizon: '#858c9e', ground: '#12151f', strength: 0.7 },
    }).add(rig3d([
        part3d(box(1.46, 0.15, 2.9, 0.07), { color: '#7f879a', metal: 0.95, rough: 0.3 }),
        part3d(box(1.34, 0.02, 2.76, 0.01), { color: '#0c1830', rough: 0.2, glow: 0.55, texture: (_u, w) => 0.55 + 0.8 * w }, pose3d({ at: [0, -0.075, 0] })),
        part3d(lathe([[0.045, 0], [0.045, 0.012], [0, 0.012]], { sides: 20 }), { color: '#05070d', rough: 0.2 }, pose3d({ at: [0, -0.09, 1.24], turn: [Math.PI / 2, 0, 0] })),
    ], (time) => pose3d({ turn: [0.03 * Math.sin(own(time) * 0.9), 0, 0.12 * Math.sin(own(time) * 0.6)] })))
    const RINGS = [
        { r: 1.75, from: T.updates, color: COSMOS.cyan, a: unit([1, 0.3, 0.18]), b: unit([-0.18, 0.2, 1]) },
        { r: 2.15, from: T.messenger, color: COSMOS.emerald, a: unit([1, -0.4, -0.22]), b: unit([0.2, 0.25, 1]) },
        { r: 2.55, from: T.alerts, color: COSMOS.gold, a: unit([1, 0.15, -0.3]), b: unit([0.3, -0.3, 1]) },
    ]
    const orbit = (half: 'back' | 'front') => dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, -1, T.systems, 0.35, 0.2), (a) => {
            const v = phoneView(t), out: Node[] = []
            if (half === 'back') out.push(halo({ radius: 620, color: COSMOS.blue, strength: 0.28 }).at(0, 20).opacity(a))
            for (const [k, ring] of RINGS.entries()) {
                const on = ramp(t, ring.from - 0.05, 0.8), spin = t * (0.5 - k * 0.1) * (k % 2 ? -1 : 1)
                const faint = ring3(v, [0, 0, 0], ring.a, ring.b, ring.r)
                out.push(segments(faint[half], { stroke: '#33456f', width: 1.6, opacity: 0.6 * a * (1 - on) }))
                if (on < 0.02) continue
                const bright = ring3(v, [0, 0, 0], ring.a, ring.b, ring.r, spin, on)
                const runs = bright[half]
                if (runs.length) out.push(segments(runs, { stroke: ring.color, width: half === 'front' ? 7 : 4, opacity: (half === 'front' ? 1 : 0.55) * a }).glow(half === 'front' ? 16 : 8, ring.color))
                for (let i = 0; i < 3; i++) {
                    const g = spin + i * 2.1 + t * 0.6
                    const p: Vec3 = [0, 1, 2].map((n) => (ring.a[n]! * Math.cos(g) + ring.b[n]! * Math.sin(g)) * ring.r) as unknown as Vec3
                    const q = see(v, p)
                    if (q && (q.d > 9.2) === (half === 'back')) out.push(...cloud([[q.x, q.y, 1]], '#ffffff', half === 'front' ? 6 : 4, a * on, 12))
                }
            }
            return out
        }))
    })
    const back = orbit('back'), front = orbit('front')
    const phoneFace = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, -1, T.systems, 0.35, 0.2), (a) => {
            const q = see(phoneView(t), [0, -0.12, 0.1])
            return q ? padlock(q.x, q.y, 84, COSMOS.emerald).map((node) => node.glow(10, COSMOS.emerald).opacity(a)) : []
        }))
    })
    const scam = dynamic(() => {
        const t = clock.value, u = (t - T.ignore - 0.1) / 2.6
        if (u <= 0 || u >= 1.2) return []
        const meet = 0.55, away = (u - meet) / (1.2 - meet)
        const x = u < meet ? mix(780, 590, smooth(u / meet)) : mix(590, 770, away), y = u < meet ? 20 : 20 - 330 * Math.pow(away, 1.2)
        const flash = Math.exp(-(((u - meet) / 0.06) ** 2))
        return group(
            ...seen(flash, (f) => [halo({ radius: 260, color: COSMOS.rose, strength: 0.8 }).at(400, 20).opacity(f)]),
            group(
                rect(318, 116, { fill: '#2b1020', stroke: COSMOS.rose, width: 3, radius: 22 }).glow(14, COSMOS.rose),
                txt('Move your coins', 0, -22, 31, COSMOS.rose, 'sans'), txt('NOW!', 0, 24, 31, COSMOS.rose, 'sans'),
            ).rotate(u < meet ? 0 : -0.5 * (u - meet)).at(x, y).opacity(Math.min(clamp01(u * 6), clamp01((1.2 - u) * 4))),
        )
    })
    const phoneWords = dynamic(() => {
        const t = clock.value, all = win(t, -1, T.systems)
        const say = (from: number, y: number, head: string, color: string) => seen(Math.min(all, ramp(t, from - 0.05)), (a) => [title(head, -868, y, 56, color, 'left').opacity(a)])
        return group(
            ...seen(all * (1 - ramp(t, T.updates - 0.35, 0.2)), (a) => [title('So what now?', -868, 20, 84, COSMOS.ink, 'left').opacity(a)]),
            ...say(T.updates, -120, 'Install updates', COSMOS.cyan), ...say(T.messenger, 10, 'Encrypted', COSMOS.emerald), ...say(T.messenger, 76, 'messenger', COSMOS.emerald), ...say(T.alerts, 206, 'Bank alerts on', COSMOS.gold),
            ...seen(Math.min(all, ramp(t, T.ignore - 0.05)), (a) => [title('Never type a seed phrase because of a rumor', 0, 462, 48, COSMOS.rose).opacity(a)]),
        )
    })

    // ── Systems: two strands, and one of them can fail ──────────────────────
    const helix = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.systems - 0.12, T.swap, 0.3, 0.2), (a) => {
            const u = t - T.systems, [bx, by, bz] = breath(t, 0.2)
            const low = smooth((t - T.ssh + 1.1) / 1.1), cy = mix(40, -150, low)
            const v = cam([mix(-3.4, 1.6, smooth(u / 14)) + bx, mix(-7.6, -9.4, low) + by, 1.3 + bz], [0, 0, 0], 1180, 0, cy)
            const bright = mix(0.35, 1, ramp(t, T.hybrid, 0.8)), failed = ramp(t, T.fall, 0.6) * (1 - ramp(t, T.ssh - 0.3, 0.8)), held = ramp(t, T.holds, 0.5)
            const out: Node[] = [halo({ radius: 640, color: COSMOS.violet, strength: 0.16 + 0.16 * held * failed }).scale([1.6, 0.6]).at(0, cy).opacity(a)]
            const point = (w: number, phase: number): Vec3 => { const x = -11 + w * 22, g = w * 30 - t * 1.5 + phase; return [x, Math.cos(g) * 0.95, Math.sin(g) * 0.95] }
            type Piece = { d: number; run: Vec[]; color: string; width: number; opacity: number; glow: number }
            const pieces: Piece[] = []
            for (const [n, phase] of [0, Math.PI].entries()) {
                const weak = n === 1 ? failed : 0
                for (let i = 0; i < 260; i++) {
                    if (weak > 0.3 && (i + Math.floor(t * 6)) % 4 < 2) continue
                    const p = see(v, point(i / 260, phase)), q = see(v, point((i + 1) / 260, phase))
                    if (!p || !q || Math.abs(p.x) > 1080) continue
                    const near = clamp01((10.4 - p.d) / 3.2)
                    const jolt = weak * 7 * Math.sin(i * 3.1 + t * 31)
                    pieces.push({ d: p.d, run: [[p.x, p.y + jolt], [q.x, q.y + jolt]], color: n === 0 ? COSMOS.violet : weak > 0.5 ? COSMOS.amber : COSMOS.emerald, width: 2.4 + near * 7, opacity: (0.28 + 0.72 * near) * bright * (1 - 0.55 * weak), glow: near > 0.45 ? 12 : 0 })
                }
            }
            const bins = new Map<string, { item: Piece; runs: Vec[][] }>()
            for (const piece of pieces) {
                const key = `${piece.color}${Math.round(piece.width)}${piece.glow}`
                const bin = bins.get(key)
                if (bin) bin.runs.push(piece.run); else bins.set(key, { item: piece, runs: [piece.run] })
            }
            for (const { item, runs } of [...bins.values()].sort((p, q) => p.item.width - q.item.width)) {
                const node = segments(runs, { stroke: item.color, width: Math.round(item.width), opacity: item.opacity * a })
                out.push(item.glow ? node.glow(item.glow, item.color) : node)
            }
            if (t > T.hybrid) {
                const photons: [number, number, number][] = []
                for (let i = 0; i < 9; i++) { const q = see(v, [-11 + (((t * 0.16 + i / 9) % 1) * 22), 0, 0]); if (q) photons.push([q.x, q.y, q.k / 130]) }
                out.push(...cloud(photons, '#ffffff', 6.5, a, 14))
            }
            return out
        }))
    })
    const JOBS = [
        { from: T.ssh, x: -560, head: 'SSH keys', now: 'Ed25519' },
        { from: T.secret, x: 0, head: 'Secrets', now: 'rotated' },
        { from: T.sign, x: 560, head: 'Signatures', now: 'inventoried' },
    ]
    const jobs = dynamic(() => {
        const t = clock.value, all = win(t, T.systems + 0.25, T.swap), Y = 222, RAD = 128
        return group(
            ...seen(Math.min(all, ramp(t, T.hybrid + 0.3)), (a) => [
                txt('X25519', -800, -430, 40, COSMOS.violet, 'sans', 'left').opacity(a),
                txt('ML-KEM-768', 800, -430, 40, t > T.fall + 0.2 && t < T.ssh ? COSMOS.amber : COSMOS.emerald, 'sans', 'right').opacity(a),
            ]),
            ...seen(Math.min(all, ramp(t, T.hybrid + 0.6)) * (1 - ramp(t, T.fall - 0.1, 0.2)), (a) => [title('Break both, or get nothing', 0, -430, 60).opacity(a)]),
            ...seen(Math.min(all, win(t, T.fall + 0.15, T.ssh - 0.2)), (a) => [title('If one falls, the other holds', 0, -430, 60, COSMOS.violet).opacity(a)]),
            ...JOBS.flatMap((job) => seen(Math.min(all, ramp(t, T.ssh - 0.5)), (a) => {
                // Each key is a coin that turns over.
                const named = ramp(t, job.from - 0.1), flip = smooth((t - job.from - 0.3) / 0.8) * Math.PI, w = Math.cos(flip), done = w < 0
                const color = done ? COSMOS.emerald : COSMOS.rose, b = a * mix(0.4, 1, named), wide = Math.max(0.02, Math.abs(w))
                const oval = Array.from({ length: 81 }, (_, i): Vec => { const g = (i / 80) * Math.PI * 2; return [job.x + Math.cos(g) * RAD * wide, Y + Math.sin(g) * RAD] })
                return [
                    halo({ radius: 250, color, strength: 0.28 }).at(job.x, Y).opacity(b),
                    new Node(polyPath(oval, true)).fill(done ? '#0c2823' : '#2a1020', 0.9).stroke(color, 6).glow(14, color).opacity(b),
                    ...(wide > 0.35 ? [title(done ? job.now : 'RSA', job.x, Y, done ? 42 : 56, color).scale([wide, 1]).opacity(b)] : []),
                    ...seen(a * named, (k) => [title(job.head, job.x, Y + 190, 46).opacity(k)]),
                ]
            })),
        )
    })

    // ── The lock that changes its core ──────────────────────────────────────
    const go = (t: number): number => smooth((t - T.swappable + 0.15) / 0.9), leave = (t: number): number => smooth((t - T.swappable - 0.5) / 1.3)
    const arrive = (t: number): number => smooth((t - T.swappable - 0.7) / 1.3), seat = (t: number): number => smooth((t - T.swappable - 1.8) / 0.8), turn = (t: number): number => smooth((t - T.swappable - 2.5) / 0.7)
    const lockEye = (t: number): Vec3 => { const k = smooth((t - T.swap) / Math.max(1, length - T.swap)); return [mix(3.2, -2.0, k), mix(-8.6, -9.4, k), mix(1.5, 0.9, k)] }
    const oldAt = (t: number): Vec3 => [leave(t) * 3.5, -go(t) * 1.7 + leave(t) * 0.5, -0.08 - leave(t) * 0.1]
    const newAt = (t: number): Vec3 => [-(1 - arrive(t)) * 5.4, -(1 - seat(t)) * 1.7, -0.08]
    const solidLock = solid3d({
        eye: (time) => lockEye(own(time)), target: [0, 0, 0.45], lens: 1350, center: [0, -40], tone: 'film', detail: 1, exposure: 0.88, soft: 0.05,
        sun: { from: [-0.68, -0.5, 0.75], color: '#ffefdf', strength: 3.0 }, sky: { top: '#c9ced9', horizon: '#8d94a5', ground: '#12151f', strength: 0.68 }, corners: { strength: 0.85, reach: 0.3 },
    }).add(
        part3d(BODY, { color: '#b9bfcb', metal: 0.95, rough: 0.33 }, pose3d({ at: [0, 0.43, 0] }, FACE)),
        part3d(LIP, { color: '#e6b655', metal: 1, rough: 0.28 }, pose3d({ at: [0, -0.43, -0.08] }, FACE)),
        part3d(SHACKLE, { color: '#d3d8e2', metal: 1, rough: 0.2 }),
        part3d(lathe([[0.66, 0], [0, 0]], { sides: 60 }), { color: '#05070c', rough: 1 }, pose3d({ at: [0, 0.4, -0.08] }, FACE)),
        rig3d([part3d(CORE, { color: '#e0506e', metal: 0.55, rough: 0.34, glow: 0.22 }), part3d(KEYWAY, { color: '#14060b', rough: 0.9 })], (time) => { const t = own(time); return pose3d({ at: oldAt(t) }, { turn: [0, 0, leave(t) * 0.9] }, FACE) }),
        rig3d([part3d(CORE, { color: '#1f8f72', metal: 0.6, rough: 0.3, glow: 0.18 }), part3d(STUDS, { color: '#9dffdf', metal: 0.2, rough: 0.3, glow: 0.8 })], (time) => { const t = own(time); return pose3d({ at: newAt(t) }, FACE, { turn: [0, 0, turn(t) * Math.PI / 2] }) }),
    )
    const lockAir = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.swap - 0.12, 99, 0.3), (a) => {
            const v = cam(lockEye(t), [0, 0, 0.45], 1350, 0, -40), old = see(v, oldAt(t)), fresh = see(v, newAt(t)), on = turn(t)
            return [
                halo({ radius: 700, color: on > 0.5 ? COSMOS.emerald : COSMOS.blue, strength: 0.26 }).at(0, -40).opacity(a),
                ...(old ? [halo({ radius: 300, color: COSMOS.rose, strength: 0.4 }).at(old.x, old.y).opacity(a)] : []),
                ...(fresh && Math.abs(fresh.x) < 1200 ? [halo({ radius: 320, color: COSMOS.emerald, strength: 0.45 }).at(fresh.x, fresh.y).opacity(a)] : []),
            ]
        }))
    })
    const swapWords = dynamic(() => {
        const t = clock.value, all = win(t, T.swap + 0.3, 99)
        return group(
            ...seen(all, (a) => [title('Make the lock swappable', 0, -462, 62).opacity(a)]),
            ...seen(Math.min(all, ramp(t, T.swappable + 1.4)), (a) => [txt('RSA out', 640, 290, 38, COSMOS.rose, 'sans').opacity(a)]),
            ...seen(Math.min(all, ramp(t, T.swappable + 2.4)), (a) => [txt('post-quantum in', -560, 220, 38, COSMOS.emerald, 'sans').opacity(a)]),
            ...seen(Math.min(all, ramp(t, T.plan + 1.2)), (a) => [txt('sensitive federal systems: 2030 and 2031', -330, 300, 28, COSMOS.muted, 'sans').opacity(a)]),
            ...seen(Math.min(all, ramp(t, T.plan - 0.1)), (a) => {
                const k = ramp(t, T.plan, 3), X = (year: number) => mix(-620, 620, (year - 2026) / 9)
                return [
                    segments([[[X(2026), 352], [X(2035), 352]]], { stroke: '#34446e', width: 4 }).opacity(a),
                    segments([[[X(2026), 352], [mix(X(2026), X(2035), k), 352]]], { stroke: COSMOS.amber, width: 6 }).glow(14, COSMOS.amber).opacity(a),
                    ...[2026, 2030, 2035].map((year) => circle(11, { fill: X(year) <= mix(X(2026), X(2035), k) + 2 ? COSMOS.amber : '#10172a', stroke: COSMOS.amber, width: 3 }).at(X(year), 352).opacity(a)),
                    txt('2026', X(2026), 408, 34, COSMOS.ink, 'sans').opacity(a), txt('NIST IR 8547', X(2026), 454, 30, COSMOS.muted, 'sans').opacity(a),
                    txt('after 2030', X(2030), 408, 34, COSMOS.ink, 'sans').opacity(a), txt('RSA and curves deprecated', X(2030), 454, 30, COSMOS.amber, 'sans').opacity(a),
                    txt('after 2035', X(2035), 408, 34, COSMOS.ink, 'sans').opacity(a), txt('disallowed', X(2035), 454, 30, COSMOS.rose, 'sans').opacity(a),
                ]
            }),
        )
    })

    back.zIndex(1); phone.zIndex(2); for (const node of [front, phoneFace, scam]) node.zIndex(3)
    for (const node of [phoneWords, jobs, swapWords]) node.zIndex(6)
    s.add(back, front, phoneFace, scam, phoneWords, helix, jobs, lockAir, swapWords)
    c.at(0, () => s.play(clock.to(length, { duration: length, ease: linear })))
    c.at(0, () => s.play(fadeIn(phone, { duration: 0.22 })))
    c.at(T.systems - 0.24, () => s.play(fadeOut(phone, { duration: 0.24 })))
    c.at(T.swap - 0.12, () => s.play(fadeIn(solidLock, { duration: 0.3 })))
    c.at(T.swappable + 3.0, () => { const q = see(cam(lockEye(T.swappable + 3.0), [0, 0, 0.45], 1350, 0, -40), [0, -0.5, -0.08])!; s.play(impact([q.x, q.y], { color: COSMOS.emerald, duration: 0.9 })) })
}
