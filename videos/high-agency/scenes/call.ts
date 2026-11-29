// One phone call. The cell, the phone, the sky of everyone you know, and the one light that you chose.
import type { SceneFunction } from 'vizmatic/stage'
import { C, TAU, Node, alpha, blow, burst, circle, clamp, dots, dynamic, ease, easeOut, hash, haze, heart, heartBold, lens, lerp, linearGradient, mix, mix3, motes, noise, part, plain, polyPath, power, rays, ripple, sheet, sky, span, spark, stars, strokes, vignette, voice, type Vec, type Vec3 } from '../kit'
import { BARS, PHONE, bar, corridor, crossbar, phone } from './cell'

const PEOPLE = ['a lawyer', 'an old friend', 'your boss', 'a cousin', 'the neighbor', 'a senator', 'your coach', 'a teammate', 'a teacher', 'a banker']
interface Star { x: number; y: number; z: number; r: number; name?: string; role?: 'smart' | 'rich' }
const SKY: Star[] = Array.from({ length: 150 }, (_, i) => {
    const a = hash(i + 1) * TAU, d = 190 + Math.pow(hash(i + 60), 0.75) * 900
    return { x: Math.cos(a) * d * 1.25, y: Math.sin(a) * d * 0.66, z: 0.55 + hash(i + 200) * 0.9, r: 1.6 + hash(i + 300) * 2.2 }
})
// Twelve names on a ring. Two of them are the answers that you did not give.
const RING = [...PEOPLE.slice(0, 1), 'the richest', ...PEOPLE.slice(1, 6), 'the smartest', ...PEOPLE.slice(6)]
RING.forEach((name, i) => {
    const a = (i + 0.35) / RING.length * TAU, role = name === 'the smartest' ? 'smart' : name === 'the richest' ? 'rich' : undefined
    SKY[i] = { x: Math.cos(a) * (600 + 150 * hash(i + 4)), y: Math.sin(a) * (310 + 70 * hash(i + 8)), z: 1, r: role ? 5.6 : 4.2, name, role }
})

