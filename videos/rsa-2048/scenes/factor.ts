import {
    Node, dynamic, fadeIn, group, halo, line3d, linear, parametricSurface, point3d, polyPath, scene3d,
    type SceneFunction, type Vec, type Vec3,
} from 'vizmatic/stage'
import { COSMOS } from '../../../factory/style'
import { at, blockCell, clamp01, cloud, digitField, mix, ramp, rand, seen, smooth, title, txt, win, type DigitMark } from '../kit'
import { breath, cam, flight, mix3, see, wires, type Cam } from '../space'
import { RSA_896, RSA_896_P, RSA_896_Q, SIEVE, TOY, log10Work } from '../math'

// ── Squares of lamps in space: N lamps, and what is left over ───────────────
const STEP = 0.135
interface Square { readonly main: Vec3[]; readonly left: Vec3[]; readonly mid: Vec3 }
function square(side: number, over: number, mid: Vec3, turn: number, step: number): Square {
    const all = Array.from({ length: side * side }, (_, i): Vec3 => {
        const u = ((i % side) - (side - 1) / 2) * step, w = ((side - 1) / 2 - Math.floor(i / side)) * step
        return [mid[0] + u * Math.cos(turn), mid[1] + u * Math.sin(turn), mid[2] + w]
    })
    return { main: all.slice(0, side * side - over), left: all.slice(side * side - over), mid }
}
const A = square(SIEVE.a, SIEVE.leftA, [-5.5, 0.5, 0.25], 0.5, STEP)
const B = square(SIEVE.b, SIEVE.leftB, [5.5, 0.5, 0.25], -0.5, STEP * 0.95)
const C = square(SIEVE.root, 0, [0, -1.2, 0.3], 0, STEP)
const GLOBE = A.main.map((_, m): Vec3 => {
    const z = 1 - (2 * (m + 0.5)) / TOY.n, r = Math.sqrt(1 - z * z), a = m * 2.399963
    return [Math.cos(a) * r * 2.5, Math.sin(a) * r * 2.5, z * 2.5 + 0.2]
})

// ── The hall: 2,048 lamps, one for each GPU ─────────────────────────────────
const HALL = Array.from({ length: 2048 }, (_, i) => {
    const wall = i % 2 ? 1 : -1, k = i >> 1, bay = Math.floor(k / 32), slot = k % 32
    return { p: [wall * 2.5, bay * 1.15 + 1 + (slot % 2) * 0.36, 2.15 - Math.floor(slot / 2) * 0.27] as Vec3, bay }
})
const RACKS: [Vec3, Vec3][] = Array.from({ length: 33 }, (_, b) => b * 1.15 + 0.7).flatMap((y): [Vec3, Vec3][] => [-2.5, 2.5].flatMap((x): [Vec3, Vec3][] => [
    [[x, y, -2.3], [x, y, 2.5]],
]))
const RAILS: [Vec3, Vec3][] = [-2.5, 2.5].flatMap((x): [Vec3, Vec3][] => [[[x, -6, 2.5], [x, 38, 2.5]], [[x, -6, -2.3], [x, 38, -2.3]]])

const N_DIGITS = [...RSA_896].map(Number)
const P_DIGITS = [...RSA_896_P].map(Number)
const Q_DIGITS = [...RSA_896_Q].map(Number)

// ── The mountain: its crest is the power of ten of the work, along the size of the key ──────────────
const BITS0 = 620, LAND0 = 330, BITS1 = 2460
const bitsX = (bits: number): number => ((bits - BITS0) / (2048 - BITS0)) * 10 - 5.2
const heightOf = (bits: number): number => {
    const h = Math.max(0.04, ((log10Work(Math.min(bits, 2048)) + 3.8) / 14.34) * 4.9)
    // Past 2,048 bits, the land goes down. That side is a drawing, and has no data.
    return bits <= 2048 ? h : h * Math.exp(-(((bits - 2048) / 190) ** 2))
}
const wave = (x: number, y: number): number => Math.sin(x * 2.1 + y * 1.3) * 0.5 + Math.sin(x * 4.7 - y * 3.1 + 1.7) * 0.27 + Math.sin(x * 9.3 + y * 7.9 + 0.6) * 0.14 + Math.sin(x * 17 - y * 13) * 0.07
function land(u: number, v: number): Vec3 {
    const bits = LAND0 + u * (BITS1 - LAND0), x = bitsX(bits), y = (v - 0.5) * 8.4, far = Math.abs(y)
    const fall = Math.exp(-Math.pow(far / 1.5, 1.35)), ridge = 1 + 0.34 * wave(x * 1.3, y * 1.6) * Math.min(1, far * 1.2)
    return [x, y, heightOf(bits) * fall * ridge + 0.16 * wave(x * 2.2 + 4, y * 2) * Math.min(1, far) - 0.1]
}
const CLIMB = [896, 2048].map((bits) => ({ bits, top: [bitsX(bits), 0, heightOf(bits)] as Vec3 }))

