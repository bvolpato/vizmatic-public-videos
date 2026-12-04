import { dynamic, group, halo, linear, rays, type SceneFunction, type Vec3 } from 'vizmatic/stage'
import { COSMOS } from '../../../factory/style'
import { at, mix, ramp, rand, seen, title, txt, win } from '../kit'
import { breath, digits3, flight, see, shape, wires, type Digit3 } from '../space'
import { DIGITS, DIGIT_H, DRIFT, HOME, KEYHOLE, PARTS, partColor } from '../wall'
import { Node, polyPath } from 'vizmatic/stage'

export const finale: SceneFunction = (s, c) => {
    const clock = s.value(0)
    const length = c.end - c.start - 0.5
    const T = { two: at(c, 'two numbers'), panic: at(c, 'do not panic'), but: at(c, 'But do not wait') - 0.3 }
    const view = (t: number) => {
        const base = flight([
            { t: 0, eye: [4.2, -17.8, 1.2], target: [0, 0, 0.3], lens: 1400 },
            { t: T.but, eye: [-1.6, -18.4, 0.4], target: [0, 0, -0.1], lens: 1400 },
            { t: length, eye: [0, -16.2, -0.1], target: [0, 0, -0.05], lens: 1400 },
        ], t), [x, y, z] = breath(t, 0.2)
        return { ...base, eye: [base.eye[0] + x, base.eye[1] + y, base.eye[2] + z] as Vec3 }
    }
    const light = dynamic(() => {
        const t = clock.value, hole = see(view(t), KEYHOLE)
        if (!hole) return []
        const calm = ramp(t, T.but, 1.2)
        return group(
            halo({ radius: 700, color: calm > 0.5 ? COSMOS.emerald : COSMOS.cyan, strength: 0.22 }).at(hole.x, hole.y - 70),
            rays({ radius: 1100, count: 34, color: COSMOS.gold, strength: 0.3 + 0.3 * calm, seed: 3 }).at(hole.x, hole.y),
        )
    })
    const wall = dynamic(() => {
        const t = clock.value, v = view(t), calm = ramp(t, T.but, 1.2)
        const stone: Digit3[] = [], back: Digit3[] = [], face: Digit3[] = []
        for (let i = 0; i < DIGITS.length; i++) {
            const part = PARTS[i]!, [x, , z] = HOME[i]!
            const swell = 0.5 + 0.5 * Math.sin(t * 1.7 - x * 0.6 - z * 0.9 + rand(i) * 1.4)
            if (part === 0) {
                const d = DRIFT[i]!, off = 0.35
                stone.push({ d: DIGITS[i]!, p: [x + d[0] * off, d[1] * off, z + d[2] * off], h: DIGIT_H, level: 0.16 + 0.14 * swell, color: COSMOS.blue })
                continue
            }
            const color = part === 2 ? COSMOS.gold : calm > 0.5 ? COSMOS.emerald : partColor(part)
            for (const [dy, share] of [[-0.1, 0.2], [-0.47, 0.34]] as const) back.push({ d: DIGITS[i]!, p: [x, dy, z], h: DIGIT_H, level: share * (0.8 + 0.2 * swell), color })
            face.push({ d: DIGITS[i]!, p: [x, -0.85, z], h: DIGIT_H, level: mix(0.74 + 0.26 * swell, 1, calm), color })
        }
        const right: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1]
        return group(...digits3(v, stone, right, up, 0.085, 4), ...digits3(v, back, right, up, 0.075), ...digits3(v, face, right, up, 0.095, 9))
    })
    const slots = dynamic(() => {
        const t = clock.value, v = view(t)
        return group(...seen(win(t, T.two - 0.15, T.but + 0.1, 0.5), (a) => {
            const out: Node[] = []
            for (const [n, x0] of [-6.6, 6.6].entries()) {
                const turn = n ? -0.5 : 0.5, r: Vec3 = [Math.cos(turn), Math.sin(turn), 0]
                const corner = (u: number, w: number): Vec3 => [x0 + r[0] * u, -1.6 + r[1] * u, -0.2 + w]
                const frame = shape(v, [corner(-1.35, -1.8), corner(1.35, -1.8), corner(1.35, 1.8), corner(-1.35, 1.8)])
                if (frame) out.push(new Node(polyPath(frame, true)).fill('#1a1506', 0.7).stroke(COSMOS.gold, 2.4).dash([14, 11], -t * 16).opacity(a * 0.9))
                const dashes: [Vec3, Vec3][] = []
                for (let i = 0; i < 130; i++) {
                    if (Math.sin(t * 5 + rand(i, n + 1) * 40) < -0.2) continue
                    const u = ((i % 10) - 4.5) * 0.24, w = (6 - Math.floor(i / 10)) * 0.25
                    dashes.push([corner(u - 0.07, w), corner(u + 0.07, w)])
                }
                out.push(...wires(v, dashes, COSMOS.gold, 3, a * 0.55))
            }
            return out
        }))
    })
    const words = dynamic(() => {
        const t = clock.value
        return group(
            ...seen(win(t, 0.15, T.panic - 0.25), (a) => [title('The proof is two numbers', 0, 452, 72).opacity(a), txt('not shown', 0, 380, 32, COSMOS.gold, 'sans').opacity(Math.min(a, ramp(t, T.two + 0.4)))]),
            ...seen(ramp(t, T.panic - 0.05), (a) => [title('Do not panic.', 0, -462, 92, COSMOS.ink).glow(6, COSMOS.blue).opacity(a)]),
            ...seen(ramp(t, T.but + 0.2), (a) => [title('Do not wait.', 0, 466, 92, COSMOS.emerald).glow(8, COSMOS.emerald).opacity(a)]),
        )
    })
    s.add(light, wall, slots, words)
    c.at(0, () => s.play(clock.to(length, { duration: length, ease: linear })))
}
