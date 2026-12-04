import { circle, group, linearGradient, segments, tex, type Node, type SceneFunction, type Vec } from 'vizmatic/stage'
import { C, between, clamp, gleam, lens, lerp, light, math, note, pinpoints, polar, rise, samples, say, shot, smooth, tau, threads, when, type Bead } from '../kit'
import { degree, dsa, dsaShapes, kem, ranks } from '../model'

/** Each radial stroke is one coefficient position. The light moves independently of the strokes. */
function wheel(t: number, r: number, tilt: number, roll: number, level: number, detail: number, bend = 1, head = 0.18 + t / 10, sweep = 0) {
    const view = lens(r, tilt, roll, 7)
    const at = (u: number, radius: number, z = 0): Vec => {
        const ring = view(...polar(radius, (u + 0.25) * tau), z)
        return bend >= 1 ? ring : between([(u - 0.5) * 1540, (1 - radius) * r], ring, bend)
    }
    const rims = [1, 0.83].map(r => samples(256, u => at(u, r)))
    const sheen = linearGradient(polar(-r, t * 0.46), polar(r, t * 0.46),
        [C.ice, '#5385b9', '#395782', '#395782', '#5385b9', C.ice])
    const grooves: Node[] = []
    const count = 2 ** Math.ceil(level)
    const pitch = r * tau / 2 ** level
    // At each doubling, fade in the odd positions between the original ones.
    // Use the continuous pitch for the width so existing marks never jump in size.
    const step = Number.isInteger(level) ? 1 : 2
    for (let k = 0; k < step && detail > 0; k++) {
        const paths: Vec[][] = [], beads: Bead[] = []
        for (let j = k; j < count; j += step) {
            const u = j / count, p = at(u, 1)
            paths.push([at(u, 0.845), p])
            beads.push([...p, Math.min(0.2 * pitch, 7)])
        }
        const width = Math.min(0.37 * pitch, 4.8)
        grooves.push(group(segments(paths, { stroke: sheen, width }), ...pinpoints(beads, C.ice))
            .opacity(detail * (k ? smooth(level % 1) : 1)))
    }
    const ribbon = [...rims[0], ...rims[1].slice().reverse()]
    return group(
        light(r * 1.3, C.cyan, 0.12),
        threads([samples(256, u => at(u, 1, -0.036))], C.blue, 2.5, 0.52),
        segments([ribbon], { fill: sheen, stroke: null, opacity: lerp(0.65, 0.1, detail) }),
        threads(rims, C.cyan, 2.6, 0.6),
        ...grooves,
        ...(sweep > 0 ? [threads([samples(256, u => at(u * sweep, 1))], C.ice, 5, 0.82)] : []),
        gleam(13, C.ice).at(at((head % 1 + 1) % 1, 1)),
    )
}

