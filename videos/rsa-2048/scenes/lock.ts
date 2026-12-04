import { dynamic, group, halo, linear, type SceneFunction, type Vec3 } from 'vizmatic/stage'
import { COSMOS } from '../../../factory/style'
import { at, clamp01, cloud, mix, ramp, rand, seen, smooth, title, txt, win } from '../kit'
import { breath, flight, mix3, see, wires, type Cam } from '../space'
import { ENCRYPT, TOY } from '../math'

const COLS = TOY.q
const ROWS = TOY.p
// Number the cells along the diagonals. A count along rows of 53 would keep each column together, because 53 divides 1,219.
const SPOTS = Array.from({ length: TOY.n }, (_, i) => ({ col: i % COLS, row: Math.floor(i / COLS) }))
    .sort((a, b) => a.col + a.row - b.col - b.row || a.row - b.row)
// A stage of 1,219 lamps. The first row is away, and the last one is near.
const CELLS = SPOTS.map(({ col, row }): Vec3 => [(col - (COLS - 1) / 2) * 0.27, ((ROWS - 1) / 2 - row) * 0.36, 0])
// The product with its sides hidden: the same 1,219 lamps on a globe.
const GLOBE = CELLS.map((_, m): Vec3 => {
    const z = 1 - (2 * (m + 0.5)) / TOY.n, r = Math.sqrt(1 - z * z), a = m * 2.399963
    return [Math.cos(a) * r * 2.7, Math.sin(a) * r * 2.7, z * 2.7 + 2.35]
})

// The message: HELLO, drawn with letters 8 wide and 14 high.
const FONT: Record<string, readonly string[]> = {
    H: ['1001', '1001', '1001', '1111', '1001', '1001', '1001'],
    E: ['1111', '1000', '1000', '1110', '1000', '1000', '1111'],
    L: ['1000', '1000', '1000', '1000', '1000', '1000', '1111'],
    O: ['0110', '1001', '1001', '1001', '1001', '1001', '0110'],
}
const INK = SPOTS.map((spot) => {
    const col = spot.col - 3, row = spot.row - 4
    if (row < 0 || row >= 14 || col < 0 || col >= 48) return false
    const letter = Math.floor(col / 10), inner = col % 10
    return letter < 5 && inner < 8 && FONT['HELLO'[letter]!]![row >> 1]![inner >> 1] === '1'
})

