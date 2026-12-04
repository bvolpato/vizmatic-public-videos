import {
    Node, circle, curve3d, dynamic, fadeOut, group, halo, impact, line, linear, points3d, polyPath, polygons, rays, rect, scene3d, segments,
    type SceneFunction, type Vec, type Vec3,
} from 'vizmatic/stage'
import { COSMOS } from '../../../factory/style'
import { at, browser, clamp01, cloud, mix, padlock, ramp, rand, seen, smooth, title, txt, win } from '../kit'
import { breath, cam, crate, dot3, ring3, see, unit, wires, type Cam } from '../space'
import { ROOTS } from '../math'

// The 113 root keys on one globe. Key number n is at spot 47 n mod 113, so that neighbors in the list are far from each other.
const R = 2.75
const STARS = [...ROOTS].map((kind, n) => {
    const i = (n * 47) % ROOTS.length
    const z = 1 - (2 * (i + 0.5)) / ROOTS.length, a = i * 2.399963, ring = Math.sqrt(1 - z * z)
    return { kind, at: [R * ring * Math.cos(a), R * ring * Math.sin(a), R * z] as Vec3 }
})
const of = (kind: string): Vec3[] => STARS.filter((star) => star.kind === kind).map((star) => star.at)
const FALLEN = STARS.find((star) => star.kind === 'B' && star.at[1] < -1.5 && Math.abs(star.at[2]) < 1.4)!.at
/** An arc of light over the globe, from one key to another. */
const arc = (a: Vec3, b: Vec3, u: number): Vec3 => {
    const p = unit(a), q = unit(b), g = Math.acos(Math.max(-0.995, Math.min(0.9999, dot3(p, q)))), s = Math.sin(g)
    const m = unit([0, 1, 2].map((k) => (p[k]! * Math.sin((1 - u) * g) + q[k]! * Math.sin(u * g)) / s) as unknown as Vec3), r = R + Math.sin(Math.PI * u) * 0.28 * (0.4 + g)
    return [m[0] * r, m[1] * r, m[2] * r]
}
const ARCS = Array.from({ length: 34 }, (_, i) => [STARS[(i * 29 + 3) % 113]!.at, STARS[(i * 53 + 17) % 113]!.at] as const)
const REACH = Array.from({ length: 30 }, (_, i) => STARS[(i * 37 + 5) % 113]!.at)

const GLOBE_X = 440
const GLOBE_Y = -44

