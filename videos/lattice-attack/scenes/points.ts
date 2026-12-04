import { circle, dots, group, line, type Node, type SceneFunction, type Vec } from 'vizmatic/stage'
import { C, beat, between, clamp, gleam, lens, lerp, light, math, note, pinpoints, polar, rise, samples, say, shot, tau, threads, when, type Bead } from '../kit'
import { displaced, error, modulus, observed, original, position, secret, sum, weights } from '../model'

const places = Array.from({ length: 33 ** 2 }, (_, n) => {
    const i = n % 33 - 16, j = Math.floor(n / 33) - 16
    return { i, j, p: position(i, j), distance: Math.hypot(...position(i, j)) }
}).filter(x => x.distance < 14)

export const points: SceneFunction = (_s, c) => {
    const first = when(c, 'this way'), second = when(c, 'that way'), repeat = when(c, 'whole steps')
    const ask = beat(c, 2), nudge = when(c, 'nudged'), answer = when(c, 'That one')
    const dial = beat(c, 4), weigh = when(c, 'weighted'), noise = when(c, 'tiny nudge')
    const finding = beat(c, 5)

    shot(c, t => {
        const open = rise(t, repeat, 5.2), overhead = rise(t, ask - 0.9, 3.4)
        const turn = -0.13 - 0.16 * Math.sin(t * 0.24), result = rise(t, answer, 0.5)
        const spacing = 405 - open * 317 + 198 * overhead + 125 * result
        const view = lens(spacing, (0.43 + open * 0.74) * (1 - overhead), turn, 17)
        const to = ([x, y]: Vec) => view(x - 0.5 * overhead, y + 0.64 * overhead)
        const points: Bead[] = [], links: Vec[][] = [], fronts: Bead[] = []
        for (const { p, distance, i, j } of places) {
            const [x, y] = to(p)
            const heat = rise(t, repeat + distance * 0.32, 0.65)
            const draw = rise(t, repeat + distance * 0.32, 1.2)
            const z = (1 - 0.44 * distance / 14) * (1 + y / (spacing * 18) * (1 - overhead))
            const edge = clamp((14 - distance) / 3)
            const radius = z * edge * (1 + 0.037 * spacing) * (0.16 + 0.84 * heat)
            if (Math.abs(x) > 1060 || Math.abs(y) > 680) continue
            points.push([x, y, radius])
            if (draw > 0 && draw < 1) fronts.push([x, y, z * 12 * Math.sin(draw * Math.PI)])
            if (draw > 0.02) for (const q of [position(i + 1, j), position(i, j + 1)])
                links.push([[x, y], between([x, y], to(q), draw)])
        }
        const nodes: Node[] = [
            threads(links, C.blue, 1.8, 0.36 * (1 - overhead)),
            dots(points, { fill: C.cyan, radius: 3.4 }).opacity(0.1),
            ...pinpoints(points, C.ice), ...pinpoints(fronts, C.ink),
        ]
        if (open < 0.98) {
            const p = to([0, 0])
            const steps: Node[] = [gleam(32, C.ice).at(p)]
            for (const [start, end] of [[first, position(1, 0)], [second, position(0, -1)]] as const) {
                const u = rise(t, start - 0.2, 0.83)
                if (u > 0) {
                    const q = between(p, to(end), u)
                    steps.push(line(p, q, { stroke: C.cyan, width: 5 }), gleam(23, C.ice).at(q))
                }
            }
            nodes.push(group(...steps).opacity(1 - open))
        }
        if (t > nudge) {
            const from = to(original), toError = to(displaced)
            const ripple = (t - nudge) % 1.9 / 1.9
            nodes.push(group(gleam(24, C.noise),
                circle(25 + 57 * ripple, { stroke: C.noise, width: 3, opacity: 0.91 * (1 - ripple) }))
                .at(toError).opacity(rise(t, nudge)))
            if (result > 0.02) nodes.push(
                line(toError, between(toError, from, result), { stroke: C.noise, width: 4 }),
                gleam(29).at(from).opacity(result),
            )
        }
        const leave = 1 - rise(t, dial - 0.7, 1)
        return [group(...nodes).opacity(leave).scale(0.55 + 0.45 * leave, [0, 0])]
    }, -3, dial + 0.28)

    const lattice = say('A lattice', 92).at(0, -394)
    c.show(1, lattice, { lead: -0.86 })
    c.hide(2, lattice, { lead: 1 })

    shot(c, t => {
        const addition = rise(t, weigh, 2.3)
        const remainder = rise(t, noise + 0.45, 2.3)
        const angle = (v: number) => tau * (v / modulus - 0.25)
        const pos = (v: number, r: number) => polar(r, angle(v))
        const phase = sum * addition + error * remainder
        const reveal = rise(t, dial, 0.95)
        const conceal = rise(t, finding, 0.39)
        const ring = (r: number, color: string, opacity: number, w = 2) =>
            circle(r, { stroke: color, width: w, opacity })
        const ticks: Vec[][] = []
        for (let i = 0; i < 180; i++) ticks.push([pos(i / 15, i % 15 ? 332 : 311), pos(i / 15, 344)])
        const nodes: Node[] = [
            light(510, C.cyan, 0.15), ring(363, C.blue, 0.72), ring(351, C.ice, 0.72),
            ring(238, C.blue, 0.55), ring(207, C.blue, 0.9, 3),
            threads(ticks, C.cyan, 2.3, 0.8),
        ]
        for (let i = 0; i < modulus; i++) nodes.push(math(String(i), 50).at(pos(i, 274)))
        if (addition > 0 && conceal < 0.98) nodes.push(
            threads([samples(190, u => pos(sum * addition * u, 207))], C.gold, 7, 1 - conceal),
        )
        if (remainder > 0 && conceal < 0.98) nodes.push(
            threads([samples(60, u => pos(sum + error * u * remainder, 221))], C.noise, 9, 1 - conceal),
        )
        const head = pos(phase, 207 + 14 * remainder * (1 - conceal))
        nodes.push(line([0, 0], head, { stroke: C.ice, width: 5 }), gleam(18, C.ice).at(head), gleam(11, C.ice))
        const shimmer = (t * 0.7) % modulus
        nodes.push(gleam(7, C.ice).at(pos(shimmer, 351)))
        return [group(...nodes).scale(lerp(1.2, 1, reveal), [0, 0]).at(-437, -36).opacity(reveal)]
    }, dial)
    const x = 430
    const example = note('Small example  ·  modulo 12', 31, C.muted).at(x, -307)
    const secretLabel = note('Secret numbers', 33, C.gold).at(x, 11)
    const place = (i: number) => x + (i - 3) * 98
    const numbers = secret.map((v, i) => math(v, 91, C.gold).at(place(i * 4 + 2), -121))
    const operators = weights.flatMap((w, i) => [
        math(w, 91, C.ice).at(place(i * 4), -121),
        math('×', 63).at(place(i * 4 + 1), -121),
    ])
    const plus = math('+', 63).at(x, -121)
    const legend = note('Public weights', 33, C.ice).at(x, 11)
    const calculation = [math(String(sum), 91, C.gold).at(x - 204, 80),
        math(`+ ${error}`, 76, C.noise).at(x - 57, 80), math(`= ${sum + error}`, 76).at(x + 141, 80)]
    const publicResult = note(`Clock reads ${observed}`, 38, C.ice).at(x, 238)
    c.show('hundreds', [example, ...numbers, secretLabel])
    c.show('weighted', [...operators, plus])
    c.swap('weighted', secretLabel, legend)
    c.swap('tiny nudge', legend, calculation)
    c.show('hours', publicResult)
    c.swap(5, [...numbers, ...calculation, example], [
        ...numbers.map((_, i) => math('?', 91, C.gold).at(place(i * 4 + 2), -121)),
        math('+ unknown error', 57, C.noise).at(x, 57),
    ])
    c.show('called', say('Learning with Errors', 70).at(x, -311))
}
