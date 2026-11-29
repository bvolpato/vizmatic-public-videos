// Paper: a newspaper page of 1903 that is set as it was set then, and a sheet for a letter. Both have age and fiber.
import { textWidth } from 'vizmatic/stage'
import { FONT, C, Node, TAU, alpha, clamp, hash, haze, lerp, linearGradient, mix, noise, part, polyPath, strokes, text, transformPath, type FontFamily, type Path, type TextNode, type Vec } from '../kit'
import { EDITORIAL } from '../data/editorial'

/** All letters of a text as one path, around the point that the text is placed by. */
export function inkOf(node: TextNode): Path {
    const x = node.base.x, y = node.base.y, px = node.base.px, py = node.base.py
    return node.chars.flatMap((leaf) => { const m = leaf.localMatrix(); return [...transformPath(leaf.base.path!, [m[0], m[1], m[2], m[3], m[4] - px + x, m[5] - py + y])] }) as unknown as Path
}
export interface Spot { x: number; y: number; w: number; word: string }
/** Set paragraphs in columns, flush on both sides, as a compositor does. Returns the ink and where each word is. */
export function setColumns(paragraphs: readonly string[], options: { x: number; y: number; width: number; gutter: number; size: number; leading: number; lines: readonly number[]; font: FontFamily }): { ink: Path; spots: Spot[]; used: number } {
    const { width, gutter, size, leading, font } = options, rings: Path[] = [], spots: Spot[] = []
    const wide = new Map<string, number>(), measure = (w: string) => { let v = wide.get(w); if (v === undefined) wide.set(w, v = textWidth(w, size, { font })); return v }
    let column = 0, row = 0
    const least = size * 0.2
    for (const paragraph of paragraphs) {
        const words = paragraph.split(/\s+/)
        let at = 0, first = true
        while (at < words.length) {
            if (row >= options.lines[column]!) { column++; row = 0 }
            if (column >= options.lines.length) return { ink: rings.flat() as unknown as Path, spots, used: column }
            const indent = first ? size * 1.1 : 0, room = width - indent
            let n = 0, sum = 0
            while (at + n < words.length && sum + measure(words[at + n]!) + n * least <= room) { sum += measure(words[at + n]!); n++ }
            if (n === 0) { n = 1; sum = measure(words[at]!) }
            const last = at + n >= words.length, gap = last ? size * 0.28 : n > 1 ? (room - sum) / (n - 1) : 0
            let x = options.x + column * (width + gutter) + indent
            const y = options.y + row * leading
            for (let k = 0; k < n; k++) {
                const w = words[at + k]!
                rings.push(inkOf(text(w, { size, font, anchor: 'left' }).at(x, y)))
                spots.push({ x, y, w: measure(w), word: w })
                x += measure(w) + gap
            }
            at += n; row++; first = false
        }
        // A blank line before the last paragraphs would lose room, so there is none, as in the paper.
    }
    return { ink: rings.flat() as unknown as Path, spots, used: column }
}
/** Where some words are, as boxes: one for each line. */
export function boxesOf(spots: readonly Spot[], words: string, size: number): { x: number; y: number; w: number; h: number }[] {
    const want = words.split(' '), plain = (w: string) => w.toLowerCase().replace(/[^a-z]/g, '')
    for (let i = 0; i + want.length <= spots.length; i++) {
        if (!want.every((w, k) => plain(spots[i + k]!.word.split('—')[0]!) === plain(w))) continue
        const lines = new Map<number, Spot[]>()
        for (let k = 0; k < want.length; k++) { const s = spots[i + k]!; lines.set(s.y, [...(lines.get(s.y) ?? []), s]) }
        return [...lines.values()].map((l) => { const a = l[0]!, b = l[l.length - 1]!, end = b === spots[i + want.length - 1]! && b.word.includes('—') ? b.x + b.w * (b.word.split('—')[0]!.length / b.word.length) : b.x + b.w; return { x: a.x - size * 0.14, y: a.y - size * 0.62, w: end - a.x + size * 0.28, h: size * 1.24 } })
    }
    throw new Error(`the page does not have the words ${words}`)
}

// ── The page of October 9, 1903 ─────────────────────────────────────────────