export const breaks: SceneFunction = (s, c) => {
    const clock = s.value(0)
    const length = c.end - c.start - 0.3
    const T = {
        roots: at(c, 'one hundred thirteen'),
        twenty: at(c, 'and twenty are'),
        crack: at(c, 'Crack one'),
        sign: at(c, 'sign a fake'),
        almost: at(c, 'almost any website'),
        same: at(c, 'The same kind of key') - 0.4,
        updates: at(c, 'software updates'),
        boot: at(c, 'boot code'),
        tokens: at(c, 'login tokens'),
        forgery: at(c, 'A forgery would'),
        old: at(c, 'And old secrets') - 0.4,
        sessions: at(c, 'recorded sessions'),
        back: at(c, 'and no update'),
    }

    // ── The globe of trust ──────────────────────────────────────────────────
    const globe = scene3d({
        theta: -1.95, phi: 1.3, distance: 12.4, unit: 122, perspective: true,
        ambient: 0.4, shine: 0.3, brightness: 1.1, fog: 0.4, focus: [0, 0, 0],
    }).at(GLOBE_X, GLOBE_Y)
    const ringAt = (z: number) => curve3d((u): Vec3 => { const r = Math.sqrt(R * R - z * z), a = u * Math.PI * 2; return [r * Math.cos(a), r * Math.sin(a), z] }, 0, 1, { color: '#4467b3', width: 1.3, opacity: 0.5, samples: 200 })
    const meridian = (turn: number) => curve3d((u): Vec3 => { const a = u * Math.PI * 2; return [R * Math.cos(a) * Math.cos(turn), R * Math.cos(a) * Math.sin(turn), R * Math.sin(a)] }, 0, 1, { color: '#4467b3', width: 1.3, opacity: 0.42, samples: 200 })
    globe.add(
        ...[-2.1, -1.1, 0, 1.1, 2.1].map(ringAt), ...[0.2, 0.83, 1.46, 2.09, 2.72].map(meridian),
        points3d(of('A'), { color: COSMOS.cyan, radius: 7, glow: 10, opacity: 0.85 }),
        points3d(of('E'), { color: COSMOS.violet, radius: 7, glow: 10, opacity: 0.85 }),
        points3d(() => (clock.value < T.twenty - 0.1 ? of('B') : []), { color: COSMOS.cyan, radius: 7, glow: 10, opacity: 0.85 }),
        points3d(() => (clock.value < T.twenty - 0.1 ? [] : of('B')), { color: COSMOS.rose, radius: 11, glow: 20, blend: 'screen' }),
    )
    const air = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, -1, T.same, 0.5), (a) => {
            const bad = ramp(t, T.crack + 0.2, 1)
            return [
                halo({ radius: 660, color: COSMOS.blue, strength: 0.36 }).at(GLOBE_X, GLOBE_Y).opacity(a * (1 - bad * 0.7)),
                ...(bad > 0.02 ? [halo({ radius: 660, color: COSMOS.rose, strength: 0.4 }).at(GLOBE_X, GLOBE_Y).opacity(a * bad)] : []),
            ]
        }))
    })
    const trust = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, 0.3, T.same), (a) => {
            const flat = (from: Vec3, to: Vec3, u0: number, u1: number): Vec[] => Array.from({ length: 41 }, (_, i) => { const p = globe.stagePoint(arc(from, to, mix(u0, u1, i / 40))); return [p[0], p[1]] as Vec })
            const calm: Vec[][] = [], bad: Vec[][] = [], lights: [number, number, number][] = []
            ARCS.forEach(([from, to], i) => {
                const u = (t * 0.32 + rand(i, 3)) % 1.4
                if (u < 1.25) calm.push(flat(from, to, clamp01(u - 0.3), clamp01(u)))
            })
            const spread = t - T.sign
            if (spread > 0) REACH.forEach((to, i) => {
                const k = smooth((spread - rand(i, 5) * 1.1) / 0.9)
                if (k < 0.02) return
                bad.push(flat(FALLEN, to, 0, k))
                const u = (t * 0.6 + rand(i, 6)) % 1, p = globe.stagePoint(arc(FALLEN, to, u * k))
                lights.push([p[0], p[1], 1])
            })
            const nodes: Node[] = [segments(calm, { stroke: COSMOS.cyan, width: 2.2, opacity: 0.5 * a * (1 - 0.6 * ramp(t, T.crack, 0.6)) }).glow(8, COSMOS.cyan)]
            if (bad.length) nodes.push(segments(bad, { stroke: COSMOS.rose, width: 2.8, opacity: 0.75 * a }).glow(12, COSMOS.rose), ...cloud(lights, '#ffffff', 4.5, a, 10))
            return nodes
        }))
    })
    const flares = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.twenty - 0.1, T.same), (a) => of('B').map((place, i) => {
            const [x, y] = globe.stagePoint(place), k = (t * 0.7 + i * 0.13) % 1
            return circle(12 + k * 30, { fill: null, stroke: COSMOS.rose, width: 2 }).at(x, y).opacity((1 - k) * 0.6 * a)
        })))
    })
    const beamTo: Vec = [-268, 30]
    const beam = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.crack, T.same), (a) => {
            const [x, y] = globe.stagePoint(FALLEN), k = ramp(t, T.crack + 0.2, 0.9)
            const end: Vec = [mix(x, beamTo[0], k), mix(y, beamTo[1], k)]
            return [
                rays({ radius: 330, count: 18, color: COSMOS.rose, strength: 0.6, seed: 9 }).at(x, y).opacity(a),
                line([x, y], end, { stroke: COSMOS.rose, width: 12, opacity: 0.35 }).blur(8).opacity(a).set('blend', 'screen'),
                line([x, y], end, { stroke: '#ffd3dc', width: 3.4 }).glow(16, COSMOS.rose).opacity(a).set('blend', 'screen'),
                circle(9, { fill: '#ffffff', stroke: null }).at(x, y).glow(24, COSMOS.rose).opacity(a),
                ...(k > 0.98 ? cloud([0, 1, 2, 3].map((i) => { const u = (t * 0.8 + i / 4) % 1; return [mix(x, beamTo[0], u), mix(y, beamTo[1], u), 1] as const }), '#ffffff', 5, a, 12) : []),
            ]
        }))
    })
    const site = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, -1, T.same, 0.4), (a) => {
            const forged = ramp(t, T.sign + 0.3, 0.5), color = forged > 0.5 ? COSMOS.rose : COSMOS.emerald
            const nodes = [
                halo({ radius: 420, color, strength: 0.2 }).at(-580, 30),
                ...browser(-580, 30, 620, 430, color, 'https://bank.example', COSMOS.emerald),
                ...padlock(-580, -56, 76, COSMOS.emerald),
                txt('Certificate: valid', -580, 40, 42, COSMOS.emerald, 'sans'),
                rect(410, 64, { fill: forged > 0.5 ? '#2b1020' : '#0d2622', stroke: color, width: 2.4, radius: 14 }).at(-580, 136),
                txt(forged > 0.5 ? 'server: attacker' : 'server: your bank', -580, 136, 32, color, 'mono'),
            ]
            return nodes.map((node) => node.opacity(a * (node.get('opacity') ?? 1)))
        }))
    })
    const globeWords = dynamic(() => {
        const t = clock.value, all = win(t, 0.1, T.same)
        return group(
            ...seen(all * (1 - ramp(t, T.sign, 0.3)), (a) => [title('Identity breaks first', -580, -300, 66).opacity(a)]),
            ...seen(Math.min(all, ramp(t, T.sign + 0.4)), (a) => [title('A forged identity', -580, -300, 66, COSMOS.rose).opacity(a)]),
            ...seen(Math.min(all, ramp(t, T.roots - 0.1)) * (1 - ramp(t, T.twenty - 0.25, 0.16)), (a) => [
                title('113 root keys', GLOBE_X, 454, 50).opacity(a),
            ]),
            ...seen(Math.min(all, ramp(t, T.twenty)), (a) => [
                title('20 of 113 are RSA-2048', GLOBE_X, 446, 50, COSMOS.rose).opacity(a),
                txt('54 more are RSA-4096', GLOBE_X, 500, 30, COSMOS.cyan, 'sans').opacity(a),
            ]),
            ...seen(Math.min(all, ramp(t, T.almost - 0.2)), (a) => [
                txt('One root can vouch for almost any name.', -580, 326, 32, COSMOS.ink, 'sans').opacity(a),
                txt('It must appear in public logs.', -580, 374, 30, COSMOS.muted, 'sans').opacity(a),
            ]),
        )
    })

    // ── The portal: a forgery passes as the real thing does ─────────────────
    const LANES = [
        { x: -4.3, name: 'Software updates', from: T.updates },
        { x: 0, name: 'Boot code', from: T.boot },
        { x: 4.3, name: 'Login tokens', from: T.tokens },
    ]
    const GATE_Y = 5, SPEED = 5.2, GAP = 4.2
    const tunnelView = (t: number): Cam => {
        const [bx, by, bz] = breath(t, 0.25)
        return cam([bx + mix(-1.6, 1.2, smooth((t - T.same) / 8)), -7.4 + by, 2.3 + bz], [0, 6, 0.3], 1080, 0, 20)
    }
    const tunnel = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.same - 0.12, T.old, 0.3, 0.2), (a) => {
            const u = t - T.same, v = tunnelView(t)
            const out: Node[] = []
            const floor: [Vec3, Vec3][] = []
            for (const lane of LANES) for (const dx of [-1, 1]) floor.push([[lane.x + dx * 1.1, -6, -1.2], [lane.x + dx * 1.1, 60, -1.2]])
            for (let i = 0; i < 22; i++) { const y = ((i * 3 - (t * SPEED) % 3) % 66); floor.push([[-7, y, -1.2], [7, y, -1.2]]) }
            out.push(...wires(v, floor, '#2b426f', 1.6, 0.5 * a))
            const fog = see(v, [0, 60, 0])
            if (fog) out.push(halo({ radius: 720, color: COSMOS.blue, strength: 0.3 }).at(fog.x, fog.y).opacity(a))
            type Item = { y: number; lane: number; bad: boolean; on: number }
            const items: Item[] = []
            LANES.forEach((lane, n) => {
                const on = mix(0.22, 1, ramp(t, lane.from - 0.15))
                for (let i = 0; i < 12; i++) {
                    const whole = i * GAP + n * 1.3 - u * SPEED, y = ((whole % (12 * GAP)) + 12 * GAP) % (12 * GAP) - 5
                    const id = i + Math.floor(whole / (12 * GAP)) * 12
                    items.push({ y, lane: n, bad: (((id + n) % 3) + 3) % 3 === 1 && t > T.forgery - 3.0, on })
                }
            })
            const rings = LANES.map((lane) => ring3(v, [lane.x, GATE_Y, 0], [1, 0, 0], [0, 0, 1], 1.62))
            const flash = LANES.map((_, n) => Math.max(0, ...items.filter((item) => item.lane === n).map((item) => Math.exp(-(((item.y - GATE_Y) / 0.8) ** 2)))))
            let drawn = false
            const gate = (): void => {
                LANES.forEach((lane, n) => {
                    const on = mix(0.3, 1, ramp(t, lane.from - 0.15)), runs = [...rings[n]!.back, ...rings[n]!.front]
                    out.push(segments(runs, { stroke: COSMOS.emerald, width: 5 + 5 * flash[n]!, opacity: on * a }).glow(14 + 20 * flash[n]!, COSMOS.emerald))
                    const m = see(v, [lane.x, GATE_Y, 0])
                    if (m) out.push(halo({ radius: 240, color: COSMOS.emerald, strength: 0.24 + 0.4 * flash[n]! }).at(m.x, m.y).opacity(on * a))
                })
                drawn = true
            }
            for (const item of items.sort((p, q) => q.y - p.y)) {
                if (!drawn && item.y < GATE_Y) gate()
                const lane = LANES[item.lane]!, fade = clamp01((44 - item.y) / 10) * clamp01((item.y + 4.8) / 1.6) * item.on * a
                if (fade < 0.02) continue
                const passed = item.y < GATE_Y, color = item.bad ? COSMOS.rose : COSMOS.cyan
                const place: Vec3 = [lane.x, item.y, -0.1 + 0.08 * Math.sin(t * 2 + item.y)]
                out.push(...crate(v, place, [1.35, 1.0, 1.0], item.bad ? '#33111f' : '#0f2036', color, fade, 2.6, item.bad ? 12 : 6))
                const mark = see(v, [lane.x, item.y - 0.52, place[2]])
                if (!mark) continue
                const k = mark.k / 100
                out.push(circle(26 * k, { fill: null, stroke: passed ? COSMOS.emerald : COSMOS.dim, width: Math.max(1.4, 4 * k) }).at(mark.x, mark.y).opacity(fade))
                if (passed) out.push(new Node(polyPath([[mark.x - 11 * k, mark.y + k], [mark.x - 2 * k, mark.y + 10 * k], [mark.x + 13 * k, mark.y - 10 * k]])).stroke(COSMOS.emerald, Math.max(1.6, 5 * k)).opacity(fade))
            }
            if (!drawn) gate()
            return out
        }))
    })
    const tunnelWords = dynamic(() => {
        const t = clock.value, all = win(t, T.same + 0.3, T.old)
        return group(
            ...LANES.flatMap((lane) => seen(Math.min(all, ramp(t, lane.from - 0.1)), (a) => { const q = see(tunnelView(t), [lane.x, GATE_Y, 2.35]); return q ? [title(lane.name, q.x, q.y, 42).opacity(a)] : [] })),
            ...seen(win(t, T.forgery - 0.1, T.old), (a) => [title('Rose is forged. The check cannot tell.', 0, -440, 62, COSMOS.rose).opacity(a)]),
        )
    })

    // ── The archive: old envelopes open ─────────────────────────────────────
    const ROW = 13, COL = 17
    const archive = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.old - 0.12, 99, 0.3), (a) => {
            const u = t - T.old, v = cam([mix(-1.8, 1.6, smooth(u / 8.5)), -7.6 + u * 0.22, 3.5 - u * 0.06], [0, 7, 0.1], 1180)
            const out: Node[] = []
            const front = (t - T.sessions) * 5.4 - 1
            const end = see(v, [0, Math.max(1, Math.min(40, front)), 0.4])
            if (end && t > T.sessions - 0.2) out.push(halo({ radius: 760, color: COSMOS.gold, strength: 0.42 }).scale([1.5, 0.42]).at(end.x, end.y).opacity(a * ramp(t, T.sessions - 0.2, 0.6) * (1 - 0.5 * ramp(t, T.back, 1))))
            for (let row = ROW - 1; row >= 0; row--) {
                const y = row * 2.0, body: Record<string, Vec[][]> = {}, lines: Record<string, Vec[][]> = {}, light: Vec[][] = [], paper: Vec[][] = []
                const haze = clamp01(1.15 - row / (ROW + 2))
                for (let col = 0; col < COL; col++) {
                    const x = (col - (COL - 1) / 2) * 1.62 + (row % 2) * 0.81, bob = 0.07 * Math.sin(t * 1.5 + col * 1.3 + row)
                    const open = ramp(front, y + Math.abs(x) * 0.12 + rand(row * 31 + col) * 1.4, 2.4)
                    const color = open > 0.35 ? COSMOS.gold : COSMOS.blue
                    const w = 0.56, h = 0.36
                    const p = (dx: number, dz: number): Vec | null => { const q = see(v, [x + dx, y, dz + bob]); return q && Math.abs(q.x) < 1200 ? [q.x, q.y] : null }
                    const corners = [p(-w, -h), p(w, -h), p(w, h), p(-w, h)], tip = p(0, mix(-0.08, 0.86, smooth(open)))
                    if (corners.some((q) => !q) || !tip) continue
                    ;(body[color] ??= []).push(corners as Vec[])
                    ;(lines[color] ??= []).push([corners[3] as Vec, tip, corners[2] as Vec])
                    if (open > 0.3) {
                        const rise = smooth((open - 0.3) / 0.7) * 0.42
                        const q = [p(-w * 0.8, h * 0.2 + rise), p(w * 0.8, h * 0.2 + rise), p(w * 0.8, h + rise * 1.1), p(-w * 0.8, h + rise * 1.1)]
                        if (!q.some((m) => !m)) paper.push(q as Vec[])
                        const top = p(0, 1.9 + rise), base = p(0, h)
                        if (top && base && open > 0.6) light.push([base, top])
                    }
                }
                if (light.length) out.push(segments(light, { stroke: COSMOS.gold, width: Math.max(2, 15 - row), opacity: 0.1 * haze * a }).blur(7).set('blend', 'screen'))
                if (paper.length) out.push(polygons(paper, { fill: '#fff3d0', stroke: null, opacity: 0.55 * haze * a }))
                for (const [color, list] of Object.entries(body)) out.push(polygons(list, { fill: color === COSMOS.gold ? '#1d170a' : '#0e1730', stroke: color, width: Math.max(1.2, 2.8 - row * 0.12), opacity: haze * a }))
                for (const [color, list] of Object.entries(lines)) { const node = segments(list, { stroke: color, width: Math.max(1.2, 2.8 - row * 0.12), opacity: haze * a }); out.push(color === COSMOS.gold ? node.glow(8, color) : node) }
            }
            return out
        }))
    })
    const archiveWords = dynamic(() => {
        const t = clock.value, all = win(t, T.old + 0.3, 99)
        return group(
            ...seen(all, (a) => [title('Recorded then. Readable later.', 0, -440, 66).opacity(a)]),
            ...seen(Math.min(all, ramp(t, T.back)), (a) => [title('No patch can pull them back.', 0, 462, 54, COSMOS.gold).opacity(a)]),
        )
    })

    for (const copy of [trust, flares, beam, globeWords]) copy.zIndex(4)
    s.add(air, site, globe, trust, flares, beam, globeWords, tunnel, tunnelWords, archive, archiveWords)
    c.at(0, () => s.play(clock.to(length, { duration: length, ease: linear })))
    c.at(0.05, () => s.play(globe.orbit({ theta: -1.32, phi: 1.12 }, { duration: T.same - 0.1, ease: linear })))
    c.at(T.crack, () => { const p = globe.stagePoint(FALLEN); s.play(impact([p[0], p[1]], { color: COSMOS.rose, duration: 1.1 })) })
    c.at(T.same - 0.02, () => s.play(fadeOut(globe, { duration: 0.22 })))
}
