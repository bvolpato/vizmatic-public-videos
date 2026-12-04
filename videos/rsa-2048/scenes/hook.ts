import { Node, dynamic, group, halo, linear, polyPath, rays, type SceneFunction, type Vec3 } from 'vizmatic/stage'
import { COSMOS } from '../../../factory/style'
import { at, clamp01, cloud, mix, ramp, rand, seen, smooth, title, txt, win } from '../kit'
import { breath, digits3, flight, see, shape, wires, type Digit3 } from '../space'
import { DIGITS, DIGIT_H, DRIFT, HOME, KEYHOLE, PARTS, crackLine, crackX, partColor } from '../wall'

// A lattice in space: the math inside the new locks. Its secret is a short arrow between two points.
const BASIS: readonly Vec3[] = [[1, 0.18, 0.06], [0.3, 1, 0.14], [0.12, 0.26, 1]]
const LATTICE: { p: Vec3; id: readonly number[] }[] = []
for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) {
    LATTICE.push({ id: [i, j, k], p: [0, 1, 2].map((n) => i * BASIS[0]![n]! + j * BASIS[1]![n]! + k * BASIS[2]![n]!) as unknown as Vec3 })
}
const EDGES: [number, number][] = []
LATTICE.forEach((a, i) => LATTICE.forEach((b, j) => { if (j > i && Math.abs(a.id[0]! - b.id[0]!) + Math.abs(a.id[1]! - b.id[1]!) + Math.abs(a.id[2]! - b.id[2]!) === 1) EDGES.push([i, j]) }))

