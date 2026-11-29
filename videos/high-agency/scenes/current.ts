// Against the current. The flow around the spark is the exact flow of an ideal fluid around a circle.
import { fadeIn, type SceneFunction } from 'vizmatic/stage'
import { C, Node, blow, burst, clamp, dots, dynamic, ease, easeIn, easeOut, hash, haze, heart, heartBold, lerp, linearGradient, mix, motes, noise, part, plain, polyPath, rays, rect, ripple, sky, span, spark, strokes, vignette, voice, type Vec } from '../kit'

const SPEED = 210, LINES = 560, WIDE = 2300
interface Drop { y: number; x: number; v: number; long: number; tone: number }
const DROPS: Drop[] = Array.from({ length: LINES }, (_, i) => ({ y: -610 + (i + hash(i)) / LINES * 1220, x: hash(i + 900) * WIDE, v: 0.75 + hash(i + 300) * 0.6, long: 40 + hash(i + 500) * 90, tone: hash(i + 700) }))

/** The height of a streamline at x, for a circle of radius r at the origin: y(1 - r²/(x²+y²)) = far. */
function bent(x: number, far: number, r: number): number {
    if (r < 1) return far
    const side = far < 0 ? -1 : 1, f = Math.abs(far)
    let y = f + r * Math.exp(-(x * x) / (r * r * 1.4))
    for (let k = 0; k < 7; k++) { const d = x * x + y * y, g = y * (1 - r * r / d) - f, slope = 1 - r * r * (x * x - y * y) / (d * d); y -= g / Math.max(0.35, slope) }
    return side * Math.max(y, f)
}

/** The gold that the next scene starts in, and the words on it. Both scenes make their own copy. */
export const goldSheet = () => rect(2100, 1240, { fill: linearGradient([0, -620], [0, 620], [[0, '#ffd98a'], [0.45, '#ffc055'], [1, '#ff8f2e']]), stroke: null })
export const TAP_TEXT = ['you are the tap', 0, -6, 226, C.dark] as const