export const growth: SceneFunction = (_s, c) => {
    const first = when(c, 'keep two'), enlarge = when(c, 'give each')
    const bound = when(c, 'quantum cost')
    const now = when(c, 'watch'), add = [when(c, 'Three', 5), when(c, 'Four', 5)]
    const count = when(c, 'Look'), still = when(c, 'Still', 6), signature = when(c, 'signature')
    const pair = note('More places per ring', 42, C.ice).at(0, 346)
    c.show('give each', pair)
    c.hide(2, pair, { lead: -0.92 })

    shot(c, t => {
        const bend = rise(t, 0.43, 2.13)
        const two = rise(t, first - 1.3, 1.4)
        const zoom = rise(t, bound - 2.2, 2.18)
        const through = rise(t, now - 1.1, 1.24)
        const grow = rise(t, enlarge - 0.35, 3.95)
        const r = 355 - 165 * two + 170 * grow
        // Reveal the dense interleaved strokes only after the camera settles.
        const level = 4 + 2 * grow + 3 * rise(t, bound, 3.6)
        const detail = (1 - 0.88 * Math.sin(Math.PI * zoom) ** 2) * (1 - rise(t, now - 1.6, 0.5))
        const out: Node[] = []
        for (const i of [1, 0]) {
            if (i === 1 && two < 0.02) continue
            const side = i ? 1 : -1
            const radius = lerp(r, i ? 901 : 643, zoom) + 930 * through
            const tilt = lerp(0.71 + 0.14 * Math.sin(0.54 * t), 0.48, zoom)
            const roll = lerp(side * 0.23, -0.38, zoom)
            out.push(wheel(t + i * 1.72, radius, tilt, roll, level, detail, bend)
                .at(side * 426 * two * (1 - zoom), -67 + 43 * zoom)
                .opacity((i ? two : 1) * (1 - through)))
        }
        return out
    }, -3, now + 0.1)
    const big = [say('Quasi-polynomial', 72, C.quantum).at(0, -183),
        tex('n^{O(\\log n)}', { size: 111 }).at(0, -21),
        math('Same ring count  ·  more places per ring (n)', 34, C.ice).at(0, 140)]
    c.show('quantum cost', big, { stagger: 0.48 })
    c.hide('Now', big, { lead: 0.65 })

    // Tilt each wheel sideways, then turn the first one face on and sweep its positions.
    shot(c, t => {
        const k = 2 + rise(t, add[0] - 0.23, 0.55) + rise(t, add[1] - 0.23, 0.55)
        const close = rise(t, count - 0.45, 1.46)
        const enter = rise(t, now - 0.46, 0.98)
        const leave = rise(t, signature - 0.74, 1.12)
        const sweep = rise(t, count + 0.9, still - count - 0.9)
        const head = (t - count - 0.9) * (1 - close) / 8 + sweep
        const detail = rise(t, count + 0.82, 0.46) * (1 - rise(t, signature - 1.08, 0.37))
        const drawn: Node[] = []
        for (let i = 3; i >= 0; i--) {
            const visible = clamp(k - i) * (i === 0 ? 1 : 1 - close) * enter * (1 - leave)
            if (visible < 0.02) continue
            const center = (i - (k - 1) / 2) * lerp(532, 409, (k - 2) / 2)
            const radius = lerp(306, 436, close) * (0.58 + 0.42 * enter) * (1 - 0.84 * leave)
            const tilt = (1.06 + 0.08 * Math.sin(t * 0.55)) * (1 - close)
            const roll = lerp(Math.PI * (0.47 + 0.028 * Math.cos(t * 0.5)), Math.PI, close)
            const x = i ? center + 562 * close : center * (1 - close) + 379 * leave
            drawn.push(wheel(t + i * 0.89, radius, tilt, roll, Math.log2(degree), detail, 1, head + i * 0.22, sweep)
                .at(x, -24).opacity(visible))
        }
        return drawn
    }, now - 0.46, signature + 0.36)

    const legend = note('One ML-KEM vector', 37, C.ice).at(0, -430)
    const names = ranks.map(k => math(kem(k), 52).at(0, 346))
    c.show('higher', [legend, names[0]])
    c.swap('Three', names[0], names[1], { beat: 5, fade: 0.13 })
    c.swap('Four', names[1], names[2], { beat: 5, fade: 0.13 })
    c.hide('Look', [names[2], legend], { lead: 0.47 })
    const number = [say(String(degree), 224).at(0, -73), note('Places per ring', 33, C.ice).at(0, 110)]
    c.show('Still', number, { beat: 6, lead: 0.06 })
    c.hide(7, number, { lead: 0.67 })

    const step = [when(c, 'too', 7), when(c, 'speedup', 7)]
    shot(c, t => {
        const a = rise(t, step[0] - 0.29, 0.62), b = rise(t, step[1] - 0.29, 0.62)
        const blend = (axis: number) => dsaShapes[0][axis] * (1 - a) + dsaShapes[1][axis] * (a - b) + dsaShapes[2][axis] * b
        const k = blend(0), l = blend(1), gap = 102
        const nodes: Node[] = []
        for (let j = 0; j < k; j++) for (let i = 0; i < l; i++) {
            const visible = clamp(Math.min(k - j, l - i))
            const r = 0.37 * gap, f = t * 2 - i - 0.71 * j
            const bright = (1 + Math.sin(f)) / 2
            const emblem = group(circle(r, { stroke: C.blue, width: r * 0.14 }),
                circle(r, { stroke: C.ice, width: 1.6 + 2.5 * bright }),
                light(r * 1.35, C.ice, 0.13 + 0.17 * bright),
                gleam(5 + 2 * bright, C.cyan).at(polar(r, f)))
            nodes.push(emblem.at(412 + (i - (l - 1) / 2) * gap, -37 + (j - (k - 1) / 2) * gap)
                .opacity(visible * (0.65 + bright * 0.35)))
        }
        const shape = dsaShapes[Number(t > step[0]) + Number(t > step[1])]
        nodes.push(math(dsa(shape), 64).at(-472, -200), math(shape.join(' × '), 87).at(-472, -61),
            note('Polynomial matrix', 32).at(-472, 43), math(`${degree} places per ring`, 49, C.ice).at(-472, 209))
        return [group(...nodes).opacity(rise(t, signature, 0.64))]
    }, signature)
}