export const hook: SceneFunction = (s, c) => {
    const clock = s.value(0)
    const length = c.end - c.start - 0.3
    const T = {
        primes: at(c, 'two secret primes'),
        guard: at(c, 'Locks like it'),
        rumor: at(c, 'a rumor took off') - 1.1,
        cracked: at(c, 'has cracked'),
        asOf: at(c, 'As of November') - 0.1,
        factors: at(c, 'factors'),
        paper: at(c, 'a paper'),
        code: at(c, 'or code'),
        signs: at(c, 'And some signs') - 0.1,
        lattices: at(c, 'to lattices') - 0.1,
        shor: at(c, 'Peter Shor') - 0.55,
        evidence: at(c, 'sees no real'),
        prove: at(c, 'could prove it'),
        publish: at(c, 'Publish two numbers'),
        check: at(c, 'phone can check') - 0.1,
    }
    // Along the digits, near enough to touch, then out until they are a lock. Then beside it, and back for the proof.
    const view = (t: number) => {
        const [bx, by, bz] = breath(t, 0.3)
        const base = flight([
            { t: 0, eye: [-6.9, -1.5, 1.5], target: [3.4, 0.2, 0.1], lens: 1150, cx: 430 },
            { t: 2.4, eye: [-3.4, -3.6, 1.0], target: [1.6, 0, -0.1], lens: 1250, cx: 260 },
            { t: 6.2, eye: [0, -15.2, 0.2], target: [0, 0, -0.1], lens: 1420 },
            { t: T.rumor, eye: [1.2, -14.6, 0.1], target: [0, 0, -0.1], lens: 1420 },
            { t: T.rumor + 2.2, eye: [-5.6, -11.6, 0.9], target: [0, 0, 0], lens: 1350, cx: 430 },
            { t: T.signs, eye: [-4.2, -12.4, 0.5], target: [0, 0, 0], lens: 1350, cx: 440 },
            { t: T.signs + 2, eye: [-4.6, -12.8, 0.8], target: [0, 0, 0], lens: 1300, cx: 470 },
            { t: T.prove - 0.9, eye: [-2.6, -12.6, 0.6], target: [0, 0, 0], lens: 1300, cx: 480 },
            { t: T.prove + 1.1, eye: [-0.2, -14.8, 1.3], target: [0.65, 0, 0.35], lens: 1430 },
            { t: length, eye: [1.3, -14, 0.9], target: [0.65, 0, 0.3], lens: 1430 },
        ], t)
        return { ...base, eye: [base.eye[0] + bx, base.eye[1] + by, base.eye[2] + bz] as Vec3 }
    }

    const light = dynamic(() => {
        const t = clock.value, v = view(t)
        const formed = ramp(t, T.guard - 0.6, 1.8) * (1 - ramp(t, T.prove - 0.9, 0.5))
        const hole = see(v, KEYHOLE)
        if (!hole || formed < 0.02) return []
        const amber = ramp(t, T.cracked, 0.8) * (1 - ramp(t, T.shor, 0.5))
        return group(
            halo({ radius: 620, color: amber > 0.5 ? COSMOS.amber : COSMOS.cyan, strength: 0.2 + 0.05 * Math.sin(t * 1.3) }).at(hole.x, hole.y - 60).opacity(formed),
            rays({ radius: 980, count: 30, color: COSMOS.gold, strength: 0.34, seed: 3 }).at(hole.x, hole.y).opacity(formed * (0.8 + 0.2 * Math.sin(t * 0.9))),
        )
    })

    const wall = dynamic(() => {
        const t = clock.value, v = view(t)
        const formed = ramp(t, T.guard - 0.6, 1.5)
        const side = smooth((t - T.rumor) / 2.4)
        const pack = smooth((t - T.prove + 0.8) / 1.5)
        const crack = ramp(t, T.cracked, 1.1) * mix(1, 0.32, ramp(t, T.asOf, 1.4)) * (1 - ramp(t, T.shor - 0.3, 0.6))
        const dimmed = ramp(t, T.lattices, 0.8) * (1 - ramp(t, T.shor - 0.2, 0.5))
        const scan = (t - T.check) / 1.2
        const stone: Digit3[] = [], back: Digit3[] = [], face: Digit3[] = []
        const turn = mix(0, -0.42, pack), right: Vec3 = [Math.cos(turn), Math.sin(turn), 0], up: Vec3 = [0, 0, 1]
        const small = mix(1, 0.42, pack)
        for (let i = 0; i < DIGITS.length; i++) {
            const part = PARTS[i]!, [hx, , hz] = HOME[i]!
            const head = t * 250 - i + 160, read = clamp01(head / 60), flash = head > 0 && head < 70 ? 1 - head / 70 : 0
            const swell = 0.5 + 0.5 * Math.sin(t * 1.7 - hx * 0.6 - hz * 0.9 + rand(i) * 1.4)
            const meet = ramp(t, T.primes + (1 - Math.abs(hx) / 9) * 0.9, 0.35) * (1 - ramp(t, T.primes + 1.2 + (1 - Math.abs(hx) / 9) * 0.6, 0.7))
            let color: string = flash > 0.15 || swell > 0.86 ? COSMOS.cyan : COSMOS.blue
            let level = 0.4 + 0.36 * swell * read + 0.6 * flash
            let x = hx, y = 0, z = hz
            if (part > 0) {
                level = mix(level, 0.74 + 0.26 * swell, formed)
                if (formed > 0.4) color = partColor(part)
                y = -0.85 * formed * (1 - pack)
            } else level = mix(level, 0.15 + 0.14 * swell, formed)
            if (meet > 0.3) { color = COSMOS.gold; level = Math.max(level, meet) }
            if (part === 0) {
                const off = side * (1 - pack), d = DRIFT[i]!
                x += d[0] * off; y += d[1] * off; z += d[2] * off
                level *= 1 - 0.72 * off
            }
            if (crack > 0.01 && part > 0) {
                const dx = hx - crackX(hz), near = Math.exp(-((dx / 0.95) ** 2))
                x += Math.sign(dx) * crack * (0.15 + 0.05 * Math.sin(t * 9 + i)) * (0.35 + near)
                y -= crack * near * 0.22
                if (near > 0.42 && crack > 0.4) { color = COSMOS.amber; level = Math.max(level, 0.92) }
            }
            if (pack > 0.001) {
                // The number becomes a page on the right, for the proof.
                const px = 4.4 + (hx * right[0]) * 0.42, py = -0.2 + hx * right[1] * 0.42, pz = -0.15 + hz * 0.52
                x = mix(x, px, pack); y = mix(y, py, pack); z = mix(z, pz, pack)
                if (pack > 0.6) { color = COSMOS.cyan; level = 0.55 + 0.3 * swell }
                if (scan > (hx + 9) / 18) { color = COSMOS.emerald; level = 1 }
            }
            level *= 1 - 0.55 * dimmed
            const mark = (dy: number, share: number): Digit3 => ({ d: DIGITS[i]!, p: [x, y + dy, z], h: DIGIT_H * small * 1.02, level: level * share, color })
            if (part === 0) stone.push(mark(0, 1))
            else {
                // The lock is thick: the same digits again, behind.
                if (formed > 0.05 && pack < 0.5) for (const [dy, share] of [[0.75, 0.2], [0.38, 0.34]] as const) back.push(mark(dy * formed, share))
                face.push(mark(0, 1))
            }
        }
        const glow = pack > 0.3 ? 4 : 8
        return group(...digits3(v, stone, right, up, 0.085, pack > 0.5 ? 0 : 5), ...digits3(v, back, right, up, 0.075), ...digits3(v, face, right, up, 0.095, glow))
    })

    const fracture = dynamic(() => {
        const t = clock.value, v = view(t)
        const grown = ramp(t, T.cracked, 0.9)
        const alpha = grown * (1 - ramp(t, T.shor - 0.3, 0.4)) * mix(1, 0.3, ramp(t, T.asOf, 1.2))
        return group(...seen(alpha, (a) => {
            const flat = shape(v, crackLine.slice(0, Math.max(2, Math.ceil(grown * crackLine.length))).map(([x, , z]): Vec3 => [x, -1.05, z]))
            if (!flat) return []
            const flicker = 0.7 + 0.3 * Math.sin(t * 11) * Math.sin(t * 3.7)
            return [
                new Node(polyPath(flat)).stroke(COSMOS.amber, 9).blur(9).opacity(a * 0.5 * flicker).set('blend', 'screen'),
                new Node(polyPath(flat)).stroke('#ffe2b8', 3).glow(18, COSMOS.amber).opacity(a * flicker).set('blend', 'screen'),
            ]
        }))
    })

    // ── The other half of the rumor ─────────────────────────────────────────
    const lattice = dynamic(() => {
        const t = clock.value
        const shown = win(t, T.lattices - 0.3, T.shor, 0.8, 0.3)
        return group(...seen(shown, (a) => {
            const grow = smooth((t - T.lattices + 0.3) / 1.6)
            const turn = t * 0.28
            const v = flight([{ t: 0, eye: [0, -11.5, 2.6], target: [0, 0, 0], lens: 1400, cx: -480, cy: -10 }], 0)
            const put = (p: Vec3): Vec3 => [(p[0] * Math.cos(turn) - p[1] * Math.sin(turn)) * grow * 0.74, (p[0] * Math.sin(turn) + p[1] * Math.cos(turn)) * grow * 0.74, p[2] * grow * 0.74]
            const points = LATTICE.map(({ p }) => put(p))
            const front: [number, number, number][] = [], rear: [number, number, number][] = []
            points.forEach((p, i) => {
                const q = see(v, p)
                if (q) (q.d < 11.6 ? front : rear).push([q.x, q.y, (q.k / 120) * (0.8 + 0.2 * Math.sin(t * 2 + i))])
            })
            const origin = see(v, [0, 0, 0])!, tip = see(v, put(LATTICE.find(({ id }) => id.join() === '0,1,0')!.p))!
            const arrow = ramp(t, T.lattices + 1.2, 0.8)
            const lit = EDGES.filter(([i, j]) => Math.sin(t * 2.6 + i * 1.7 + j) > 0.82).map(([i, j]): [Vec3, Vec3] => [points[i]!, points[j]!])
            return [
                halo({ radius: 520, color: COSMOS.violet, strength: 0.3 }).at(-480, 10).opacity(a),
                ...wires(v, EDGES.map(([i, j]): [Vec3, Vec3] => [points[i]!, points[j]!]), COSMOS.violet, 1.8, 0.4 * a),
                ...wires(v, lit, COSMOS.amber, 2.6, 0.8 * a, 10),
                ...cloud(rear, COSMOS.violet, 6, 0.55 * a),
                ...cloud(front, '#cdbcff', 8, a, 12),
                ...seen(arrow * a, (b) => [
                    new Node(polyPath([[origin.x, origin.y], [mix(origin.x, tip.x, arrow), mix(origin.y, tip.y, arrow)]])).stroke(COSMOS.gold, 6).glow(14, COSMOS.gold).opacity(b),
                ]),
            ]
        }))
    })

    // ── The proof: two pages that nobody has shown, and the number ──────────
    const pages = dynamic(() => {
        const t = clock.value, v = view(t)
        return group(...seen(ramp(t, T.prove - 0.4, 0.8), (a) => {
            const come = smooth((t - T.prove + 0.4) / 1.4), bright = mix(0.35, 1, ramp(t, T.publish - 0.2, 0.6))
            const out: Node[] = []
            for (const [n, x0] of [-5.6, -1.75].entries()) {
                const turn = [0.42, 0.14][n]!, r: Vec3 = [Math.cos(turn), Math.sin(turn), 0]
                const mid: Vec3 = [x0, mix(-7 - n * 3, 0.1, come), mix(-1.4, -0.15, come)]
                const corner = (u: number, w: number): Vec3 => [mid[0] + r[0] * u, mid[1] + r[1] * u, mid[2] + w]
                const frame = shape(v, [corner(-1.5, -1.85), corner(1.5, -1.85), corner(1.5, 1.85), corner(-1.5, 1.85)])
                if (frame) out.push(new Node(polyPath(frame, true)).fill('#1a1506', 0.72).stroke(COSMOS.gold, 2.4).glow(10 * bright, COSMOS.gold).opacity(a * bright))
                const dashes: [Vec3, Vec3][] = []
                for (let i = 0; i < 309; i++) {
                    if (Math.sin(t * 5 + rand(i, n + 1) * 40) < -0.2) continue
                    const u = ((i % 17) - 8) * 0.163, w = (9 - Math.floor(i / 17)) * 0.182
                    dashes.push([corner(u - 0.045, w), corner(u + 0.045, w)])
                }
                out.push(...wires(v, dashes, COSMOS.gold, 2.6, a * 0.62 * bright))
            }
            return out
        }))
    })
    const beam = dynamic(() => {
        const t = clock.value, v = view(t), k = (t - T.check) / 1.2
        if (k <= 0 || k >= 1) return []
        const turn = -0.42, hx = -9 + k * 18
        const x = 4.4 + hx * Math.cos(turn) * 0.42, y = -0.3 + hx * Math.sin(turn) * 0.42
        return group(...wires(v, [[[x, y, -2.4], [x, y, 2.2]]], COSMOS.emerald, 5, 1, 20))
    })

    const words = dynamic(() => {
        const t = clock.value
        const name = win(t, T.guard - 0.2, T.rumor, 0.5, 0.3)
        const rumor = win(t, T.rumor + 1.35, T.signs)
        const elsewhere = win(t, T.lattices + 0.5, T.shor)
        const shor = win(t, T.evidence - 0.15, 99)
        const none = (word: string, x: number, from: number) => seen(Math.min(rumor, ramp(t, from)), (a) => [
            title(word, x, 196, 52, COSMOS.muted, 'left').opacity(a),
        ])
        const eq = see(view(t), [0.75, 0, -0.15]), times = see(view(t), [-3.7, 0, -0.15])
        return group(
            ...seen(name, (a) => [
                title('RSA-2048', -868, 452, 84, COSMOS.ink, 'left').glow(8, COSMOS.blue).opacity(a),
                txt('617 digits  =  one secret prime  ×  another', 868, 458, 34, COSMOS.gold, 'sans', 'right').opacity(a),
            ]),
            ...seen(rumor, (a) => [
                txt('UNCONFIRMED', -860, -250, 28, COSMOS.amber, 'mono', 'left').opacity(a),
                title('A frontier AI lab', -864, -166, 78, COSMOS.ink, 'left').opacity(a),
                title('cracked this lock?', -864, -74, 78, COSMOS.ink, 'left').opacity(a),
            ]),
            ...none('factors', -860, T.factors - 0.1), ...none('paper', -650, T.paper - 0.1), ...none('code', -488, T.code - 0.1),
            ...seen(Math.min(rumor, ramp(t, T.factors + 0.3)), (a) => [
                txt('none public, November 30, 2026', -858, 262, 32, COSMOS.cyan, 'sans', 'left').opacity(a),
            ]),
            ...seen(elsewhere, (a) => [
                title('Or lattices?', -480, -406, 72, COSMOS.violet).opacity(a),
                title('“closest to the information that I have”', -480, 404, 38, COSMOS.ink).opacity(a),
                txt('Scott Aaronson, on a lattice result, November 29', -480, 450, 28, COSMOS.muted, 'sans').opacity(a),
            ]),
            ...seen(shor * (1 - ramp(t, T.prove - 0.75, 0.2)), (a) => [
                title('“I can’t find any', -864, -118, 80, COSMOS.ink, 'left').opacity(a),
                title('real evidence', -864, -20, 80, COSMOS.ink, 'left').opacity(a),
                title('for this, though.”', -864, 78, 80, COSMOS.ink, 'left').opacity(a),
                txt('Peter Shor, November 29, 2026', -858, 160, 32, COSMOS.muted, 'sans', 'left').opacity(a),
            ]),
            ...seen(ramp(t, T.prove - 0.1), (a) => [
                title('“… they could do it pretty easily.”', 0, -404, 56).opacity(a),
                txt('Peter Shor, on proof that gives away no details', 0, -336, 30, COSMOS.muted, 'sans').opacity(a),
            ]),
            ...seen(ramp(t, T.publish), (a) => [
                ...(times ? [txt('×', times.x, times.y, 70, COSMOS.ink, 'sans').opacity(a)] : []),
                ...(eq ? [txt('=', eq.x, eq.y, 70, COSMOS.ink, 'sans').opacity(a)] : []),
            ]),
            ...seen(ramp(t, T.publish + 0.5), (a) => [txt('One multiplication. Anyone can run it.', 0, 440, 38, COSMOS.emerald, 'sans').opacity(a)]),
        )
    })

    s.add(light, wall, fracture, lattice, pages, beam, words)
    c.at(0, () => s.play(clock.to(length, { duration: length, ease: linear })))
}