export const PAGE = { w: 1560, h: 1420 }
export const DATE_LINE = 'NEW YORK, FRIDAY, OCTOBER 9, 1903.'
export interface Page { draw: (place: { x: number; y: number; k: number; turn: number }, look: { a: number; light: number; mark: number; date: number }) => Node[]; phrase: Vec; date: Vec }
export function newspaper(): Page {
    const size = 22.4, leading = 26.4, x0 = -730, width = 470, gutter = 25, y0 = -276
    const body = setColumns(EDITORIAL, { x: x0, y: y0, width, gutter, size, leading, lines: [36, 36, 36], font: FONT.press })
    const marks = boxesOf(body.spots, 'from one million to ten million years', size)
    const mast = inkOf(text('The New York Times', { font: FONT.masthead, size: 132 }).at(40, -596))
    const motto = inkOf(text('“All the News That’s\nFit to Print.”', { font: FONT.press, weight: 700, size: 21, align: 'center', leading: 1.15 }).at(-662, -606))
    const head = inkOf(text('FLYING MACHINES WHICH DO NOT FLY.', { font: FONT.press, weight: 700, size: 74 }).at(0, -376))
    const vol = inkOf(text('VOL. LIII....NO. 16,774.', { font: FONT.press, size: 27, anchor: 'left' }).at(-735, -478))
    const date = inkOf(text(DATE_LINE, { font: FONT.press, weight: 700, size: 31 }).at(110, -478))
    const edge: Vec[] = []
    const w2 = PAGE.w / 2, h2 = PAGE.h / 2
    for (let i = 0; i <= 60; i++) edge.push([lerp(-w2, w2, i / 60), -h2 + (hash(i) - 0.5) * 3])
    for (let i = 0; i <= 60; i++) edge.push([w2 + (hash(i + 70) - 0.5) * 4 + Math.sin(i * 0.4) * 1.5, lerp(-h2, h2, i / 60)])
    for (let i = 0; i <= 120; i++) edge.push([lerp(w2, -w2, i / 120), h2 + (hash(i + 140) - 0.5) * 11 + Math.sin(i * 0.31) * 5 - (hash(i + 900) > 0.95 ? 16 : 0)])
    for (let i = 0; i <= 60; i++) edge.push([-w2 + (hash(i + 280) - 0.5) * 4, lerp(h2, -h2, i / 60)])
    const fibers: Vec[][] = Array.from({ length: 520 }, (_, i) => { const x = (hash(i + 400) - 0.5) * PAGE.w, y = (hash(i + 500) - 0.5) * PAGE.h, g = hash(i + 600) * TAU, l = 3 + hash(i + 700) * 11; return [[x, y], [x + Math.cos(g) * l, y + Math.sin(g) * l]] })
    const rules: Vec[][] = [[[-735, -508], [735, -508]], [[-735, -502], [735, -502]], [[-735, -452], [735, -452]], [[-735, -446], [735, -446]], [[-150, -318], [150, -318]]]
    const gutters: Vec[][] = [1, 2].map((k) => { const x = x0 + k * (width + gutter) - gutter / 2; return [[x, y0 - 20], [x, 670]] })
    const draw: Page['draw'] = ({ x, y, k, turn }, { a, light, mark, date: lit }) => {
        if (a < 0.01) return []
        const c = Math.cos(turn) * k, s = Math.sin(turn) * k
        const P = ([u, v]: Vec): Vec => [x + u * c - v * s, y + u * s + v * c]
        const place = (path: Path, color: string, o = 1) => new Node(transformPath(path, [c, s, -s, c, x, y])).fill(color, o * a)
        const tone = (hex: string) => mix('#06060a', hex, light)
        const out: Node[] = []
        for (let i = 4; i >= 1; i--) out.push(new Node(polyPath(edge.map(([u, v]) => P([u + 5 * i, v + 8 * i])), true)).fill('#000000', 0.13 * a))
        out.push(new Node(polyPath(edge.map(P), true)).fill(linearGradient(P([-w2, -h2]), P([w2, h2]), [[0, tone('#efe4c9')], [0.45, tone('#e6d7b4')], [1, tone('#c9b184')]]), a))
        // Age: brown at the edges, some stains, fibers, and two folds.
        for (const [u, v, r, o] of [[-w2 + 60, h2 - 80, 420, 0.16], [w2 - 40, -h2 + 260, 340, 0.12], [240, 320, 190, 0.07], [-420, -80, 150, 0.06]] as const) { const q = P([u, v]); out.push(new Node(polyPath(Array.from({ length: 40 }, (_, i) => [q[0] + Math.cos(i / 40 * TAU) * r * k, q[1] + Math.sin(i / 40 * TAU) * r * k * 0.8] as Vec), true)).fill({ type: 'radial', center: q, radius: r * k, stops: [[0, [120, 76, 24, o]], [0.6, [120, 76, 24, o * 0.5]], [1, [120, 76, 24, 0]]] } as never, a)) }
        out.push(strokes(fibers.map((f) => f.map(P)), tone('#8a6f42'), Math.max(0.5, 0.9 * k), 0.2 * a))
        out.push(strokes([...rules, ...gutters].map((l) => l.map(P)), tone('#2b2317'), Math.max(0.8, 2 * k), 0.75 * a))
        if (lit > 0.01) { const q = boxed(P, -190, -504, 600 * lit, 52); out.push(new Node(polyPath(q, true)).fill('#ffd84a', 0.6 * a).set('blend', 'multiply')) }
        out.push(place(mast, tone('#15110a')), place(motto, tone('#1a150c')), place(head, tone('#15110a')), place(vol, tone('#1d180e')), place(date, tone('#15110a')), place(body.ink, tone('#1d1810'), 0.94))
        // A marker goes over the words.
        const total = marks.reduce((sum, m) => sum + m.w, 0)
        let gone = mark * total
        for (const m of marks) {
            const w = clamp(gone / m.w) * m.w
            gone -= m.w
            if (w <= 0) continue
            const wob = Array.from({ length: 13 }, (_, i) => i / 12)
            const shape = [...wob.map((u) => P([m.x + w * u, m.y + noise(u * 5 + m.y) * 3])), ...wob.slice().reverse().map((u) => P([m.x + w * u, m.y + m.h - noise(u * 5 + m.y + 9) * 3]))]
            out.push(new Node(polyPath(shape, true)).fill('#ffd42e', 0.72 * a).set('blend', 'multiply'))
        }
        for (const [u0, v0, u1, v1] of [[-w2, 90, w2, 96], [8, -h2, 2, h2]] as const) {
            out.push(strokes([[P([u0, v0]), P([u1, v1])]], '#fffaf0', Math.max(1, 3 * k), 0.4 * light * a), strokes([[P([u0 + 2, v0 + 4]), P([u1 + 2, v1 + 4])]], '#3b2a12', Math.max(1, 4 * k), 0.2 * a))
        }
        return out
    }
    const m0 = marks[0]!, m1 = marks[marks.length - 1]!
    return { draw, phrase: [(Math.min(m0.x, m1.x) + Math.max(m0.x + m0.w, m1.x + m1.w)) / 2, (m0.y + m1.y + m1.h) / 2], date: [110, -478] }
}
const boxed = (P: (p: Vec) => Vec, x: number, y: number, w: number, h: number): Vec[] => [P([x, y]), P([x + w, y + 2]), P([x + w, y + h - 2]), P([x, y + h])]

