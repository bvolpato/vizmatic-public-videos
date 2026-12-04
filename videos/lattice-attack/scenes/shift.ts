import { group, hash, tex, type Node, type SceneFunction, type Vec } from 'vizmatic/stage'
import { C, beat, during, gleam, lerp, light, math, note, pinpoints, rise, samples, say, shot, threads, when, type Bead } from '../kit'
import { rows } from '../model'

const symbol = (v: number) => String(v).replace('-', '−')
const pigment = (v: number) => v < 0 ? C.noise : C.ice

/** The escaping number takes the high arc. The others start once it clears their row. */
function arc(u: number): Vec {
    return [666 * Math.cos(Math.PI * u), 72 - 340 * Math.sin(Math.PI * u)]
}

export const shift: SceneFunction = (_s, c) => {
    const focus = when(c, 'Watch'), start = [when(c, 'Shift'), when(c, 'Again')]
    const flip = [when(c, 'minus', 1), when(c, 'minus', 2)]
    const gather = beat(c, 3) - 0.3, quantum = beat(c, 4)
    const title = note('Four places  ·  one shift', 38, C.ice).at(0, -408)
    c.show('extra rule', title)
    c.hide(1, title)

    shot(c, t => {
        const k = t < start[1] ? 0 : 1
        const slide = rise(t, start[k] + 0.59, 1.25)
        const u = rise(t, start[k], flip[k] - start[k])
        const grid = rise(t, gather, 1.36)
        const opening = rise(t, -0.6, 2.9)
        const spacing = lerp(444, 188, grid)
        const x = (i: number) => 405 * grid + (i - 1.5) * spacing
        const y = (j: number) => lerp(72, -45 + (j - 1.5) * 191, grid)
        const size = lerp(149, 78, grid)
        const out: Node[] = []
        if (grid < 0.99) {
            const glints: Bead[] = []
            const tracks = [-1, 0, 1].map(offset => samples(100, a =>
                [-1040 + a * 2080, 227 + offset * 9 * Math.sin(a * 18 - t * 2)]))
            for (let i = 0; i < 130; i++) {
                const b = (hash(i, 4) + t * 0.14 + 1) % 1
                glints.push([-1060 + 2120 * b, 226 + 32 * Math.sin(i) ** 7, 1.1 + 4.6 * hash(i, 9) ** 6])
            }
            out.push(group(threads(tracks, C.blue, 1.5, 0.53), ...pinpoints(glints, C.ice))
                .opacity((1 - grid) ** 4))
        }
        const numeral = (v: number, xy: Vec, brightness: number, active = false) => {
            const color = active ? C.ink : pigment(v)
            return group(light(1.2 * size, pigment(v), brightness * 0.27), math(symbol(v), size, color))
                .at(xy)
        }
        if (grid === 0) {
            for (let i = 0; i < 3; i++) {
                out.push(numeral(rows[k][i], [x(i + slide), y(2)], 0.62))
            }
            const p = arc(u)
            const v = rows[k][3] * (t >= flip[k] ? -1 : 1)
            const look = rise(t, focus)
            if (look > 0.02) {
                // Leave room around the travelling numeral for its sign.
                const streak = Math.max(0, u - 0.1), ahead = Math.min(1, u + 0.1)
                const trail: Vec[][] = []
                if (streak > 0.15) trail.push(samples(96, f => arc(lerp(0.13, streak, f))))
                if (ahead < 0.85) trail.push(samples(96, f => arc(lerp(ahead, 0.87, f))))
                const pass = during(t, start[k] - 0.45, flip[k] + 0.55)
                out.push(threads(trail, C.ice, 2.4, 0.8 * pass),
                    gleam(12, t < flip[k] ? C.ice : C.noise).at(p[0], p[1] + 115).opacity(look))
            }
            out.push(numeral(v, p, 1.75, look > 0.4 && v > 0))
            // Sparkles enter and leave at the edges. Keep their changing bounds out of the zoom.
            return [group(...out).scale(0.73 + 0.27 * opening, [0, 72])]
        }
        for (let j = 0; j < rows.length; j++) {
            const appear = j === 2 ? 1 : rise(t, gather + 1.12 + j * 0.19, 0.44)
            if (appear < 0.02) continue
            for (let i = 0; i < 4; i++) {
                const v = rows[j][i]
                const phase = Math.max(0, Math.cos((t - gather) * 2.1 + Math.abs(v) * Math.PI / 2)) ** 3
                const level = 0.4 + 2 * phase
                out.push(numeral(v, [x(i), y(j) - 32 * (1 - appear)], level).opacity(appear * (0.74 + 0.26 * phase)))
            }
        }
        // Follow a diagonal through the repeated entries. Other diagonals pick up the same travelling light.
        for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
            const u = (t * 0.57 - 0.21 * j + i * 0.1) % 1
            const track = (v: number): Vec => [x(i + 0.32 + 0.36 * v), y(j + 0.32 + 0.36 * v)]
            const color = t < quantum ? pigment(rows[j][i]) : C.quantum
            out.push(group(threads([[track(0), track(1)]], color, 2, 0.49),
                gleam(5, color).at(track(u)).opacity(Math.sin(u * Math.PI))).opacity(rise(t, gather + 2)))
        }
        return out
    })
    const explain = [say('One row.', 96).at(-454, -132), say('Sixteen entries.', 79, C.ice).at(-454, -7)]
    c.show('whole block', explain)
    const block = note('One polynomial block', 32).at(-454, 139)
    c.show('saves space', block)
    c.swap('algebraic', [...explain, block], [
        note('X shifts the row once', 31, C.ice).at(-454, -246),
        tex('X^4 = -1', { size: 109, color: C.quantum }).at(-454, -87),
        say('Four shifts flip every sign.', 53).at(-454, 85),
    ])
}