export const current: SceneFunction = (s, c) => {
    const T = {
        told: c.cue('You wait to be told').start, ready: c.cue('You wait to be ready').start, see: c.cue('You wait to see').start, carries: c.cue('And the current carries').start,
        but: c.beats[1]!.start, nothing: c.cue('nothing says').start, float: c.cue('you have to float').end,
        opt: c.beats[2]!.start, full: c.cue('half full').start, empty: c.cue('half empty').start, high: c.cue('High agency says').start, tap: c.cue('tap').start, end: c.end,
    }
    const t0 = c.window.from
    // Where the spark is, and how hard the stream must bend around it.
    const where = (t: number): Vec => {
        const carried = lerp(-520, 430, part(t, t0, T.but + 0.4)) + Math.sin(t * 0.9) * 14
        const drive = ease((t - T.nothing - 0.15) / 2.4)
        const x = lerp(carried, -330, drive), y = Math.sin(t * 0.7) * 36 * (1 - drive)
        const up = ease((t - T.opt + 0.2) / 1.2)
        return [lerp(x, 0, up), lerp(y, -372, up)]
    }
    const might = (t: number) => 190 * part(t, T.nothing - 0.15, T.nothing + 0.5) * (1 + 0.35 * blow(t, T.nothing + 0.2, 1.2)) * (1 - ease((t - T.opt + 0.3) / 0.9))

    s.add(dynamic((t) => {
        const [px, py] = where(t), r = might(t), quiet = 1 - 0.93 * part(t, T.opt - 0.3, T.opt + 0.7), wake = part(t, T.nothing, T.nothing + 1.4)
        const out: Node[] = [sky([[0, '#050a1d'], [0.5, mix('#0a1a44', '#101b3e', wake)], [1, mix('#06102c', '#1a1430', wake)]])]
        out.push(haze(px, py, 760, mix('#3b63d8', '#e08a2a', wake) + '3a'))
        // The stream: cold where it carries, and gold behind the one that will not be carried.
        const cold: Vec[][] = [], mid: Vec[][] = [], gold: Vec[][] = []
        for (const d of DROPS) {
            const sway = Math.sin(d.y * 0.013 + t * 0.35) * 22, x = ((d.x + t * SPEED * d.v) % WIDE) - WIDE / 2, far = d.y + sway - py
            const line: Vec[] = []
            for (let k = 0; k <= 4; k++) { const sx = x - d.long * (1 - k / 4) * (0.7 + 0.5 * d.v), y = bent(sx - px, far, r); line.push([sx, y + py]) }
            const dx = x - px, near = r > 1 ? Math.exp(-Math.pow((line[4]![1] - py) / (r * 1.9), 2)) * clamp((dx + r * 0.9) / (r * 1.2)) * Math.exp(-Math.max(0, dx) / 1500) : 0
            ;(near > 0.45 ? gold : d.tone > 0.6 ? mid : cold).push(line)
        }
        out.push(strokes(cold, '#4d74c9', 2, 0.42 * quiet), strokes(mid, '#86aaf2', 2.6, 0.5 * quiet), strokes(gold, C.spark, 3, 0.85 * quiet * wake).set('blend', 'screen'))
        // The wave in front of it.
        if (r > 2 && quiet > 0.1) {
            const bow = Array.from({ length: 41 }, (_, i) => { const a = Math.PI / 2 + 0.25 + (i / 40) * (Math.PI - 0.5), k = r * (1.04 + 0.012 * Math.sin(t * 6)); return [px + Math.cos(a) * k, py + Math.sin(a) * k] as Vec })
            out.push(strokes([bow], C.hot, 5, 0.7 * quiet * wake, 16), strokes([bow.map(([x, y]) => [px + (x - px) * 1.14, py + (y - py) * 1.14] as Vec)], C.spark, 2.5, 0.4 * quiet * wake))
        }
        out.push(...burst(px, py, t, T.nothing + 0.15, 90, 900, 1.3, C.spark, 9, 0, Math.PI * 0.6, Math.PI * 1.4, 4), ...ripple(px, py, t, T.nothing + 0.12, 520, 1.2, C.spark, 5))
        return out
    }))

    // What the stream carries with you.
    for (const [words, at, y, lane] of [['wait to be told', T.told, -250, 0], ['wait to be ready', T.ready, 232, 1], ['wait to see what happens', T.see, -104, 2]] as const) {
        const node = voice(words, 0, 0, 92, '#cfdcf9', 'left')
        s.add(dynamic((t) => {
            const a = span(t, at - 0.1, T.nothing + 0.35, 0.4, 0.5)
            if (a < 0.01) return []
            const push = Math.pow(Math.max(0, t - T.but), 2) * 260
            return [node.clone().at(-860 + lane * 90 + (t - at) * 66 + push, y + Math.sin(t * 0.8 + lane * 2) * 14).opacity(a * 0.92)]
        }))
    }
    s.add(dynamic((t) => { const a = span(t, T.but - 0.3, T.opt, 0.4); return a < 0.01 ? [] : [new Node(polyPath([[-1060, 220], [1060, 220], [1060, 620], [-1060, 620]], true)).fill(linearGradient([0, 240], [0, 400], [[0, '#04081a00'], [1, '#04081ae8']]), a)] }))
    const no = heartBold('But nothing says you have to float.', 0, 404, 104, C.ink)
    c.showWords(no)
    c.hide(2, no, { fade: 0.3, lead: 0.3 })

    // The glass, and what pours into it.
    const top = -120, bottom = 380, wide = 186, narrow = 140
    const side = (y: number) => lerp(wide, narrow, (y - top) / (bottom - top))
    s.add(dynamic((t) => {
        const a = part(t, T.opt - 0.05, T.opt + 0.7)
        if (a < 0.01) return []
        const rise = lerp(60, 0, easeOut((t - T.opt) / 0.9)), out: Node[] = []
        const pour = part(t, T.tap - 0.02, T.tap + 0.18), fill = lerp(0.5, 1.02, easeIn((t - T.tap - 0.12) / 0.75, 1.6)), gold = part(t, T.tap, T.tap + 0.6)
        const level = lerp(bottom - 12, top + 8, fill) + rise
        const wave = (x: number) => Math.sin(x * 0.03 + t * 3) * (3 + 13 * gold) + Math.sin(x * 0.071 - t * 5) * (1.5 + 8 * gold)
        const water: Vec[] = [[-side(level - rise) + 7, level]]
        for (let i = 0; i <= 30; i++) { const x = lerp(-side(level - rise) + 7, side(level - rise) - 7, i / 30); water.push([x, level + wave(x)]) }
        water.push([narrow - 9, bottom - 10 + rise], [-narrow + 9, bottom - 10 + rise])
        out.push(haze(0, 160, 620, mix('#3b78d8', '#ffab3d', gold) + '44', a))
        out.push(new Node(polyPath(water, true)).fill(linearGradient([0, level], [0, bottom], [[0, mix('#63a8ff', '#ffe2a0', gold)], [1, mix('#1c4fae', '#ff9a34', gold)]]), 0.88 * a))
        out.push(strokes([water.slice(1, 32)], mix('#d5e8ff', '#fff6df', gold), 5, 0.95 * a, 8))
        if (gold > 0.05) out.push(dots(Array.from({ length: 46 }, (_, i) => { const u = (hash(i) + t * (0.35 + hash(i + 4) * 0.7)) % 1, y = lerp(bottom - 20, level + 8, u); return [(hash(i + 8) * 2 - 1) * (side(y) - 26), y, 0.5 + hash(i + 6)] as const }), 5, '#fff3d6', 0.75 * gold))
        const glass: Vec[] = [[-wide - 2, top + rise], [-narrow, bottom + rise], [narrow, bottom + rise], [wide + 2, top + rise]]
        out.push(strokes([glass], '#e9f2ff', 7, 0.92 * a, 8), strokes([[[-wide + 22, top + 30 + rise], [-narrow + 20, bottom - 40 + rise]]], '#ffffff', 9, 0.22 * a), strokes([[[-wide - 2, top + rise], [wide + 2, top + rise]]], '#e9f2ff', 2, 0.35 * a))
        // The stream from the spark.
        if (pour > 0.01) {
            const [sx, sy] = where(t), end = lerp(sy, level, pour), w = 24
            const edge = (k: number): Vec[] => Array.from({ length: 24 }, (_, i) => { const y = lerp(sy, end, i / 23); return [sx + k * (w * (0.6 + 0.4 * noise(y * 0.02 - t * 9, k + 3)) + Math.sin(y * 0.05 - t * 16) * 2), y] as Vec })
            out.push(new Node(polyPath([...edge(-1), ...edge(1).reverse()], true)).fill(linearGradient([sx - w, 0], [sx + w, 0], [[0, C.ember], [0.5, '#fff8e6'], [1, C.ember]]), 1).glow(26, C.spark))
        }
        // It runs over.
        const over = t - T.tap - 0.75
        if (over > 0) for (const k of [-1, 1]) {
            const fall = Math.min(760, over * over * 1500), reach = 26 + over * 60
            const lip: Vec = [k * (wide + 2), top - 4], pts = (o: number): Vec[] => Array.from({ length: 12 }, (_, i) => { const u = i / 11; return [lip[0] + k * (reach * Math.sqrt(u) + o), lip[1] + fall * u + Math.sin(u * 9 - t * 12) * 3] as Vec })
            out.push(new Node(polyPath([...pts(-12), ...pts(16).reverse()], true)).fill(linearGradient([0, top], [0, top + 700], [[0, '#fff2cc'], [0.4, C.spark], [1, C.ember]]), 0.96).glow(18, C.spark))
        }
        return out
    }))
    const sayFull = [heart('half full', -330, 122, 100, C.clear, 'right'), plain('the optimist', -330, 40, 36, C.muted, 'right')]
    const sayEmpty = [heart('half empty', 330, 122, 100, C.dare, 'left'), plain('the pessimist', 330, 40, 36, C.muted, 'left')]
    c.show('half full', sayFull)
    c.show('half empty', sayEmpty)

    s.add(dynamic((t) => {
        const [x, y] = where(t), on = part(t, T.nothing, T.nothing + 0.6), hit = blow(t, T.tap, 1.2)
        const tail = Array.from({ length: 14 }, (_, i) => { const q = where(t - i * 0.03); return [q[0], q[1]] as Vec })
        return [
            ...rays(x, y, 10, 520 + 500 * hit, 30, t, 0.22 * on + 0.5 * hit, C.spark, 0.7),
            strokes([tail], C.spark, 6, 0.4 * on),
            ...spark(x, y, (lerp(11, 17, on) + Math.sin(t * 3)) * (1 + 0.9 * hit), t, part(t, t0, t0 + 0.3) * lerp(0.75, 1, on)),
            ...ripple(x, y, t, T.tap, 900, 1.1, C.hot, 6),
        ]
    }))

    // The flood. The next scene starts in it.
    const flood = dynamic((t) => {
        const u = (t - T.tap - 0.55) / 1.0
        if (u <= 0) return []
        const base = lerp(660, -720, ease(u)), crest = (k: number): Vec[] => Array.from({ length: 49 }, (_, i) => { const x = -1060 + i * 44.2; return [x, base + k * 34 + Math.sin(x * 0.006 + t * 3.1 + k) * 34 + Math.sin(x * 0.017 - t * 4.3 + k * 2) * 15] as Vec })
        const body = (k: number, stops: readonly (readonly [number, string])[], a: number) => new Node(polyPath([...crest(k), [1100, 800], [-1100, 800]], true)).fill(linearGradient([0, base], [0, base + 1300], stops.map(([x, y]) => [x, y] as [number, string])), a)
        return [body(-1.3, [[0, '#ffe9b5'], [1, '#ff9a34']], 0.45), body(0, [[0, '#fff0c9'], [0.16, '#ffcf73'], [1, '#ff8f2e']], 1), strokes([crest(0)], '#fffaf0', 7, 0.95, 18)]
    })
    flood.zIndex(8)
    s.add(flood)
    const gold = goldSheet(), tap = heartBold(...TAP_TEXT)
    c.keep([gold, tap])
    s.at(T.tap + 1.02, () => s.add(tap.zIndex(9)))
    s.at(T.tap + 1.25, () => s.play(fadeIn(gold.zIndex(8), { duration: 0.3 })))
    s.add(dynamic((t) => motes(t, 50, 0.4 * part(t, t0, t0 + 1) * (1 - part(t, T.opt - 0.5, T.opt)), '#bcd2ff', [60, -4], 2)), vignette(0.75).zIndex(5))
}