export const lock: SceneFunction = (s, c) => {
    const clock = s.value(0)
    const length = c.end - c.start - 0.3
    const T = {
        sides: at(c, 'twenty-three times'),
        multiply: at(c, 'Multiplying is instant'),
        pull: at(c, 'Pulling the product') - 0.1,
        anyone: at(c, 'Anyone can use') - 0.3,
        cube: at(c, 'cube every number'),
        undo: at(c, 'Undoing it takes') - 0.3,
        primes: at(c, 'two primes reveal'),
        power: at(c, 'One more power'),
        find: at(c, 'Find the primes'),
    }
    const view = (t: number): Cam => {
        const v = flight([
            { t: 0, eye: [-5.4, -9.4, 3.1], target: [-1, 0, 0.4], lens: 1300 },
            { t: T.multiply, eye: [-2.2, -11.6, 6.0], target: [0, 0, -0.2], lens: 1330 },
            { t: T.pull, eye: [-0.8, -12, 6.2], target: [0, 0, -0.1], lens: 1330 },
            { t: T.pull + 1.6, eye: [2.6, -13.2, 4.4], target: [0, 0, 1.7], lens: 1330 },
            { t: T.anyone + 1.4, eye: [1.8, -11.2, 7.2], target: [0, 0.55, 0.1], lens: 1440 },
            { t: T.cube + 1.2, eye: [-1.6, -12.6, 5.6], target: [0, 0.3, 0.7], lens: 1440 },
            { t: T.undo, eye: [-2.4, -11.6, 7.0], target: [0, 0.3, 0.1], lens: 1440 },
            { t: T.power + 1.2, eye: [1.2, -12.6, 5.6], target: [0, 0.3, 0.6], lens: 1440 },
            { t: T.find, eye: [0.6, -11.2, 8.0], target: [0, 0.35, 0], lens: 1440 },
            { t: length, eye: [0, -10.4, 8.6], target: [0, 0.35, 0], lens: 1440 },
        ], t), [x, y, z] = breath(t, 0.22)
        return { ...v, eye: [v.eye[0] + x, v.eye[1] + y, v.eye[2] + z] }
    }

    const stageLight = dynamic(() => {
        const t = clock.value, v = view(t), mid = see(v, [0, 0, 0])
        if (!mid) return []
        const won = ramp(t, T.power + 1.4, 1)
        return group(halo({ radius: 900, color: won > 0.5 ? COSMOS.emerald : COSMOS.blue, strength: 0.2 }).scale([1, 0.42]).at(mid.x, mid.y + 60))
    })

    const lamps = dynamic(() => {
        const t = clock.value, v = view(t)
        const globe = smooth((t - T.pull) / 1.5) * (1 - smooth((t - T.anyone) / 1.3))
        const inked = ramp(t, T.anyone + 0.9, 0.7), opened = ramp(t, T.power + 1.7, 0.6)
        const edge = Math.max(ramp(t, T.sides, 0.6) * (1 - ramp(t, T.multiply + 0.9, 0.6)), ramp(t, T.find, 0.5))
        type P = [number, number, number]
        const bins: Record<'ink' | 'paper' | 'gold' | 'plain' | 'mirror' | 'hot', P[]> = { ink: [], paper: [], gold: [], plain: [], mirror: [], hot: [] }
        const stems: [Vec3, Vec3][] = [], trails: [Vec3, Vec3][] = []
        const spin = t * 0.5
        for (let m = 0; m < TOY.n; m++) {
            const home = CELLS[m]!, code = CELLS[ENCRYPT[m]!]!, { col, row } = SPOTS[m]!
            const wait = rand(m, 3) * 0.8
            const go = clamp01((t - T.cube - wait) / 1.7), back = clamp01((t - T.power - wait) / 1.7)
            const path = (k: number, from: Vec3, to: Vec3): Vec3 => {
                const e = smooth(k), p = mix3(from, to, e), high = 1.3 + rand(m, 6) * 2.4
                return [p[0], p[1], Math.sin(Math.PI * e) * high]
            }
            const flying = back > 0 ? (back < 1 ? back : 0) : go < 1 ? go : 0
            let p: Vec3 = go > 0 ? (back > 0 ? path(back, code, home) : path(go, home, code)) : home
            const lift = INK[m] ? inked * (0.42 + 0.06 * Math.sin(t * 2 + col * 0.3)) * (flying > 0 ? 0 : 1) : 0
            if (flying === 0) p = [p[0], p[1], p[2] + lift * (back >= 1 || go <= 0 || INK[m] ? 1 : 0)]
            if (globe > 0.001) {
                const g = GLOBE[m]!, x = g[0] * Math.cos(spin) - g[1] * Math.sin(spin), y = g[0] * Math.sin(spin) + g[1] * Math.cos(spin)
                p = mix3(p, [x, y, g[2]], globe)
            }
            const q = see(v, p)
            if (!q) continue
            const size = q.k / 104, breathe = 0.86 + 0.14 * Math.sin(t * 2.2 + m * 0.37)
            const isEdge = col === 0 || row === 0
            const filled = ramp(t, T.multiply + (col / COLS) * 0.55, 0.25)
            const below = globe < 0.5 ? see(v, [p[0], p[1], -p[2] - 0.5]) : null
            if (isEdge && edge > 0.02 && globe < 0.02 && flying === 0) { bins.gold.push([q.x, q.y, size * mix(0.6, 1.15, edge) * breathe]); continue }
            if (t < T.sides) { bins.plain.push([q.x, q.y, size * (0.26 + 0.2 * Math.sin(t * 3 - col * 0.2 + row * 0.3))]); continue }
            if (inked > 0.02 && INK[m]) {
                bins[flying > 0 ? 'hot' : 'ink'].push([q.x, q.y, size * mix(0.75, 1.15, inked) * breathe])
                if (flying > 0) {
                    const before = back > 0 ? path(Math.max(0, back - 0.06), code, home) : path(Math.max(0, go - 0.06), home, code)
                    trails.push([before, p])
                } else if (lift > 0.1) stems.push([[p[0], p[1], 0], p])
                if (below) bins.mirror.push([below.x, below.y, size * 0.8])
            } else if (inked > 0.02) bins.paper.push([q.x, q.y, size * mix(0.75, 0.42, inked) * breathe])
            else bins.plain.push([q.x, q.y, size * mix(0.22, 0.8, globe > 0 ? 1 : filled) * breathe * (globe > 0.5 ? mix(1, 0.62 + 0.38 * clamp01((15.5 - q.d) / 4), globe) : 1)])
        }
        const ink = opened > 0.5 ? COSMOS.emerald : COSMOS.ink
        return group(
            ...cloud(bins.mirror, ink, 7.5, 0.1),
            ...cloud(bins.paper, '#3a5a92', 8, 0.9),
            ...wires(v, stems, ink, 2, 0.22),
            ...cloud(bins.plain, COSMOS.cyan, 8.5, 0.9, 6),
            ...wires(v, trails, COSMOS.cyan, 3, 0.5, 6),
            ...cloud(bins.hot, '#dff6ff', 8.5, 1, 12),
            ...cloud(bins.ink, ink, 8.5, 1, 9),
            ...cloud(bins.gold, COSMOS.gold, 9, 1, 11),
        )
    })

    const words = dynamic(() => {
        const t = clock.value, v = view(t)
        const sides = win(t, T.sides - 0.1, T.pull), apart = win(t, T.pull + 0.5, T.anyone)
        const locking = win(t, T.cube - 0.3, T.undo), open = win(t, T.undo + 0.25, 99)
        const w = see(v, [0, 4.9, 0.1]), l = see(v, [-7.75, 0.2, 0])
        return group(
            ...seen(sides, (a) => [
                title('23', -210, -440, 84, COSMOS.gold).opacity(a), title('×', -124, -440, 70).opacity(a), title('53', -38, -440, 84, COSMOS.gold).opacity(a),
            ]),
            ...seen(Math.min(sides, ramp(t, T.multiply + 0.4)), (a) => [title('=  1,219', 170, -440, 84, COSMOS.cyan).opacity(a)]),
            ...seen(apart, (a) => [title('1,219  =', -118, 452, 80, COSMOS.cyan).opacity(a), title('?  ×  ?', 176, 452, 80, COSMOS.gold).opacity(a)]),
            ...seen(locking, (a) => [title('message³  mod  1,219', 0, -440, 66, COSMOS.cyan).opacity(a)]),
            ...seen(open, (a) => [title('scrambled⁷⁶³  mod  1,219', 0, -440, 66, COSMOS.gold).opacity(a)]),
            ...seen(Math.min(open, ramp(t, T.primes - 0.3)) * (1 - ramp(t, T.find - 0.4, 0.2)), (a) => [
                txt('3 × 763 leaves 1 after division by 22 × 52', 0, 476, 34, COSMOS.gold, 'sans').opacity(a),
            ]),
            ...seen(ramp(t, T.find), (a) => [
                ...(l ? [title('23', Math.max(-905, l.x), l.y, 66, COSMOS.gold).opacity(a)] : []),
                ...(w ? [title('53', w.x, Math.max(-366, w.y - 14), 66, COSMOS.gold).opacity(a)] : []),
            ]),
        )
    })

    s.add(stageLight, lamps, words)
    c.at(0, () => s.play(clock.to(length, { duration: length, ease: linear })))
}