export const call: SceneFunction = (s, c) => {
    const T = {
        lawyer: c.cue('No lawyer').start, one: c.cue('one phone call').start, One: c.words(1).filter((w) => w.text.toLowerCase() === 'one')[1]!.start, who: c.cue('Who do you call').start,
        mind: c.beats[2]!.start, smart: c.cue('the smartest').start, rich: c.cue('the richest').start, picked: c.cue('You picked the one').start, way: c.cue('find a way').start,
        name: c.cue('What you just saw').start, high: c.cue('High agency').start, agency: c.cue('High agency').end, grow: c.cue('And you can grow').start, now: c.cue('Starting now').start, end: c.end,
    }
    const through = T.who - 0.1, sky0 = T.mind - 0.5

    s.add(dynamic((t) => {
        if (t > sky0 + 0.9) return []
        // The camera stands in the cell, comes to the bars, and then goes between two of them to the phone.
        const a = easeOut(t / T.who, 2), b = ease((t - through) / 1.5)
        const eye: Vec3 = mix3(mix3([0.1, -6.8, 1.62], [0.52, -4.9, 1.7], a), [PHONE[0] + 0.02, PHONE[1] - 3.0, PHONE[2] - 0.28], b)
        const sway = (1 - b) * 0.05
        const view = lens({ eye: [eye[0] + Math.sin(t * 0.43) * sway, eye[1], eye[2] + Math.cos(t * 0.37) * sway], target: mix3([0.5, 6, 1.75], [PHONE[0], PHONE[1], PHONE[2] - 0.28], Math.max(part(t, 0, 6) * 0.3, b)), focal: 1400 })
        // The lamp flickers on.
        const on = part(t, 0.35, 0.5) * (0.25 + 0.75 * part(t, 1.1, 1.3)) * (t < 1.1 ? 0.55 + 0.45 * Math.sign(Math.sin(t * 47)) : 1) * (0.94 + 0.06 * noise(t * 9))
        const lit = part(t, T.one - 0.1, T.one + 0.5) * (0.8 + 0.2 * Math.sin(t * 6))
        const out: Node[] = [sheet(C.bg, 1), ...corridor(view, t, on, Math.max(-2.4, eye[1] + 0.5)), ...phone(view, t, lit, 0, on)]
        const p = view(...PHONE)
        if (p) for (const at of [T.one + 0.1, T.One, T.One + 0.5]) out.push(...ripple(p.x, p.y, t, at, 2.6 * p.scale, 1.5, C.spark, 3))
        out.push(...crossbar(view, 0.28), ...crossbar(view, 3.45))
        for (const x of BARS) out.push(...bar(view, x, { warm: 0.25 * lit }))
        // Moonlight from behind: five shadows would be dark on dark, so the cold light is on the air.
        out.push(haze(-900, -420, 900, '#4a6fc43a', 0.9 * (1 - b)))
        out.push(...motes(t, 60, 0.5 * (1 - b), '#b8cdf5', [7, -6], 1), vignette(0.9))
        out.push(sheet(C.bg, 0.88 * (1 - part(t, 0, 1.1))), sheet(C.bg, part(t, sky0 - 0.35, sky0 + 0.35)))
        return out
    }))

    // The words of the cell, on a floor of shadow.
    s.add(dynamic((t) => {
        const a = Math.max(span(t, T.lawyer - 0.3, T.one, 0.4), span(t, T.who - 0.2, T.mind, 0.3))
        return a < 0.01 ? [] : [new Node(polyPath([[-1060, 120], [1060, 120], [1060, 620], [-1060, 620]], true)).fill(linearGradient([0, 120], [0, 400], [[0, '#04060d00'], [0.7, '#04060dcc'], [1, '#04060df2']]), a)]
    }))
    const no = [heart('No lawyer.', -890, 214, 96, C.ink, 'left'), heart('No money.', -890, 324, 96, C.ink, 'left')]
    c.showWords(no[0]!, {})
    c.showWords(no[1]!, {})
    const charge = heart('No idea what the charge is.', -890, 434, 96, C.muted, 'left')
    c.showWords(charge, {})
    c.hide('You get one phone', [...no, charge], { fade: 0.25 })
    const question = heartBold('Who do you call?', 0, 404, 148, C.ink)
    c.showWords(question, {})
    c.hide('Someone just came', question, { fade: 0.2, lead: 0.35 })

    // Everyone you know, as a sky.
    s.add(dynamic((t) => {
        if (t < sky0 - 0.3) return []
        const u = t - sky0, born = part(t, sky0 - 0.2, sky0 + 1), title = part(t, T.high - 0.12, T.high + 0.05)
        const chosen = part(t, T.picked + 0.3, T.way + 0.5), turn = u * 0.012, push = 1 + 0.05 * u / 10 + 0.22 * easeOut((t - T.picked) / 4, 2) + 0.6 * easeIn2((t - T.high + 0.9) / 0.9)
        const out: Node[] = [sky([[0, '#050817'], [0.55, mix('#0a1230', '#1c1430', chosen)], [1, mix('#101b40', '#33202a', chosen)]], born), ...stars(t, 0.5 * born, 240, 3)]
        out.push(haze(0, 0, 900, mix('#2a4bb0', '#b8671d', chosen) + '40', born))
        const at = (p: Star): Vec => { const z = p.z * push * lerp(0.2, 1, easeOut(u / 1.4, 3)), x = p.x * Math.cos(turn) - p.y * Math.sin(turn), y = p.x * Math.sin(turn) + p.y * Math.cos(turn); return [x * z, y * z] }
        const keep = 1 - title, dim = 1 - 0.82 * chosen
        out.push(dots(SKY.slice(RING.length).map((p, i) => [...at(p), p.r * (0.8 + 0.3 * Math.sin(t * 2 + i))] as const), 1, '#cfdcff', 0.8 * born * dim * keep))
        // Thin lines from you to the people you know.
        out.push(strokes(SKY.filter((p) => p.name).map((p) => { const q = at(p); return [[q[0] * 0.06, q[1] * 0.06], [q[0] * 0.94, q[1] * 0.94]] as Vec[] }), '#8fb0ff', 1.6, 0.26 * born * dim * keep))
        for (const p of SKY) {
            if (!p.name) continue
            const q = at(p), when = p.role === 'smart' ? T.smart : p.role === 'rich' ? T.rich : 0
            const flare = p.role ? part(t, when - 0.1, when + 0.25) * (1 - part(t, when + 1.3, when + 1.9)) : 0, off = p.role ? 1 - 0.75 * part(t, when + 1.3, when + 1.9) : 1
            const a = born * dim * keep * off * part(t, sky0 + 0.75, sky0 + 1.15) * (1 - part(t, T.name - 0.2, T.name + 0.5))
            if (a < 0.02) continue
            out.push(haze(q[0], q[1], 60 + 120 * flare, '#9fc0ff66', a * (0.6 + flare)), circle(p.r * (1 + 0.9 * flare), { fill: '#f2f6ff', stroke: null }).at(q).opacity(a))
            out.push(plain(p.name, q[0], q[1] + 38 + 10 * flare, 32 + 12 * flare, flare > 0.02 ? C.ink : C.muted).opacity(a * (p.role ? 0.45 + 0.55 * flare : 0.62)))
        }
        return out
    }))

    // The one you chose: the spark is born.
    s.add(dynamic((t) => {
        if (t < T.picked - 0.2) return []
        const b = part(t, T.picked, T.way + 0.6), hit = blow(t, T.high, 0.9), leave = part(t, T.end - 1.0, T.end - 0.05)
        const out: Node[] = []
        const r = lerp(5, 17, b) * (1 + 1.4 * hit) * (1 + 0.06 * Math.sin(t * 5))
        out.push(...rays(0, 0, 10, 900, 44, t, 0.34 * b * (1 - leave), C.spark, 0.8))
        out.push(...rays(0, 0, 10, 1500, 34, t * 1.5, 0.9 * hit, C.hot, 0.9))
        const fade = part(t, T.high - 0.12, T.high + 0.1)
        out.push(...spark(0, 0, r, t, b * (1 - 0.72 * fade * (1 - leave))))
        for (const [d, w] of [[0, 8], [0.16, 4], [0.34, 3]] as const) out.push(...ripple(0, 0, t, T.high + d, 1500, 1.5, C.spark, w, 0.62))
        out.push(...burst(0, 0, t, T.high, 160, 2200, 1.3, C.spark, 5, 60, 0, TAU, 4), ...burst(0, 0, t, T.agency, 260, 2800, 1.7, C.spark, 15, 60, 0, TAU, 4))
        for (const [d, w] of [[0, 9], [0.2, 4]] as const) out.push(...ripple(0, 0, t, T.agency + d, 1700, 1.6, C.hot, w, 0.62))
        out.push(...rays(0, 0, 10, 1600, 40, t * 1.5, 0.7 * blow(t, T.agency, 1.1), C.hot, 0.9))
        return out
    }))
    const found = voice('the one who would find a way', 0, 172, 92, C.spark)
    c.showWords(found)
    c.hide('What you just saw', found, { fade: 0.3 })

    // The title.
    const name = power('HIGH AGENCY', 0, -14, 176, C.ink)
    s.add(dynamic((t) => {
        if (t < T.high - 0.05) return []
        const u = (t - T.high) / 0.5, a = part(t, T.high - 0.02, T.high + 0.06) * (1 - part(t, T.end - 0.9, T.end - 0.25)), k = (1 + 0.55 * Math.pow(1 - clamp(u), 3)) * (1 + 0.007 * (t - T.high)), shake = blow(t, T.high, 0.35) * 14
        const node = name.clone().at(Math.sin(t * 71) * shake, -14 + Math.cos(t * 83) * shake).scale(k).opacity(a)
        node.glow(16, C.ember)
        return [
            haze(0, -10, 1150, alpha(C.ember, 0.5), a * (0.4 + 0.6 * blow(t, T.high, 1.4)), 0.4), node,
            new Node(polyPath([[-620 * easeOut(u), 124], [620 * easeOut(u), 124], [620 * easeOut(u), 127], [-620 * easeOut(u), 127]], true)).fill(linearGradient([-620, 0], [620, 0], [[0, alpha(C.spark, 0)], [0.5, C.spark], [1, alpha(C.spark, 0)]]), a),
            sheet('#fff4dc', 0.85 * Math.max(0, 1 - (t - T.high) / 0.22)),
        ]
    }))
    const grow = heart('And you can grow it.', 0, 214, 84, C.spark)
    c.showWords(grow)
    const start = heart('Starting now.', 0, 320, 84, C.ink)
    c.showWords(start)
    s.add(vignette(0.7).zIndex(5))
}
const easeIn2 = (u: number) => Math.pow(clamp(u), 2) * (u > 1 ? 0 : 1)