export const factor: SceneFunction = (s, c) => {
    const clock = s.value(0)
    const length = c.end - c.start - 0.3
    const T = {
        a: at(c, 'Thirty-five squared') - 0.15,
        b: at(c, 'Thirty-seven squared') - 0.15,
        six: at(c, 'Six times') - 0.1,
        perfect: at(c, 'a perfect square'),
        prime: at(c, 'a secret prime'),
        september: at(c, 'In September') - 0.4,
        bits: at(c, 'factored eight'),
        ten: at(c, 'in ten days'),
        gpus: at(c, 'on up to'),
        mountain: at(c, 'But two thousand forty-eight bits') - 0.4,
        trillion: at(c, 'about one trillion'),
        need: at(c, 'Breaking every key') - 0.1,
        algorithm: at(c, 'a new algorithm'),
        quantum: at(c, 'a quantum computer'),
    }
    const view = (t: number): Cam => {
        const v = flight([
            { t: 0, eye: [2.6, -13.4, 2.2], target: [0, 0, 0.2], lens: 1330 },
            { t: T.a + 1, eye: [-2.4, -13.4, 1.3], target: [-0.8, 0, 0.1], lens: 1400 },
            { t: T.b + 1, eye: [1.8, -13.8, 1.2], target: [0.3, 0, 0], lens: 1400 },
            { t: T.perfect, eye: [0, -13.2, 0.9], target: [0, 0, -0.05], lens: 1400 },
            { t: T.september, eye: [0.3, -12.8, 0.7], target: [0, 0, -0.1], lens: 1400 },
        ], t), [x, y, z] = breath(t, 0.2)
        return { ...v, eye: [v.eye[0] + x, v.eye[1] + y, v.eye[2] + z] }
    }

    const squares = dynamic(() => {
        const t = clock.value, v = view(t)
        const shown = win(t, -1, T.september, 0.3, 0.2)
        return group(...seen(shown, (a) => {
            type P = [number, number, number]
            const put = (out: P[], p: Vec3, k = 1) => { const q = see(v, p); if (q && k > 0.02) out.push([q.x, q.y, (q.k / 95) * k]) }
            const spin = t * 0.4, cyan: P[] = [], left: P[] = [], product: P[] = []
            A.main.forEach((p, i) => {
                const k = smooth((t - T.a + 0.5 - rand(i, 5) * 0.5) / 1.2), g = GLOBE[i]!
                put(cyan, mix3([g[0] * Math.cos(spin) - g[1] * Math.sin(spin), g[0] * Math.sin(spin) + g[1] * Math.cos(spin), g[2]], p, k), mix(1.35, 0.92, k) * (0.86 + 0.14 * Math.sin(t * 2 + i * 0.21)))
            })
            const born = (list: readonly Vec3[], from: number, out: P[], size: number) => list.forEach((p, i) => {
                const k = ramp(t, from + rand(i, 5) * 0.5, 0.5)
                put(out, [p[0] + (1 - k) * 3 * Math.sign(p[0]), p[1], p[2] + (1 - k) * (rand(i, 9) - 0.5) * 3], k * size * (0.86 + 0.14 * Math.sin(t * 2 + i * 0.21)))
            })
            born(A.left, T.a + 0.5, left, 1.45)
            born(B.main, T.b, cyan, 0.9)
            born(B.left, T.b + 0.5, left, 1.15)
            if (t > T.six) C.main.forEach((to, k) => {
                const go = smooth((t - T.six - (k / 900) * 0.9) / 1.4)
                if (go <= 0.001) return
                const from = k % 2 ? B.left[k % SIEVE.leftB]! : A.left[Math.floor(k / SIEVE.leftB)]!
                const p = mix3(from, to, go), high = Math.sin(Math.PI * go)
                put(product, [p[0], p[1] - high * 2.6, p[2] + high * 1.5], mix(0.6, 1, go))
            })
            const whole = ramp(t, T.perfect, 0.4), mid = see(v, C.mid)!
            return [
                ...(t < T.a + 1 ? [halo({ radius: 620, color: COSMOS.blue, strength: 0.22 }).at(0, 10).opacity(a * (1 - ramp(t, T.a - 0.4, 0.8)))] : []),
                ...seen(whole, (w) => [halo({ radius: 640, color: COSMOS.gold, strength: 0.34 }).at(mid.x, mid.y).opacity(w * a)]),
                ...cloud(cyan, COSMOS.cyan, 5, 0.66 * a, 4),
                ...cloud(left, COSMOS.rose, 5.4, a, 10),
                ...cloud(product, whole > 0.5 ? COSMOS.gold : COSMOS.rose, 5.2, a, 9),
            ]
        }))
    })
    const squareWords = dynamic(() => {
        const t = clock.value, v = view(t), all = win(t, 0.05, T.september)
        const under = (q: Square, half: number) => see(v, [q.mid[0], q.mid[1], q.mid[2] - half])
        const a1 = under(A, 2.95), b1 = under(B, 2.95), c1 = under(C, 2.65)
        return group(
            ...seen(all * (1 - ramp(t, T.a - 0.5, 0.25)), (a) => [title('1,219  =  ?  ×  ?', 0, 440, 80, COSMOS.cyan).opacity(a)]),
            ...seen(Math.min(all, ramp(t, T.a + 0.8)), (a) => (a1 ? [title('35²  =  1,219 + 6', a1.x, a1.y, 44).opacity(a)] : [])),
            ...seen(Math.min(all, ramp(t, T.b + 0.6)), (a) => (b1 ? [title('37²  =  1,219 + 150', b1.x, b1.y, 44).opacity(a)] : [])),
            ...seen(Math.min(all, ramp(t, T.six + 0.4)), (a) => (c1 ? [title(t > T.perfect ? '6 × 150  =  30²' : '6 × 150  =  900', c1.x, c1.y, 48, t > T.perfect ? COSMOS.gold : COSMOS.rose).opacity(a)] : [])),
            ...seen(Math.min(all, ramp(t, T.prime)), (a) => [title('gcd( 35 × 37 − 30,  1,219 )  =  23', 0, -430, 64, COSMOS.gold).glow(7, COSMOS.gold).opacity(a)]),
        )
    })

    // ── The hall ────────────────────────────────────────────────────────────
    const hallView = (t: number): Cam => {
        const u = t - T.september
        return cam([0.5 * Math.sin(u * 0.5), mix(-5, 13, smooth(u / 9.5)), 0.15 + 0.1 * Math.sin(u * 0.7)], [0, 40, 0], 1050, 0, 0)
    }
    const hall = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.september - 0.12, T.mountain, 0.3, 0.2), (a) => {
            const v = hallView(t), out: Node[] = []
            const dim = mix(1, 0.16, ramp(t, T.bits - 0.1, 1))
            type P = [number, number, number]
            const near: P[] = [], far: P[] = [], idle: P[] = [], mirror: P[] = []
            HALL.forEach(({ p, bay }, i) => {
                const q = see(v, p)
                if (!q || Math.abs(q.x) > 1000 || Math.abs(q.y) > 580) return
                const on = Math.sin(t * 6 - bay * 0.55 + rand(i, 8) * 4) > -0.25 && ramp(t, T.september - 0.1 + bay * 0.04, 0.3) > 0.5
                const size = Math.min(2.4, q.k / 130)
                if (!on) idle.push([q.x, q.y, size * 0.7])
                else (q.d < 12 ? near : far).push([q.x, q.y, size])
                const m = see(v, [p[0], p[1], -4.6 - p[2]])
                if (on && m && Math.abs(m.y) < 560) mirror.push([m.x, m.y, size * 0.9])
            })
            const end = see(v, [0, 60, 0])
            if (end) out.push(halo({ radius: 560, color: COSMOS.gold, strength: 0.4 }).at(end.x, end.y).opacity(a * ramp(t, T.bits - 0.2, 1.4)), halo({ radius: 420, color: COSMOS.emerald, strength: 0.25 }).at(end.x, end.y).opacity(a))
            out.push(
                ...wires(v, RAILS, '#2c4a5e', 2, 0.6 * a * dim), ...wires(v, RACKS, '#2a4356', 1.6, 0.5 * a * dim),
                ...cloud(mirror, COSMOS.emerald, 5, 0.1 * a), ...cloud(idle, '#27463f', 5, 0.8 * a * dim),
                ...cloud(far, COSMOS.emerald, 5, 0.8 * a * dim, 5), ...cloud(near, '#b8ffe2', 5.2, a * dim, 10),
            )
            return out
        }))
    })
    const factors = dynamic(() => {
        const t = clock.value
        return group(...seen(win(t, T.bits - 0.2, T.mountain, 0.6, 0.25), (a) => {
            const k = ramp(t, T.bits + 0.5, 2.0), come = smooth((t - T.bits + 0.2) / 1.6), zoom = mix(0.55, 1, come)
            const marks: DigitMark[] = []
            const put = (d: number, i: number, count: number, y0: number, level: number, color: string) => {
                const [x, y] = blockCell(i, count, 30, 37 * zoom, 37 * zoom, 0, y0 * zoom)
                marks.push({ d, x, y, h: 25 * zoom, level: level * a, color })
            }
            N_DIGITS.forEach((d, i) => put(d, i, 270, -214, 0.72 + 0.26 * Math.sin(t * 2 - i * 0.05), COSMOS.cyan))
            const half = (digits: readonly number[], y0: number, seed: number) => digits.forEach((d, i) => {
                const show = clamp01((k * 190 - i) / 24)
                // Before its digit is known, a place shows a digit that does not stay.
                put(show >= 1 ? d : Math.floor(rand(i + Math.floor(t * 14) * 31, seed) * 10), i, 135, y0, mix(0.22, 1, show), COSMOS.gold)
            })
            half(P_DIGITS, 88, 1)
            half(Q_DIGITS, 306, 2)
            return digitField(marks, 2.6, 6)
        }))
    })
    const hallWords = dynamic(() => {
        const t = clock.value, all = win(t, T.september + 0.3, T.mountain)
        return group(
            ...seen(all, (a) => [
                title('RSA-896, factored September 19, 2026', 0, -452, 52).opacity(a),
            ]),
            ...seen(Math.min(all, ramp(t, T.ten)), (a) => [txt('10 days', -330, 466, 42, COSMOS.emerald, 'sans').opacity(a)]),
            ...seen(Math.min(all, ramp(t, T.gpus)), (a) => [txt('up to 2,048 GPUs', 250, 466, 42, COSMOS.emerald, 'sans').opacity(a)]),
            ...seen(win(t, T.bits + 0.8, T.mountain), (a) => [txt('=', 0, -24, 46, COSMOS.ink, 'sans').opacity(a), txt('×', 0, 194, 46, COSMOS.ink, 'sans').opacity(a)]),
        )
    })

    // ── The mountain ────────────────────────────────────────────────────────
    const peak = heightOf(2048)
    const land3 = scene3d({
        theta: -1.95, phi: 1.36, distance: 9, unit: 150, perspective: true,
        ambient: 0.3, shine: 0.34, brightness: 1.12, fog: 0.2, focus: [bitsX(1000), 0, 1.1],
    }).at(0, 60)
    const crestAt = (bits: number): Vec3 => [bitsX(bits), 0, heightOf(bits) + 0.02]
    land3.add(
        parametricSurface(land, [0, 1], [0, 1], {
            resolution: [150, 76], opacity: 1, mesh: '#a9c0ff', meshOpacity: 0.07, meshWidth: 0.4,
            colors: ['#070c18', '#0f1c36', '#1c3463', '#35508f', '#6d83c4', '#b7c3ea', '#f4f7ff'],
        }),
        ...Array.from({ length: 70 }, (_, i) => {
            const b0 = BITS0 + (i / 70) * (2048 - BITS0), b1 = BITS0 + ((i + 1) / 70) * (2048 - BITS0)
            return line3d(crestAt(b0), crestAt(b1), { color: b1 <= 905 ? COSMOS.rose : '#eaf1ff', width: 3.6, glow: 8, blend: 'screen', opacity: 0.9, pieces: 1 })
        }),
        ...CLIMB.map(({ bits, top }) => line3d(top, [top[0], 0, top[2] + 0.6], { color: bits <= 896 ? COSMOS.rose : COSMOS.cyan, width: 2.6, opacity: 0.9 })),
        ...CLIMB.map(({ bits, top }) => point3d([top[0], 0, top[2] + 0.05], { color: bits <= 896 ? COSMOS.rose : COSMOS.cyan, radius: bits === 2048 ? 12 : 9, glow: 20, blend: 'screen' })),
    )
    const summitLight = dynamic(() => {
        const t = clock.value
        return group(...seen(ramp(t, T.mountain - 0.1, 0.5), (a) => {
            const [x, y] = land3.stagePoint([bitsX(2048), 0, peak])
            return Math.abs(x) < 1300 ? [halo({ radius: 620, color: COSMOS.cyan, strength: 0.3 }).at(x, y).opacity(a)] : []
        }))
    })
    const ways = dynamic(() => {
        const t = clock.value
        const from = land3.stagePoint([bitsX(896), 0, heightOf(896) + 0.05]), to = land3.stagePoint([bitsX(2048), 0, peak + 0.05])
        const way = (lift: number, k: number): Vec[] => Array.from({ length: 51 }, (_, i): Vec => {
            const u = (i / 50) * k
            return [mix(from[0], to[0], u), mix(from[1], to[1], u) + Math.sin(Math.PI * u) * lift]
        })
        const draw = (start: number, lift: number, color: string) => seen(ramp(t, start - 0.1, 0.3), (a) => {
            const k = ramp(t, start - 0.1, 1.3), path = way(lift, k), tip = path[path.length - 1]!
            return [
                new Node(polyPath(path)).stroke(color, 5).dash([18, 13], -t * 60).glow(13, color).opacity(a).set('blend', 'screen'),
                ...cloud([[tip[0], tip[1], 1]], '#ffffff', 8, a, 16),
            ]
        })
        return group(...draw(T.algorithm, 190, COSMOS.amber), ...draw(T.quantum, -230, COSMOS.violet))
    })
    const mountainWords = dynamic(() => {
        const t = clock.value, all = win(t, T.mountain + 0.35, 99)
        const label = (bits: number, value: string, color: string, dy: number, dx: number) => {
            const top = CLIMB.find((mark) => mark.bits === bits)!.top
            const [x, y] = land3.stagePoint([top[0], 0, top[2] + 0.6])
            return Math.abs(x + dx) < 820 && Math.abs(y + dy) < 500 ? [txt(value, x + dx, y + dy, 30, color, 'sans')] : []
        }
        return group(
            ...seen(all, (a) => [...label(896, '896 bits', COSMOS.rose, -30, -30), ...label(2048, '2,048 bits', COSMOS.cyan, -32, 0)].map((node) => node.opacity(a))),
            ...seen(win(t, T.trillion, T.need), (a) => [
                title('1,000,000,000,000', -872, -420, 92, COSMOS.cyan, 'left').glow(8, COSMOS.cyan).opacity(a),
                txt('GPU-years, roughly, by the same method', -866, -340, 34, COSMOS.muted, 'sans', 'left').opacity(a),
                txt('height counts powers of ten', -866, -288, 28, COSMOS.dim, 'sans', 'left').opacity(a),
            ]),
            ...seen(ramp(t, Math.max(T.need + 0.2, T.algorithm - 0.2)), (a) => [
                title('A new algorithm', -872, -432, 58, COSMOS.amber, 'left').opacity(a),
                txt('the rumor names no method', -868, -380, 30, COSMOS.muted, 'sans', 'left').opacity(a),
            ]),
            ...seen(ramp(t, T.quantum), (a) => [
                title('A larger quantum computer', -872, -300, 58, COSMOS.violet, 'left').opacity(a),
                txt('none this large shown yet', -868, -248, 30, COSMOS.muted, 'sans', 'left').opacity(a),
            ]),
        )
    })

    for (const copy of [ways, mountainWords]) copy.zIndex(5)
    s.add(squares, squareWords, hall, factors, hallWords, summitLight, ways, mountainWords)
    c.at(0, () => s.play(clock.to(length, { duration: length, ease: linear })))
    const fly = Math.max(3, length - T.mountain - 0.4)
    c.at(T.mountain - 0.12, () => s.play(
        fadeIn(land3, { duration: 0.3 }),
        land3.orbit({ theta: -1.3, phi: 1.27, distance: 16.5, unit: 106, focus: [0.9, 0, 1.9] }, { duration: fly }),
    ))
}
