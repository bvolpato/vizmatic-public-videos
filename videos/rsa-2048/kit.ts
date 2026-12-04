import {
    Node, circle, dots, group, line, polyPath, rect, segments, text,
    type SceneClock, type Vec,
} from 'vizmatic/stage'
import { COSMOS, txt } from '../../factory/style'

// ── Time ────────────────────────────────────────────────────────────────────

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k
export const smooth = (v: number): number => { const k = clamp01(v); return k * k * (3 - 2 * k) }
/** 0 before `from`, 1 after `from + length`. */
export const ramp = (t: number, from: number, length = 0.35): number => smooth((t - from) / length)
/** Up at `from`, and gone at `until`. */
export const win = (t: number, from: number, until: number, rise = 0.32, fall = 0.18): number =>
    Math.min(ramp(t, from, rise), 1 - ramp(t, until - fall, fall))
/** When the voice says a phrase, in seconds from the start of the scene. */
export const at = (c: SceneClock, phrase: string, beat?: number): number => c.cue(phrase, beat).start - c.start
/** The nodes of a picture, or nothing while it cannot be seen. */
export const seen = (opacity: number, build: (opacity: number) => Node[]): Node[] => (opacity < 0.02 ? [] : build(Math.min(1, opacity)))

/** A number from 0 to 1 that stays the same for the same index. */
export function rand(i: number, seed = 1): number {
    const v = Math.sin((i + 1) * 127.1 + seed * 311.7) * 43758.5453
    return v - Math.floor(v)
}

/** Serif text that stays centered or left-aligned. */
export const title = (value: string, x: number, y: number, size: number, color: string = COSMOS.ink, anchor: 'left' | 'center' | 'right' = 'center') =>
    text(value, { size, color, font: 'text-serif', anchor }).at(x, y)

export { txt }

// ── Digits of light: each digit is a few strokes, so hundreds of them can move as one node ──────────────

function bow(cx: number, cy: number, rx: number, ry: number, from: number, to: number, n = 12): Vec[] {
    return Array.from({ length: n + 1 }, (_, i): Vec => {
        const a = ((from + ((to - from) * i) / n) * Math.PI) / 180
        return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]
    })
}
const six: Vec[][] = [[...bow(0.28, 0.3, 0.7, 1.05, 270, 180, 7)], bow(0, 0.3, 0.42, 0.45, 0, 360, 14)]
const GLYPHS: readonly (readonly (readonly Vec[])[])[] = [
    [bow(0, 0, 0.42, 0.75, 0, 360, 16)],
    [[[-0.24, -0.48], [0.08, -0.75], [0.08, 0.75]]],
    [[...bow(0, -0.36, 0.41, 0.39, 190, 385, 10), [-0.42, 0.75], [0.44, 0.75]]],
    [[...bow(0, -0.38, 0.38, 0.37, 205, 450, 10)], [...bow(0, 0.36, 0.42, 0.39, -90, 155, 10)]],
    [[[0.2, 0.75], [0.2, -0.75], [-0.46, 0.3], [0.46, 0.3]]],
    [[[0.36, -0.75], [-0.3, -0.75], [-0.36, -0.06], ...bow(0, 0.28, 0.42, 0.47, 222, 505, 12)]],
    six,
    [[[-0.42, -0.75], [0.42, -0.75], [-0.1, 0.75]]],
    [bow(0, -0.38, 0.35, 0.37, 0, 360, 13), bow(0, 0.37, 0.42, 0.38, 0, 360, 13)],
    six.map((run) => run.map(([x, y]): Vec => [-x, -y])),
]

export const glyphRuns = (d: number): readonly (readonly Vec[])[] => GLYPHS[d]!

export interface DigitMark { readonly d: number; readonly x: number; readonly y: number; readonly h: number; readonly level: number; readonly color: string }

