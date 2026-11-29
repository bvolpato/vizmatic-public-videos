// This one. Four thousand weeks, one of them lit. Three small steps. A phone that rings. The name they call.
import { assertEqual, type SceneFunction } from 'vizmatic/stage'
import { C, TAU, Node, blow, burst, caps, clamp, dots, dynamic, ease, easeIn, easeOut, hash, haze, heart, heartBold, lens, lerp, linearGradient, mix, motes, noise, part, plain, polyPath, rays, ripple, sheet, sky, span, spark, stars, vignette, voice, type Vec } from '../kit'
import { PHONE, phone } from './cell'

// Eighty years of weeks: 104 columns of 40.
const COLS = 104, ROWS = 40, WEEKS = 80 * 52, STEP = 17.4
assertEqual(COLS * ROWS, WEEKS, 'the grid has each week of eighty years')
const THIS = 1694 // the place of this week in the grid. It is an illustration: a person of 32.
const spot = (i: number): Vec => [(i % COLS - (COLS - 1) / 2) * STEP, (Math.floor(i / COLS) - (ROWS - 1) / 2) * STEP]

export const now: SceneFunction = (s, c) => {
    const T = {
        weeks: c.cue('four thousand weeks').start, behind: c.cue('The ones behind you').start, ahead: c.cue('The ones ahead').start, exact: c.cue('You get to steer').start, one: c.cue('This one').start,
        pick: c.beats[1]!.start, know: c.cue('You already know').start, send: c.cue('Send the message').start, open: c.cue('Open the blank page').start, write: c.cue('Write the letter').start,
        small: c.cue('Make it small').start, real: c.cue('Make it real').start, today: c.cue('Do it today').start, again: c.cue('Then come back').start, againEnd: c.cue('and do it again').end,
        because: c.beats[2]!.start, call: c.cue('one phone call').end, be: c.beats[3]!.start, they: c.cue('they call').end, end: c.end,
    }
    const open = c.window.from

    // ── The weeks ──
    const me = spot(THIS)
    s.add(dynamic((t) => {
        const a = 1 - part(t, T.pick + 0.2, T.pick + 1.0)
        if (a < 0.01) return []
        const zoom = 1 + 46 * easeIn((t - T.one - 0.15) / (T.pick + 0.9 - T.one), 3.2), pan = ease((t - T.one + 0.3) / 1.6)
        const P = ([x, y]: Vec): Vec => [(x - me[0] * pan) * zoom, (y - me[1] * pan) * zoom + 8]
        const out: Node[] = [sky([[0, '#060914'], [0.6, '#0b1330'], [1, '#060914']], a), haze(...P(me), 700, '#ff9d4544', a * part(t, T.one, T.one + 0.6))]
        const drawn = easeOut((t - open) / 2.4, 2) * WEEKS, spent = part(t, T.behind, T.behind + 1.4) * THIS, future = part(t, T.ahead, T.ahead + 0.9)
        const past: [number, number, number][] = [], gone: [number, number, number][] = [], next: [number, number, number][] = []
        for (let i = 0; i < Math.min(WEEKS, drawn); i++) {
            if (i === THIS) continue
            const p = P(spot(i))
            if (Math.abs(p[0]) > 1000 || Math.abs(p[1]) > 580) continue
            const d = 1 - 0.35 * noise(i * 0.7, t * 0.6)
            if (i < THIS) (i < spent ? gone : past).push([p[0], p[1], d])
            else next.push([p[0], p[1], d])
        }
        const r = 5.6 * Math.min(zoom, 9)
        out.push(dots(past, r, '#c3d0f2', 0.85 * a), dots(gone, r * 0.72, '#2b3658', 0.8 * a), dots(next, r, mix('#c3d0f2', '#8197d6', future), lerp(0.85, 0.5, future) * a))
        const q = P(me), lit = part(t, T.exact, T.one + 0.2)
        out.push(...rays(q[0], q[1], 8, 200 + 700 * lit, 36, t, 0.5 * lit * a, C.spark, 0.8), ...spark(q[0], q[1], lerp(5.4, 15, lit) * (1 + 1.2 * blow(t, T.one, 0.8)), t, a * part(t, T.exact - 0.1, T.one)))
        for (const d of [0, 0.18]) out.push(...ripple(q[0], q[1], t, T.one + d, 620, 1.2, C.spark, 5))
        if (t < T.exact) out.push(dots([q], 5.6, '#c3d0f2', 0.85 * a * part(t, open, open + 1)))
        out.push(vignette(0.8))
        return out
    }))
    const back = dynamic((t) => {
        const on = part(t, open + 0.1, open + 0.6) * (1 - part(t, T.pick - 0.4, T.pick))
        return on < 0.01 ? [] : [new Node(polyPath([[-1060, 250], [1060, 250], [1060, 600], [-1060, 600]], true)).fill(linearGradient([0, 270], [0, 440], [[0, '#06091400'], [1, '#060914f2']]), on)]
    })
    s.add(back)
    const count = heart('about four thousand weeks', 0, 440, 112, C.ink)
    c.showWords(count)
    c.hide('The ones behind you', count, { fade: 0.2, lead: 0.25 })
    const spentT = voice('spent', 0, 440, 118, '#8fa0cf'), notYet = voice('not here yet', 0, 440, 118, '#b7c6ee'), thisOne = heartBold('This one.', 0, 438, 150, C.spark)
    c.show('are spent', spentT)
    c.swap('The ones ahead', spentT, notYet)
    c.hide('You get to steer', notYet, { fade: 0.2 })
    c.showWords(thisOne)
    c.hide(1, thisOne, { fade: 0.25, lead: 0.1 })

    // ── The steps ──
    // The spark climbs. Each thing that it does becomes a step that it stands on.
    const DEEDS = [['Send the message.', T.send], ['Open the blank page.', T.open], ['Write the letter.', T.write]] as const
    const SMALL = [['Make it small.', T.small], ['Make it real.', T.real], ['Do it today.', T.today]] as const
    const at = (k: number): Vec => [-470 + k * 190, 330 - k * 108]
    const times = [...DEEDS, ...SMALL].map(([, q]) => q)
    const where = (t: number): Vec => {
        let p: Vec = [at(0)[0] - 190, at(0)[1] + 60]
        times.forEach((q, k) => { const u = clamp((t - q + 0.02) / 0.42), e = ease(u), n = at(k); if (u > 0) p = [lerp(p[0], n[0], e), lerp(p[1], n[1] - 52, e) - Math.sin(u * Math.PI) * 70] })
        return p
    }
    s.add(dynamic((t) => {
        const a = part(t, T.pick + 0.1, T.pick + 1.1) * (1 - part(t, T.because - 0.2, T.because + 0.8))
        if (a < 0.01) return []
        const day = clamp((t - T.pick) / (T.againEnd - T.pick)), lift = ease((t - T.again + 0.1) / 2.6), [px, py0] = where(t)
        const top = at(5), px1 = lerp(px, 80, lift), py = lerp(py0, -60, lift)
        const out: Node[] = [sky([[0, mix('#0a1233', '#1d4fa8', day)], [0.42, mix('#1a1c4a', '#7d6fc0', day)], [0.72, mix('#3a2350', '#ff9468', day)], [1, mix('#5a2f48', '#ffd88a', day)]], a), ...stars(t, 0.6 * (1 - day) * a, 180, 41)]
        const sunY = lerp(720, 250, ease(day))
        out.push(haze(220, sunY, 1300, '#ff9d45bb', a * day), haze(220, sunY, 340, '#fff0c8', a * day), ...rays(220, sunY, 40, 1800, 64, t * 1.2, 0.5 * a * day, '#ffe2ad', 0.75, -Math.PI, 0))
        // Far hills, so that the light has an edge to come over.
        for (const [k, base, amp, c0] of [[0, 380, 80, '#4a3566'], [1, 450, 60, '#2c2148']] as const) { const ridge = Array.from({ length: 60 }, (_, i) => { const x = -1060 + i * 36; return [x, base - Math.abs(Math.sin(i * 0.21 + k * 2)) * amp - noise(i * 0.4 + k * 30) * 40] as Vec }); out.push(new Node(polyPath([...ridge, [1080, 700], [-1080, 700]], true)).fill(linearGradient([0, base - amp], [0, 620], [[0, mix(c0, '#c9705a', day * 0.45)], [1, '#140f2a']]), a)) }
        // The steps, and after "again" many more of them, up and out of the frame.
        const more = lift * 26, slide: Vec = [lift * -420, lift * 520]
        for (let k = 0; k < 6 + more; k++) {
            const born = k < 6 ? easeOut((t - times[k]! + 0.05) / 0.35, 3) : clamp(6 + more - k)
            if (born <= 0) continue
            const [x, y] = at(k), qx = x + slide[0] * (1 + 0), qy = y + slide[1], w = 92, h = 26
            if (qx > 1150 || qy < -700) continue
            const glow = k < 6 ? blow(t, times[k]!, 0.9) : blow(t, T.again + 0.1 + (k - 6) * 0.1, 0.5)
            out.push(new Node(polyPath([[qx - w, qy - h + (1 - born) * 50], [qx + w, qy - h + (1 - born) * 50], [qx + w, qy + 700], [qx - w, qy + 700]], true)).fill(linearGradient([0, qy - h], [0, qy + 380], [[0, mix('#ffcf86', '#fff6e2', glow)], [0.1, '#e28d45'], [1, '#3b1d3a00']]), born * a), haze(qx, qy - 30, 260, '#ffc25aaa', glow * a))
            if (k < 6) out.push(...ripple(qx, qy - 40, t, times[k]!, 260, 0.8, C.hot, 4, 0.5), ...burst(qx, qy - 30, t, times[k]!, 40, 620, 0.9, C.spark, k * 9, 500, Math.PI, TAU, 3))
        }
        out.push(...rays(px1, py, 10, 520 + 900 * lift, 34, t * 1.3, (0.3 + 0.4 * lift) * a, C.hot, 0.8), ...spark(px1 + lift * 0, py, 15 + 16 * lift, t, a * part(t, T.pick + 0.2, T.pick + 0.9)))
        void top
        out.push(...motes(t, 60, 0.5 * a, '#fff0cf', [10, -26], 44), vignette(0.55))
        return out
    }))
    const pickT = heartBold('Pick the thing.', -880, -396, 124, C.ink, 'left')
    c.show('pick the thing', pickT)
    const knowT = voice('You already know what it is.', -880, -276, 92, '#ffe2a6', 'left')
    c.showWords(knowT)
    c.hide('Send the message', [pickT, knowT], { fade: 0.2, lead: 0.3 })
    DEEDS.forEach(([words], k) => { const n = heart(words, -880, -410 + k * 120, 112, C.ink, 'left'); c.showWords(n); c.hide('Make it small', n, { fade: 0.2, lead: 0.25 }) })
    SMALL.forEach(([words], k) => { const n = heartBold(words, -880, -410 + k * 120, 112, C.ink, 'left'); c.showWords(n); c.hide('Then come back', n, { fade: 0.2, lead: 0.25 }) })
    const again = [heartBold('Then come back tomorrow,', 0, -396, 120, C.ink), heartBold('and do it again.', 0, -266, 120, C.ink)]
    for (const n of again) c.showWords(n)
    c.hide(2, again, { fade: 0.3, lead: 0.2 })

    // ── The call ──
    const SKY = Array.from({ length: 170 }, (_, i) => { const g = hash(i + 1) * TAU, d = 230 + Math.pow(hash(i + 60), 0.8) * 860; return { x: Math.cos(g) * d * 1.2, y: Math.sin(g) * d * 0.64, r: 1.6 + hash(i + 300) * 2.6, at: hash(i + 500) } }).filter((p) => !(Math.abs(p.x) < 860 && p.y > -360 && p.y < -140) && !(Math.abs(p.x) < 780 && p.y > 250 && p.y < 430))
    const rings = [T.call + 0.1, T.call + 1.1]
    s.add(dynamic((t) => {
        const a = part(t, T.because - 0.1, T.because + 0.9)
        if (a < 0.01) return []
        const final = part(t, T.be - 0.1, T.they), out: Node[] = [sky([[0, '#050817'], [0.55, mix('#0b1233', '#2a1a44', final)], [1, mix('#141a3c', '#5a2c3c', final)]], a), ...stars(t, 0.7 * a, 260, 3)]
        const close = ease((t - T.because) / 5), view = lens({ eye: [PHONE[0], PHONE[1] - lerp(7.5, 4.6, close), PHONE[2]], target: PHONE, focal: 1150 })
        const ring = rings.reduce((m, q) => Math.max(m, span(t, q, q + 0.62, 0.04)), 0), gone = part(t, T.be - 0.35, T.be + 0.15), lit = part(t, T.because + 0.8, T.because + 2) * 0.6 + 0.4 * ring
        // Everyone, as lights. After the name is called, they light one after another.
        const cold: [number, number, number][] = [], gold: [number, number, number][] = []
        for (const p of SKY) { const on = t > T.they + 0.15 + p.at * 2.0; (on ? gold : cold).push([p.x, p.y, p.r * (1 + (on ? 0.7 : 0) + 0.25 * Math.sin(t * 2 + p.at * 30))]) }
        out.push(dots(cold, 1, '#c9d6ff', 0.75 * a * lerp(0.5, 1, part(t, T.because, T.call))), dots(gold, 1.2, C.spark, a, 10))
        if (gone < 1) {
            out.push(...phone(view, t, lit, ring).map((n) => n.opacity((n.get('opacity') as number) * a * (1 - gone))))
            const p = view(...PHONE)!
            for (const q of rings) for (const d of [0, 0.16, 0.32, 0.48]) out.push(...ripple(p.x, p.y, t, q + d, 780, 1.1, C.spark, 5))
        }
        // The line from the phone goes to one light, and it is you.
        const hit = blow(t, T.they - 0.1, 1.6)
        out.push(...rays(0, 0, 10, 900 + 700 * hit, 56, t, (0.3 * final + 0.7 * hit), C.hot, 0.8), ...spark(0, 0, 10 + 14 * final + 20 * hit, t, final))
        for (const d of [0, 0.2, 0.45]) out.push(...ripple(0, 0, t, T.they - 0.1 + d, 1500, 1.9, C.spark, 7, 0.6))
        out.push(...burst(0, 0, t, T.they - 0.1, 260, 2200, 1.9, C.spark, 5, 40, 0, TAU, 4))
        out.push(...motes(t, 60, 0.45 * a, '#ffe7bd', [5, -10], 51), vignette(0.7))
        return out
    }))
    const some = voice('somewhere, someday', 0, -404, 104, '#c9d6f7')
    c.showWords(some)
    c.hide(3, some, { fade: 0.25, lead: 0.3 })
    const final = heartBold('Be the one they call.', 0, -256, 196, C.ink).glow(16, C.ember)
    c.showWords(final.zIndex(4))
    const film = c.stage, card = [caps('One small step. Today.', 0, 298, 40, C.spark), plain('After “High Agency in 30 Minutes” by George Mack   ·   highagency.com', 0, 384, 36, C.muted)]
    film.at(T.they + 1.1, () => { for (const n of card) film.play(fadeInSlow(n)) })
    const dark = sheet('#02030a', 1)
    film.at(T.end + 3.5, () => film.play(fadeInSlow(dark.zIndex(9), 1.3)))
}
import { fadeIn } from 'vizmatic/stage'
const fadeInSlow = (n: Node, duration = 0.8) => fadeIn(n, { duration })
