// Level one was a letter. A pond, a window, a shop, a letter, a beach, a fall, and a wind tunnel.
import { dipPen, handwriting, type SceneFunction } from 'vizmatic/stage'
import { FONT, C, Node, caps, clamp, dynamic, ease, easeIn, haze, heartBold, lens, lerp, linearGradient, motes, part, plain, polyPath, sheet, sky, span, strokes, text, transformPath, vignette, type Path, type TextNode, type Vec } from '../kit'
import { beach, tunnel } from './beach'
import { craft } from './flyer'
import { home } from './home'
import { bicycleShop } from './shop'
import { winter } from './winter'
import { inkOf, sheetOfPaper } from './paper'

export const letter: SceneFunction = (s, c) => {
    const T = { start: c.beats[3]!.start, letter: c.cue('He starts with a letter').start, crank: c.cue('I am an enthusiast').start, kite: c.beats[4]!.start }

    winter(s, c)
    home(s, c)
    bicycleShop(s, c)

    // ── The letter ──
    // The words are from the letter of May 30, 1899. The pen writes them as a hand does, and the voice says them.
    const sheetDraw = sheetOfPaper(1180, 930)
    const hand = handwriting('I wish to obtain such papers as the\nSmithsonian Institution has published on\nthis subject, and if possible a list of other\nworks in print in the English language.\nI am an enthusiast, but not a crank in the\nsense that I have some pet theories as to the\nproper construction of a flying machine.', { font: FONT.script, size: 41, anchor: 'left', leading: 2.05 })
    const dated = new Array<Path>(handwriting('May 30, 1899', { font: FONT.script, size: 40, anchor: 'right' }).ink(1))[0]!
    const printed = [[text('WRIGHT CYCLE COMPANY', { font: FONT.press, weight: 700, size: 46, tracking: 0.06 }).at(0, -392), '#22160a'], [text('1127 WEST THIRD STREET', { font: FONT.press, size: 23, tracking: 0.16 }).at(0, -342), '#3a2a16'], [text('DAYTON, OHIO', { font: FONT.press, size: 23, tracking: 0.16 }).at(0, -308), '#3a2a16']].map(([node, color]) => [inkOf(node as TextNode), color as string] as const)
    const pen = dipPen({ length: 560, angle: -0.86 })
    const BASE: Vec = [-520, 96]
    const enth = hand.range('I am an enthusiast,'), crank = hand.range('but not a crank'), begun = hand.range('possible a list').from
    const T2 = { enthEnd: c.cue('enthusiast').end, but: c.cue('but not a crank').start, crankEnd: c.cue('but not a crank').end }
    const written = (t: number): number => {
        const steps = [[T.letter + 0.75, begun], [T.crank - 0.1, enth.from], [T2.enthEnd + 0.15, enth.to], [T2.but - 0.1, crank.from], [T2.crankEnd + 0.15, crank.to], [T.kite + 0.6, crank.to + (1 - crank.to) * 0.5]] as const
        if (t <= steps[0]![0]) return begun
        for (let i = 1; i < steps.length; i++) if (t < steps[i]![0]) return lerp(steps[i - 1]![1], steps[i]![1], (t - steps[i - 1]![0]) / (steps[i]![0] - steps[i - 1]![0]))
        return steps[steps.length - 1]![1]
    }
    s.add(dynamic((t) => {
        const a = part(t, T.start - 0.2, T.start + 0.4) * (1 - part(t, T.kite - 0.35, T.kite + 0.1))
        if (a < 0.01) return []
        const came = ease((t - T.letter + 0.6) / 1.0), away = easeIn((t - T.kite + 0.7) / 0.7, 2.4), closer = ease((t - T.crank + 0.9) / 1.6)
        const out: Node[] = [sky([[0, '#0b0808'], [0.6, '#24150c'], [1, '#0d0806']], a), haze(140, -120, 1150, '#ff9d4566', a)]
        // A desk: boards of dark wood under a lamp.
        for (let k = 0; k < 7; k++) { const y = -540 + k * 168; out.push(new Node(polyPath([[-1000, y], [1000, y - 14], [1000, y + 150], [-1000, y + 164]], true)).fill(linearGradient([0, y], [0, y + 160], [[0, '#3d2413'], [0.5, '#2c190d'], [1, '#1b0f08']]), 0.55 * a), strokes(Array.from({ length: 7 }, (_, j) => Array.from({ length: 14 }, (_, i) => [-1000 + i * 154, y + 20 + j * 20 + Math.sin(i * 0.8 + j * 2 + k) * 5] as Vec)), '#0c0604', 2, 0.22 * a)) }
        out.push(haze(260, -200, 900, '#ffcf8a55', a))
        const ghost = span(t, T.start + 0.3, T.letter - 0.1, 0.5, 0.6)
        if (ghost > 0.01) {
            const view = lens({ eye: [0, -17, 1.6], target: [0, 0, 0], focal: 1300 }), drift = (t - T.start) * 0.5
            out.push(sheet('#120a06', 0.5 * ghost), ...craft(view, t, { at: [-0.2, drift, 0.2], yaw: -0.75 + drift * 0.1, pitch: 0.12, spin: 9, a: ghost, warm: 0.6 }))
            const no = part(t, T.start + 1.2, T.start + 1.55)
            if (no > 0.01) out.push(strokes([[[-640, 250], [lerp(-640, 640, no), lerp(250, -270, no)]]], C.rose, 14, ghost, 16))
        }
        const k = lerp(0.9, 1.28, closer) * lerp(1, 0.5, away), turn = lerp(0.2, -0.03, came) - away * 0.7
        const ox = lerp(lerp(1500, 330, came), 180, closer) + away * 900, oy = lerp(14, -140, closer) - away * 800 + Math.sin(t * 0.7) * 3
        const cs = Math.cos(turn) * k, sn = Math.sin(turn) * k
        const P = ([x, y]: Vec): Vec => [ox + x * cs - y * sn, oy + x * sn + y * cs]
        const M = (dx = 0, dy = 0): [number, number, number, number, number, number] => { const q = P([dx, dy]); return [cs, sn, -sn, cs, q[0], q[1]] }
        out.push(...sheetDraw(P, k, a))
        for (const [ink, color] of printed) out.push(new Node(transformPath(ink, M())).fill(color, 0.92 * a))
        out.push(strokes([[P([-230, -274]), P([230, -274])]], '#4a3820', 1.6 * k, 0.7 * a))
        out.push(new Node(transformPath(dated, M(505, -214))).fill('#1d1309', 0.94 * a))
        const p = written(t)
        out.push(new Node(transformPath(hand.ink(p), M(...BASE))).fill('#170f07', 0.96 * a))
        // Ink is wet for a moment: a light follows the pen.
        const tip = hand.tip(p), at = P([BASE[0] + tip.x, BASE[1] + tip.y]), resting = t < T.letter + 0.75
        const air = resting ? lerp(260, 0, ease((t - T.letter) / 0.75)) : tip.down ? 0 : 7
        out.push(haze(at[0], at[1], 90 * k, '#ffd27a55', a * (1 - clamp(air / 60))))
        const nib: Vec = [at[0] + air * 0.6, at[1] - air]
        // A node turns and grows around its middle. A pen turns around the point of its nib.
        if (came > 0.5) out.push(pen.clone().at(...nib).scale(k * 0.92, nib).rotate(Math.sin(t * 9) * 0.012, nib).opacity(a))
        out.push(...motes(t, 44, 0.5 * a, '#ffdca8', [6, -9], 9), new Node(polyPath([[-1060, -640], [-100, -640], [-100, 640], [-1060, 640]], true)).fill(linearGradient([-960, 0], [-120, 0], [[0, '#0a0504f2'], [0.5, '#0a0504b0'], [0.8, '#0a050440'], [1, '#0a050400']]), a * came * (1 - closer)), vignette(0.8 * a))
        return out
    }))
    const level = caps('Level 1', -886, -352, 34, C.spark, 'left'), one = heartBold('one letter', -892, -252, 136, C.ink, 'left'), by = plain('Wilbur Wright writes\nto the Smithsonian', -886, -118, 42, C.muted, 'left')
    c.show('He starts with a letter', [level, one])
    c.show('asking the Smithsonian', by)
    c.hide('I am an enthusiast', [level, one, by], { fade: 0.35, lead: 0.95 })

    beach(s, c)
    tunnel(s, c)
}