/** Draw digits: one node for each color and each step of brightness. */
export function digitField(marks: Iterable<DigitMark>, width = 2.4, glow = 0): Node[] {
    const bins = new Map<string, { color: string; level: number; runs: Vec[][] }>()
    for (const mark of marks) {
        const level = Math.round(clamp01(mark.level) * 8)
        if (level === 0) continue
        const key = `${mark.color}${level}`
        let bin = bins.get(key)
        if (!bin) bins.set(key, (bin = { color: mark.color, level: level / 8, runs: [] }))
        const k = mark.h / 1.5
        for (const run of GLYPHS[mark.d]!) bin.runs.push(run.map(([x, y]): Vec => [mark.x + x * k, mark.y + y * k]))
    }
    return [...bins.values()].map((bin) => {
        const node = segments(bin.runs, { stroke: bin.color, width, opacity: bin.level })
        return glow > 0 && bin.level > 0.7 ? node.glow(glow, bin.color) : node
    })
}

/** The place of digit i in a block with its middle at (cx, cy). */
export function blockCell(i: number, count: number, cols: number, px: number, py: number, cx: number, cy: number): Vec {
    const rows = Math.ceil(count / cols)
    return [cx + ((i % cols) - (cols - 1) / 2) * px, cy + (Math.floor(i / cols) - (rows - 1) / 2) * py]
}

/** Dots by color. Each point is [x, y, share of the radius]. */
export function cloud(points: readonly (readonly [number, number, number?])[], color: string, radius: number, opacity: number, glow = 0): Node[] {
    if (points.length === 0 || opacity < 0.02) return []
    const node = dots(points, { radius, fill: color }).opacity(opacity)
    return [glow > 0 ? node.glow(glow, color) : node]
}

// ── Things ──────────────────────────────────────────────────────────────────

/** A padlock. `open` lifts the shackle. */
export function padlock(x: number, y: number, size: number, color: string, open = 0, fill = '#10172a'): Node[] {
    const r = size * 0.3, top = y - size * 0.12, lift = open * size * 0.26
    const arch: Vec[] = [[x - r, top + size * 0.12 - lift * 0.4]]
    for (let i = 0; i <= 20; i++) {
        const a = Math.PI + (i / 20) * Math.PI
        arch.push([x + Math.cos(a) * r, top - size * 0.14 + Math.sin(a) * r - lift])
    }
    arch.push([x + r, top + size * 0.12 - lift * 1.6])
    return [
        new Node(polyPath(arch)).stroke(color, Math.max(2.5, size * 0.075)),
        rect(size * 0.92, size * 0.68, { fill, stroke: color, width: Math.max(2, size * 0.035), radius: size * 0.1 }).at(x, y + size * 0.3),
        circle(size * 0.075, { fill: color, stroke: null }).at(x, y + size * 0.24),
        line([x, y + size * 0.26], [x, y + size * 0.42], { stroke: color, width: Math.max(2, size * 0.05) }),
    ]
}

/** A browser window with an address. */
export function browser(x: number, y: number, w: number, h: number, color: string, address: string, addressColor: string): Node[] {
    const top = y - h / 2
    return [
        rect(w, h, { fill: '#0c1120', stroke: color, width: 2.6, radius: 18 }).at(x, y),
        line([x - w / 2, top + 76], [x + w / 2, top + 76], { stroke: color, width: 1.6, opacity: 0.6 }),
        rect(w - 130, 50, { fill: '#151c31', stroke: '#2c3a5e', width: 1.4, radius: 25 }).at(x + 40, top + 38),
        ...dotsRow(x - w / 2 + 28, top + 38),
        ...padlock(x - w / 2 + 134, top + 32, 26, addressColor),
        txt(address, x - w / 2 + 164, top + 38, 27, COSMOS.ink, 'mono', 'left'),
    ]
}
function dotsRow(x: number, y: number): Node[] {
    return [COSMOS.rose, COSMOS.gold, COSMOS.emerald].map((color, i) => circle(6, { fill: color, stroke: null }).opacity(0.75).at(x + i * 20, y))
}

/** An envelope. `open` turns the flap up. */
export function envelope(x: number, y: number, w: number, color: string, open: number): Node[] {
    const h = w * 0.62, left = x - w / 2, top = y - h / 2
    const tip = top + mix(h * 0.56, -h * 0.5, smooth(open))
    return [
        rect(w, h, { fill: '#0f1528', stroke: color, width: 2.4, radius: 6 }).at(x, y),
        new Node(polyPath([[left, top], [x, tip], [left + w, top]])).stroke(color, 2.4),
    ]
}

export const faded = (nodes: Node[], opacity: number): Node => group(...nodes).opacity(opacity)
