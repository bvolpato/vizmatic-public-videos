import { group, hash, type Node, type Vec } from 'vizmatic/stage'
import { C, gleam, lens, light, pinpoints, polar, samples, tau, threads, type Bead } from './kit'

/** Two families of helices wind in opposite directions on a torus. */
export function iris(t: number, r: number, tilt: number, roll: number, core = 1, second: string = C.blue, flare = 1) {
    const view = lens(r, tilt, roll)
    const at = (a: number, b: number) => view(...polar(0.655 + 0.345 * Math.cos(b), a), 0.26 * Math.sin(b))
    const back: Vec[][] = [], edge: Vec[][] = [], dust: Bead[] = []
    const nodes: Node[] = [light(r * 1.6, C.cyan, 0.19)]
    const count = 64
    for (const dir of [-1, 1]) {
        const lit: Vec[][] = [], streaks: Vec[][] = [], heads: Bead[] = []
        for (let i = 0; i < count; i++) {
            const phase = tau * i / count + 0.092 * t
            const along = (b: number) => at(phase + dir * 0.5 * b, b)
            back.push(samples(40, u => along(-Math.PI * u)))
            lit.push(samples(44, u => along(Math.PI * u)))
            // Each helix traverses half the torus in one turn. Keep the angle continuous across turns.
            const b = dir * t * 0.92 + 0.8 * Math.sin(phase * 3) + (i % 4) * 1.53
            heads.push([...along(b), r * (3.1 + 2.0 * Math.sin(b)) / 565])
            streaks.push(samples(12, u => along(b - dir * 0.35 * u)))
            for (let j = 0; j < 3; j++) {
                const v = hash(i + count * j, 92)
                const p = view(...polar(0.985 + 0.4 * v ** 2, phase + dir * (j + v)), 0.18 * Math.sin(13 * v))
                dust.push([...p, (1.2 + 2.1 * hash(i + j, 17) ** 6) * r / 520])
            }
        }
        const color = dir === 1 ? C.cyan : second
        nodes.push(threads(lit, color, 1.0 + r / 620, dir === 1 ? 0.63 : 0.49),
            threads(streaks, color, 3.1), ...pinpoints(heads, C.pearl))
    }
    for (const b of [0, 0.31, Math.PI]) edge.push(samples(256, u => at(tau * u, b)))
    return group(
        threads(back, C.blue, 1.2, 0.21),
        group(...pinpoints(dust, C.ice, false)).opacity(0.73),
        ...nodes, threads(edge, C.ice, 1.65, 0.6),
        ...[0, 1, 2].map(i => gleam(0.013 * r, i === 0 ? second : C.ice).at(at(t * 0.6 + i * tau / 3, 0.31))),
        ...(core > 0.015 ? [gleam(r * 0.049 * flare).opacity(core)] : []),
    )
}

/** Offset strands share a travelling wave but spread out with distance. */
export function current(t: number, side: -1 | 1, color: string, spread = 1) {
    const strands: Vec[][] = [], glints: Bead[] = []
    for (let i = 0; i < 38; i++) {
        const shift = 0.46 * Math.sin(i * 0.37) + 0.04 * hash(i, side)
        const path = (u: number): Vec => {
            const a = u * 7.1 - t * 0.72 + shift + side
            const f = Math.sin(a) + 0.68 * Math.cos(a * 0.47 + shift * 3)
            return [side * (100 + 1280 * u), u * (f * spread * 212 - 170 * side)]
        }
        strands.push(samples(52, path))
        for (let j = 0; j < 13; j++) {
            const seed = i * 19 + j
            const u = (3 + hash(seed, side) + t * 0.098) % 1
            const [x, y] = path(u)
            glints.push([x, y + Math.sin(j * 23.5) * u * (j < 9 ? 17 : 140),
                0.85 + 3.5 * hash(seed, 34) ** 5])
        }
    }
    return group(threads(strands, color, 1.55, 0.29), ...pinpoints(glints, color, false)).opacity(0.8)
}