// ── A sheet for a letter ────────────────────────────────────────────────────

export function sheetOfPaper(w: number, h: number): (P: (p: Vec) => Vec, k: number, a: number) => Node[] {
    const fibers: Vec[][] = Array.from({ length: 260 }, (_, i) => { const x = (hash(i + 40) - 0.5) * w, y = (hash(i + 50) - 0.5) * h, g = hash(i + 60) * TAU, l = 3 + hash(i + 70) * 14; return [[x, y], [x + Math.cos(g) * l, y + Math.sin(g) * l * 0.6]] })
    const edge: Vec[] = [...Array.from({ length: 30 }, (_, i) => [lerp(-w / 2, w / 2, i / 29), -h / 2 + (hash(i) - 0.5) * 2.4] as Vec), ...Array.from({ length: 30 }, (_, i) => [w / 2 + (hash(i + 31) - 0.5) * 2.4, lerp(-h / 2, h / 2, i / 29)] as Vec), ...Array.from({ length: 30 }, (_, i) => [lerp(w / 2, -w / 2, i / 29), h / 2 + (hash(i + 62) - 0.5) * 2.4] as Vec), ...Array.from({ length: 30 }, (_, i) => [-w / 2 + (hash(i + 93) - 0.5) * 2.4, lerp(h / 2, -h / 2, i / 29)] as Vec)]
    return (P, k, a) => {
        const out: Node[] = []
        for (let i = 5; i >= 1; i--) out.push(new Node(polyPath(edge.map(([x, y]) => P([x + 5 * i, y + 8 * i])), true)).fill('#000000', 0.11 * a))
        out.push(new Node(polyPath(edge.map(P), true)).fill(linearGradient(P([-w / 2, -h / 2]), P([w / 2, h / 2]), [[0, '#eedfba'], [0.5, '#e0cb9b'], [1, '#b89660']]), a))
        out.push(strokes(fibers.map((f) => f.map(P)), '#8f7442', Math.max(0.6, 0.9 * k), 0.2 * a))
        // Two folds, from the envelope.
        for (const v of [-h / 6, h / 5.2]) out.push(strokes([[P([-w / 2, v]), P([w / 2, v + 3])]], '#fff6dd', Math.max(1, 2.4 * k), 0.5 * a), strokes([[P([-w / 2, v + 3.5]), P([w / 2, v + 6.5])]], '#5c431c', Math.max(1, 3.4 * k), 0.16 * a))
        void C; void alpha; void haze; void part
        return out
    }
}
