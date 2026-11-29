// The unlocked door. Five bars, five questions, and a door that nobody locked.
import { fadeOut, type SceneFunction } from 'vizmatic/stage'
import { C, TAU, Node, alpha, blow, burst, clamp, dots, dynamic, ease, easeIn, faces, hash, haze, heart, heartBold, lens, lerp, linearGradient, mix, motes, part, polyPath, quad, rays, ripple, sheet, span, spark, strokes, vignette, voice, type Vec, type Vec3 } from '../kit'
import { corridor, crossbar } from './cell'

export const bars: SceneFunction = (s, c) => {
    const T = {
        start: c.beats[0]!.start, five: c.cue('Five bars').start, out: c.cue("Let's take them out").start,
        prisoner: c.cue('You were the prisoner').start, guard: c.cue('You were also the guard').start, door: c.cue('And that door').start, never: c.cue('was never locked').start, end: c.end,
    }
    // The excuse on each bar, the question that takes it out, and the moment of the answer.
    const TRAPS = [
        { name: "It's too vague.", ask: 'Write it down, in one plain sentence.', at: c.cue('Write it down').start, done: c.cue('one plain sentence').end - 0.1, x: 0 },
        { name: "It's too complicated.", ask: 'Ask what would guarantee failure.\nThen do the opposite.', at: c.cue('Ask what would guarantee').start, done: c.cue('do the opposite').end - 0.15, x: 1 },
        { name: "It's always been this way.", ask: 'Ask what you would do\nwith ten times the agency.', at: c.cue('Ask what you would do').start, done: c.cue('times the agency').end - 0.15, x: 2 },
        { name: 'What if it goes wrong?', ask: 'Call it an experiment, and run it.', at: c.cue('Call it an experiment').start, done: c.cue('and run it').end - 0.1, x: 3 },
        { name: "It's too big.", ask: 'Then shrink it.\nWhat is level one?', at: c.cue('Then shrink it').start, done: c.cue('What is level one').end - 0.1, x: 4 },
    ].map((trap, i) => ({ ...trap, i, from: c.beats[i + 1]!.start }))

    // The five bars stand in the middle of the frame, so each one has a place of its own on the screen.
    const PX = (i: number) => -560 + i * 280, WIDE = 34, TOP = -600, LOW = 600
    const color = ['#5fd9ff', '#ff8560', '#b892ff', '#6ee7a8', C.spark]

    s.add(dynamic((t) => {
        // The light has taken the room, and the next scene fades in from it.
        if (t > T.end - 0.2) return []
        const a = 1, free = part(t, T.never - 0.1, T.never + 0.9), gone = TRAPS.filter((trap) => t > trap.done).length
        const light = TRAPS.reduce((sum, trap) => sum + part(t, trap.done, trap.done + 0.8) / 5, 0)
        const view = lens({ eye: [0.4, lerp(-5.4, -3.6, part(t, T.start, T.end)), 1.7], target: [0.5, 6, 1.75], focal: 1400 })
        const out: Node[] = [sheet(C.bg, a), ...corridor(view, t, 0.55 * (1 - free), -2.4, light), sheet(C.bg, 0.3 * (1 - light))]
        // The dawn behind the door grows with each bar.
        const door = view(0.5, 9, 1.7)!
        out.push(haze(door.x, door.y, 500 + 900 * light, '#ffb04d99', light), ...rays(door.x, door.y, 20, 600 + 1100 * light, 44, t, 0.5 * light, '#ffd79a', 0.75))
        // The door in the far wall. It opens at the end.
        const swing = ease((t - T.door - 0.1) / 1.4), hinge: Vec3 = [-0.55, 9.05, 0], wide = 2.1, tall = 3.0
        const frame = quad(view, [[hinge[0], 9.06, 0.02], [hinge[0] + wide, 9.06, 0.02], [hinge[0] + wide, 9.06, tall], [hinge[0], 9.06, tall]])
        const shown = part(t, T.prisoner - 0.3, T.prisoner + 0.5)
        if (frame && shown > 0.01) {
            out.push(new Node(polyPath(frame, true)).fill(linearGradient([0, frame[2]![1]], [0, frame[0]![1]], [[0, '#fff6df'], [0.6, '#ffd27a'], [1, '#ff9a3d']]), shown).glow(60 * part(t, T.never - 0.5, T.never + 0.4), C.spark))
            // The door: a steel frame, two panels that are pressed into it, a handle, and a lock that nobody turned.
            const open = swing * 1.75, D = (u: number, z: number): Vec3 => [hinge[0] + Math.cos(open) * wide * u, 9.0 - Math.sin(open) * wide * u, 0.02 + z * tall]
            const leaf = quad(view, [D(0, 0), D(1, 0), D(1, 1), D(0, 1)])
            if (leaf) {
                const L = (c0: string, c1: string) => linearGradient([leaf[0]![0], 0], [leaf[1]![0], 0], [[0, c0], [1, c1]])
                out.push(strokes([[frame[0]!, frame[3]!, frame[2]!, frame[1]!]], '#0a0d17', 16, shown), strokes([[frame[0]!, frame[3]!, frame[2]!, frame[1]!]], '#59668a', 7, shown))
                out.push(new Node(polyPath(leaf, true)).fill(L('#1c2439', '#46527a'), shown), strokes([[...leaf, leaf[0]!]], '#93a7d6', 2, 0.6 * shown))
                for (const [z0, z1] of [[0.07, 0.44], [0.52, 0.93]] as const) {
                    const panel = quad(view, [D(0.14, z0), D(0.86, z0), D(0.86, z1), D(0.14, z1)])
                    if (panel) out.push(new Node(polyPath(panel, true)).fill(L('#131a2c', '#323d60'), shown), strokes([[panel[0]!, panel[3]!, panel[2]!]], '#05070d', 3, 0.8 * shown), strokes([[panel[0]!, panel[1]!, panel[2]!]], '#7f93c4', 2, 0.5 * shown))
                }
                for (const z of [0.15, 0.85]) { const h = quad(view, [D(0, z - 0.03), D(0.035, z - 0.03), D(0.035, z + 0.03), D(0, z + 0.03)]); if (h) out.push(new Node(polyPath(h, true)).fill('#8d9bc4', shown)) }
                const plate = quad(view, [D(0.885, 0.4), D(0.955, 0.4), D(0.955, 0.54), D(0.885, 0.54)]), knob = view(...D(0.92, 0.49)), hole = view(...D(0.92, 0.428))
                if (plate) out.push(new Node(polyPath(plate, true)).fill('#c9a24f', shown))
                if (knob) out.push(dots([[knob.x, knob.y]], Math.max(3, knob.scale * 0.05), '#fff0c4', shown, 10))
                if (hole) out.push(dots([[hole.x, hole.y]], Math.max(1.4, hole.scale * 0.018), '#1a1206', shown), strokes([[[hole.x, hole.y], [hole.x, hole.y + hole.scale * 0.04]]], '#1a1206', Math.max(1, hole.scale * 0.016), shown))
            }
        }
        out.push(...crossbar(view, 3.5).map((n) => n.opacity(1 - part(t, TRAPS[4]!.done, TRAPS[4]!.done + 0.5))), ...crossbar(view, 0.22).map((n) => n.opacity(1 - part(t, TRAPS[4]!.done, TRAPS[4]!.done + 0.5))))
        void gone
        return out
    }))

    // The bars. Each one has the shape of its own trap, and ends in its own way.
    const steel = (x: number, w: number, hot: number): Parameters<Node['fill']>[0] => linearGradient([x - w, 0], [x + w, 0], [[0, mix('#46608f', '#ffe2ad', hot)], [0.16, mix('#1a2238', '#c97f2e', hot)], [0.5, mix('#090c16', '#7a3f10', hot)], [0.86, mix('#33261c', '#ffb84d', hot)], [1, mix('#8a6538', '#fff0cc', hot)]])
    const column = (pts: readonly Vec[], w: (k: number) => number): Vec[] => [...pts.map(([x, y], k) => [x - w(k), y] as Vec), ...pts.slice().reverse().map(([x, y], k) => [x + w(pts.length - 1 - k), y] as Vec)]
    const line = (x: number, n = 40): Vec[] => Array.from({ length: n + 1 }, (_, k) => [x, TOP + (LOW - TOP) * k / n] as Vec)
    s.add(dynamic((t) => {
        const out: Node[] = []
        for (const trap of TRAPS) {
            const i = trap.i, x = PX(i), u = t - trap.done, on = part(t, trap.from - 0.25, trap.from + 0.2), work = clamp((t - trap.at) / (trap.done - trap.at)), hot = on * (0.35 + 0.65 * work)
            if (u > 1.6) continue
            const others = TRAPS.some((o) => o !== trap && t > o.from - 0.2 && t < o.done + 0.2) ? 0.45 : 1
            const a = on > 0.5 ? 1 : lerp(1, others, part(t, TRAPS[0]!.from - 0.3, TRAPS[0]!.from))
            let shape = line(x), w = (_k: number) => WIDE
            if (i === 0) {
                // Vague: a bar that has no sharp edge, until the sentence is written.
                const blur = on * (1 - ease(work))
                for (let g = 0; g < 5; g++) { const d = (g - 2) * 16 * blur + Math.sin(t * 2 + g) * 10 * blur; out.push(new Node(polyPath(column(line(x + d, 2), () => WIDE), true)).fill(steel(x + d, WIDE, hot), a * (u > 0 ? 0 : blur > 0.02 ? 0.36 : g === 2 ? 1 : 0))) }
                shape = []
                if (u > 0) { const cut = easeIn(u / 0.5, 2) * 1300; out.push(new Node(polyPath(column([[x, TOP - cut], [x, LOW - cut]], () => WIDE), true)).fill(steel(x, WIDE, 1), a)) }
            } else if (i === 1) {
                // Complicated: a knot that comes undone.
                const knot = on * (1 - ease(work * 1.05))
                shape = Array.from({ length: 121 }, (_, k) => { const v = k / 120, y = TOP + (LOW - TOP) * v, e = Math.exp(-Math.pow((v - 0.47) / 0.17, 2)) * knot, q = v * 46; return [x + Math.sin(q) * 120 * e, y + Math.cos(q * 1.0) * 120 * e] as Vec })
                w = () => WIDE
                if (u > 0) { out.push(...split(x, u, hot, a)); shape = [] }
                else { out.push(strokes([shape], mix('#3d5583', '#ffd08a', hot), WIDE * 2, a), strokes([shape], mix('#0c1120', '#a85f1c', hot), WIDE * 1.5, a), strokes([shape.map(([px, py]) => [px + 14, py] as Vec)], mix('#8a6538', '#ffe9c0', hot), 7, 0.8 * a)); shape = [] }
            } else if (i === 2) {
                // This is how it has always been: the bar is rusted, and the rust falls off.
                const rust = on
                if (u <= 0) {
                    out.push(new Node(polyPath(column(shape, w), true)).fill(steel(x, WIDE, hot * 0.6), a))
                    // Rust lies on the steel in scales. They let go one after another, and turn as they fall.
                    const scale: Vec[][][] = [[], [], []]
                    for (let k = 0; k < 190; k++) {
                        const y0 = TOP + hash(k + 5) * 1200, x0 = (hash(k + 2) * 2 - 1) * (WIDE - 3), gone = Math.max(0, work * 1.15 - hash(k + 9)), fall = gone > 0 ? Math.pow(gone * 2.4, 2) * 620 : 0
                        const r = 5 + Math.pow(hash(k + 7), 2) * 17, g = hash(k + 3) * 6 + gone * 7, flat = 0.55 + 0.45 * Math.cos(gone * 11), cx = x + x0 + gone * 150 * (hash(k) - 0.5), cy = y0 + fall
                        if (cy > 640) continue
                        scale[k % 3]!.push(Array.from({ length: 7 }, (_, q) => { const an = g + q / 7 * TAU, rr = r * (0.55 + 0.6 * hash(k * 9 + q)); return [Math.max(x - WIDE - (gone > 0 ? 300 : 0), Math.min(x + WIDE + (gone > 0 ? 300 : 0), cx + Math.cos(an) * rr)), cy + Math.sin(an) * rr * flat * 1.2] as Vec }))
                    }
                    out.push(faces(scale[0]!, '#5f2a16', 0.92 * rust * a), faces(scale[1]!, '#8c431f', 0.85 * rust * a), faces(scale[2]!, '#b9662f', 0.7 * rust * a), strokes(scale[2]!.map((l) => l.slice(0, 4)), '#ffb374', 1.2, 0.4 * rust * a))
                } else out.push(...split(x, u, hot, a))
                shape = []
            } else if (i === 3) {
                // What if, what if: rings of light that run around the bar and go behind it, until they are cut.
                const coil = on * (1 - easeIn(clamp((work - 0.62) * 2.7), 2)), open = easeIn(clamp((work - 0.5) * 2.2), 2)
                const RINGS = Array.from({ length: 5 }, (_, k) => ({ y: -290 + k * 148, r: (128 + 10 * Math.sin(t * 1.3 + k * 2)) * (0.35 + 0.65 * on) * (1 + open * 1.6), tilt: 0.3 + 0.07 * Math.sin(t * 0.9 + k * 1.7), roll: 0.16 * Math.sin(t * 0.7 + k * 2.1), run: t * (3.1 + 0.25 * k) + k * 1.4 }))
                // A ring is a circle in space, seen from a little above. Where its sine is positive, it is in front of the bar.
                const halves = (front: boolean): Node[] => {
                    if (coil < 0.01) return []
                    const nodes: Node[] = []
                    for (const ring of RINGS) {
                        const n = 56, cs = Math.cos(ring.roll), sn = Math.sin(ring.roll)
                        const place = (g: number): Vec => { const px = Math.cos(g) * ring.r, py = Math.sin(g) * ring.r * ring.tilt; return [x + px * cs - py * sn, ring.y + px * sn + py * cs] }
                        for (let q = 0; q < n; q++) {
                            const g0 = (front ? 0 : Math.PI) + q / n * Math.PI, g1 = g0 + Math.PI / n * 1.03, mid = (g0 + g1) / 2
                            // The part that is nearer is thicker and brighter. A comet of light runs around it.
                            const near = 0.5 + 0.5 * Math.sin(mid), lag = (((ring.run - mid) % TAU) + TAU) % TAU, comet = Math.exp(-lag * 1.15)
                            const width = (4 + 9 * near) * (0.65 + 0.8 * comet), glow = 0.2 + 0.34 * near + 0.75 * comet
                            nodes.push(strokes([[place(g0), place(g1)]], mix(mix('#3f64b4', '#a9c6ff', near), '#fff3d6', comet), width, clamp(glow) * coil * a).set('cap', 'butt'))
                        }
                        // A soft light around the half, and the head of the comet when it is on this side.
                        const arc = Array.from({ length: 25 }, (_, q) => place((front ? 0 : Math.PI) + q / 24 * Math.PI))
                        nodes.push(strokes([arc], '#7fa8ff', front ? 30 : 18, (front ? 0.1 : 0.06) * coil * a).set('blend', 'screen'))
                        const head = ((ring.run % TAU) + TAU) % TAU, isFront = head < Math.PI
                        if (isFront === front) { const h = place(head), near = 0.5 + 0.5 * Math.sin(head); nodes.push(haze(h[0], h[1], 40 + 70 * near, '#ffe9bdcc', coil * a), dots([h], 4 + 6 * near, '#ffffff', coil * a)) }
                    }
                    return nodes
                }
                if (u <= 0) {
                    out.push(...halves(false))
                    out.push(new Node(polyPath(column(line(x, 2), () => WIDE), true)).fill(steel(x, WIDE, hot), a))
                    for (const ring of RINGS) {
                        if (coil < 0.01) break
                        // Each ring puts its shadow and its light on the steel, where it passes in front.
                        const yy = ring.y + ring.r * ring.tilt, head = ((ring.run % TAU) + TAU) % TAU, pass = Math.exp(-Math.pow((head - Math.PI / 2) / 0.55, 2))
                        out.push(new Node(polyPath([[x - WIDE, yy + 8], [x + WIDE, yy + 8], [x + WIDE, yy + 34], [x - WIDE, yy + 34]], true)).fill(linearGradient([0, yy + 8], [0, yy + 34], [[0, '#000000aa'], [1, '#00000000']]), coil * a))
                        out.push(new Node(polyPath([[x - WIDE, yy - 70], [x + WIDE, yy - 70], [x + WIDE, yy + 50], [x - WIDE, yy + 50]], true)).fill(linearGradient([0, yy - 70], [0, yy + 50], [[0, '#ffdf9f00'], [0.6, '#ffdf9faa'], [1, '#ffdf9f00']]), (0.12 + 0.75 * pass) * coil * a).set('blend', 'screen'))
                    }
                    out.push(...halves(true))
                } else out.push(...split(x, u, hot, a))
                shape = []
            } else {
                // Too big: the bar comes apart into steps, and the first one is small.
                const parts = 8, shrink = ease((t - trap.at) / (trap.done - trap.at))
                for (let k = 0; k < parts; k++) {
                    const h = 1200 / parts, y0 = LOW - (k + 1) * h, grown = 1 + 0.55 * on * (1 - shrink)
                    const sx = x, tx = -525 + k * 150, ty = 236 - k * 80, v = ease((shrink * 1.6 - k * 0.07))
                    const bw = lerp(WIDE * grown, 62, v), bh = lerp(h / 2 - 2, 34, v), cx = lerp(sx, tx, v), cy = lerp(y0 + h / 2, ty, v), first = k === 0 ? 1 : 0
                    const drop = u > 0 ? easeIn(Math.max(0, u - 0.35 - k * 0.03) / 0.6, 2) : 0
                    const box: Vec[] = [[cx - bw, cy - bh], [cx + bw, cy - bh], [cx + bw, cy + bh], [cx - bw, cy + bh]]
                    out.push(new Node(polyPath(box, true)).fill(v > 0.4 ? linearGradient([0, cy - bh], [0, cy + bh], [[0, first ? '#fff3d0' : '#ffcf86'], [1, first ? C.spark : '#a35c1c']]) : steel(cx, bw, hot), a * (1 - drop)).glow(first * v * 22, C.spark))
                }
                shape = []
            }
            // Sparks on the moment that it goes.
            out.push(...burst(x, 0, t, trap.done, 120, 1500, 1.1, mix(color[i]!, C.spark, 0.4), i * 40, 500, 0, TAU, 4), ...ripple(x, 40, t, trap.done, 620, 0.8, C.hot, 5), haze(x, 0, 600, alpha(C.spark, 0.7), blow(t, trap.done, 0.7)))
            if (shape.length) out.push(new Node(polyPath(column(shape, w), true)).fill(steel(x, WIDE, hot), a))
        }
        return out
    }))
    function split(x: number, u: number, hot: number, a: number): Node[] {
        // A bar that is cut at its middle: the upper part goes up, the lower part goes down.
        const d = easeIn(u / 0.55, 2) * 900
        return [[TOP - d, -8 - d], [8 + d, LOW + d]].map(([y0, y1]) => new Node(polyPath(column([[x, y0!], [x, y1!]], () => WIDE), true)).fill(steel(x, WIDE, Math.max(hot, 1 - u)), a))
    }
    s.add(dynamic((t) => [...motes(t, 60, 0.5, '#ffe0b0', [6, -10], 18), vignette(0.75 * (1 - part(t, T.never, T.never + 1)))]))

    // The words, over the bars.
    const back = dynamic((t) => {
        const on = span(t, TRAPS[0]!.from - 0.2, c.beats[6]!.start - 0.15, 0.25)
        return on < 0.01 ? [] : [new Node(polyPath([[-1060, 120], [1060, 120], [1060, 560], [-1060, 560]], true)).fill(linearGradient([0, 120], [0, 420], [[0, '#04060d00'], [0.75, '#04060de6'], [1, '#04060dfa']]), on), new Node(polyPath([[-1060, -560], [1060, -560], [1060, -230], [-1060, -230]], true)).fill(linearGradient([0, -540], [0, -250], [[0, '#04060dfa'], [0.4, '#04060dee'], [1, '#04060d00']]), on)]
    })
    s.add(back.zIndex(2))
    s.add(dynamic((t) => {
        const on = Math.max(span(t, T.start - 0.2, T.five - 0.1, 0.3), span(t, T.five - 0.3, c.beats[1]!.start - 0.1, 0.3))
        return on < 0.01 ? [] : [new Node(polyPath([[-1060, -260], [1060, -260], [1060, 280], [-1060, 280]], true)).fill(linearGradient([0, -260], [0, 280], [[0, '#04060d00'], [0.3, '#04060de0'], [0.7, '#04060de0'], [1, '#04060d00']]), on)]
    }).zIndex(2))
    const open1 = heartBold("So what's holding you?", 0, -10, 156, C.ink)
    c.showWords(open1.zIndex(3))
    c.hide('Usually', open1, { fade: 0.25, lead: 0.2 })
    const built = voice('a cell you built yourself', 0, -10, 132, '#dbe3f5')
    c.showWords(built.zIndex(3))
    c.hide('Five bars', built, { fade: 0.2, lead: 0.3 })
    const open2 = heartBold("Five bars.", 0, -50, 150, C.ink), open3 = heartBold("Let's take them out.", 0, 108, 124, C.spark)
    c.showWords(open2.zIndex(3))
    c.showWords(open3.zIndex(3))
    c.hide(1, [open2, open3], { fade: 0.2, lead: 0.3 })
    for (const trap of TRAPS) {
        const excuse = voice(trap.name, 0, -424, 108, '#dbe3f5'), ask = heartBold(trap.ask, 0, trap.ask.includes('\n') ? 346 : 404, 104, C.spark)
        const k = trap.i + 1
        c.showWords(excuse.zIndex(3), { beat: k })
        c.showWords(ask.zIndex(3), { beat: k })
        if (k < 5) c.hide(k + 1, [excuse, ask], { fade: 0.2, lead: 0.28 })
        else c.hide(6, [excuse, ask], { fade: 0.25, lead: 0.3 })
    }
    const pr = heart('You were the prisoner.', 0, -452, 104, '#dbe3f5'), gu = heart('You were also the guard.', 0, -340, 104, '#dbe3f5'), ne = heartBold('And that door was never locked.', 0, 420, 118, C.ink)
    c.showWords(pr.zIndex(3)); c.showWords(gu.zIndex(3)); c.showWords(ne.zIndex(6).glow(14, '#3a1d08'))
    c.at(T.end - 0.75 - c.start, () => s.play(fadeOutFast(ne), fadeOutFast(pr), fadeOutFast(gu)))

    // The light takes the room, and you go through.
    s.add(dynamic((t) => {
        const u = part(t, T.never + 0.2, T.end - 0.22)
        if (u <= 0) return []
        if (u >= 1) return [sheet('#fff0d2', 1)]
        return [haze(20, 0, lerp(200, 1700, easeIn(u, 1.5)), '#fff0cfff', clamp(u * 1.4)), ...rays(20, 0, 10, 1700, 50, t * 2, 0.6 * u, '#fff3d4', 0.7), sheet('#fff0d2', easeIn(u, 5)), ...spark(20, lerp(240, 0, ease(u)), lerp(16, 34, u), t, part(t, T.prisoner, T.prisoner + 0.5) * (1 - part(u, 0.55, 0.85)))]
    }).zIndex(4))
}
const fadeOutFast = (n: Node) => fadeOut(n, { duration: 0.22 })
