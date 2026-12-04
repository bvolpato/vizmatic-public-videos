import { group, hash, polygon, type Node, type SceneFunction, type Vec } from 'vizmatic/stage'
import { C, between, clamp, gleam, lens, lerp, light, math, note, pinpoints, rise, say, shot, threads, when, type Bead } from '../kit'
import { position, shiftByX } from '../model'

const side = 16
const value = (i: number) => Math.round(17 * hash(i, 191)) - 9
const first = Array.from({ length: side }, (_, i) => value(i))
const block = [first]
while (block.length < side) block.push(shiftByX(block[block.length - 1]))

/** The height is the absolute value of a matrix entry. The second matrix uses independent draws. */
function matrix(t: number, shift: number, close: number) {
    const angle = 0.53 + 0.49 * Math.cos(0.37 * t)
    const ct = Math.cos(angle), st = Math.sin(angle)
    const view = lens(341 + 414 * close, 1.03 + 0.24 * Math.cos(t * 0.51), 0, 5.6)
    const at = (x: number, y: number, h: number) => view(ct * x - st * y, st * x + ct * y, h)
    const podium: Node[] = [], reflections: Vec[][] = []
    for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) {
        const x = (j - (side - 1) / 2) / 8, y = (i - (side - 1) / 2) / 8
        const b = clamp(1.8 * shift - 0.37 * (x + 1))
        const h = lerp(Math.abs(block[i][j]), Math.abs(value(500 + side * i + j)), b) * 0.07
        const light = 0.5 + 0.5 * Math.sin(6 * (x - y) - t * 2.2)
        const changed = b > 0.5
        const color = changed ? C.emerald : C.ice
        const w = 0.048
        const top = [at(x - w, y - w, h), at(x + w, y - w, h), at(x + w, y + w, h), at(x - w, y + w, h)]
        const base = [at(x + w, y - w, 0), at(x + w, y + w, 0), at(x - w, y + w, 0)]
        reflections.push([at(x, y, 0), at(x, y, -h * 0.6)])
        if (h > 0.001) podium.push(
            polygon([top[1], top[2], base[1], base[0]], { fill: changed ? '#103b41' : '#122444', stroke: null }),
            polygon([top[2], top[3], base[2], base[1]], { fill: changed ? '#1b625a' : '#154573', stroke: null }),
            threads([[base[1], top[2]]], color, 1.8, 0.34 + 0.61 * light),
        )
        podium.push(polygon(top, { fill: color, stroke: C.pearl, width: 1.2 }).opacity(0.42 + 0.46 * light))
    }
    return group(light(560, C.blue, 0.16),
        threads(reflections, C.cyan, 8, 0.14), ...podium)
}

export const outlook: SceneFunction = (_s, c) => {
    const doubt = when(c, 'less confidence'), change = when(c, 'without'), step = when(c, 'short steps')
    const connect = when(c, 'One paper')
    shot(c, t => {
        const close = 1 - rise(t, -0.52, doubt + 0.48)
        const out = rise(t, connect - 0.72, 0.94)
        return [matrix(t, rise(t, change - 0.55, 1.74), close)
            .at(369 * (1 - close), 36 + 400 * out).opacity(1 - out)]
    }, -3, connect + 0.22)
    const x = -514
    const confidence = [say('Structured lattices', 65).at(x, -108),
        math('Less long-term confidence', 43, C.quantum).at(x, 21)]
    const question = [say('Could the cost\ncome down?', 84).at(x, -99), note('At today’s sizes', 33, C.quantum).at(x, 86)]
    const classical = [say('Classical attacks', 71).at(x, -92), math('No speedup reported', 45, C.ice).at(x, 41)]
    const unstructured = [say('Unstructured\nlattices', 72).at(x, -111), math('No quantum speedup reported', 40, C.emerald).at(x, 68)]
    const illustration = note('Example  ·  coefficient magnitudes', 28).at(369, -432)
    c.show('less confidence', [...confidence, illustration], { lead: -0.18 })
    c.swap('better idea', confidence, question)
    c.swap('reported', question, classical)
    c.swap('without', classical, unstructured)
    c.swap(3, unstructured, say('What if the noisy sums\nwere easy to solve?', 57).at(x, -85))
    c.hide('One paper', illustration, { lead: 0.66 })

    shot(c, t => {
        const enter = rise(t, connect - 0.33, 0.88)
        const u = rise(t, step - 0.55, 1.65)
        const view = lens(69 + 182 * u, 0.43 * (1 - u), -0.42 + 0.2 * Math.sin(t * 0.46), 12)
        const nodes: Node[] = [], dots: Bead[] = []
        const at = (i: number, j: number) => {
            const p = position(i, j)
            return view(p[0] - 0.5, p[1])
        }
        for (let i = -8; i < 9; i++) for (let j = -8; j < 9; j++) {
            const [x, y] = at(i, j)
            const visible = clamp((1 - Math.hypot(x / 544, y / 400)) * 3)
            if (visible > 0.03) dots.push([x, y, (5.9 + 6.7 * u) * visible])
        }
        const a = at(0, 0), b = at(1, 0)
        nodes.push(...pinpoints(dots, C.emerald), gleam(21, C.emerald).at(a))
        if (u > 0.02) {
            const end = between(a, b, u)
            const cursor = (t * 0.83) % 1
            nodes.push(threads([[a, end]], C.ice, 4.1), gleam(19, C.emerald).at(end),
                gleam(7, C.pearl).at(between(a, end, cursor)))
        }
        return [group(...nodes).opacity(enter).at(442, -19)]
    }, connect - 0.33)
    c.show('short steps', note('A short lattice vector', 35, C.emerald).at(447, -439))
    c.show('Researchers', math('A link between hard problems', 39, C.emerald).at(x, 126))
}
