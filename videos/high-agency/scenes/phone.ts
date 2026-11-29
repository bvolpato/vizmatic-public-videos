// A wall phone of steel, as it hangs in a corridor: a plate with screws, a handset in its cradle, an armored cord,
// keys, a coin slot and a small display. It is drawn in meters from its middle and lit by the lamp over it.
import { C, Node, TAU, alpha, bold, circle, clamp, dots, haze, hash, lerp, linearGradient, mix, polyPath, radialGradient, rect, strokes, text, type Lens, type Vec, type Vec3 } from '../kit'

export const PHONE_SIZE = { w: 1.06, h: 1.58 }
const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']
const LETTERS = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', '', '', '']

/** `lit` is the light of its keys and display. `ring` is how hard it rings. `lamp` is the light from above. `off` takes the handset away. */
export function wallPhone(view: Lens, place: Vec3, t: number, lit: number, ring = 0, lamp = 1): Node[] {
    const p = view(...place)
    if (!p) return []
    const k = p.scale, near = k > 150, shake = ring * Math.sin(t * 62) * 0.006 * k, X = p.x + shake, Y = p.y
    const at = (x: number, y: number): Vec => [X + x * k, Y + y * k]
    const out: Node[] = []
    const warm = (c: string, u = 1) => mix(mix(c, '#05070d', (1 - lamp) * 0.75), mix(c, '#ffb765', 0.42), clamp(lit * u) * 0.75)
    const box = (w: number, h: number, x: number, y: number, r: number, fill: Parameters<Node['fill']>[0], a = 1) => out.push(rect(w * k, h * k, { radius: r * k, fill, stroke: null }).at(at(x, y)).opacity(a))
    const V = (h: number, stops: readonly (readonly [number, string])[]) => linearGradient([0, -h * k / 2], [0, h * k / 2], stops.map(([u, c]) => [u, c] as [number, string]))
    const H = (w: number, stops: readonly (readonly [number, string])[]) => linearGradient([-w * k / 2, 0], [w * k / 2, 0], stops.map(([u, c]) => [u, c] as [number, string]))
    const { w, h } = PHONE_SIZE

    // The light that it throws on the wall, and the shadow under it.
    out.push(haze(X, Y, 2.1 * k, alpha(C.spark, 0.5), lit * (0.82 + 0.18 * Math.sin(t * 4))))
    for (let i = 5; i >= 1; i--) box(w + i * 0.018, h + i * 0.018, 0.012 * i, 0.03 + 0.022 * i, 0.07 + i * 0.012, '#000000', 0.13 * lamp)
    // The plate: steel, brushed from side to side, with a bright top edge and a dark lower one.
    box(w, h, 0, 0, 0.06, V(h, [[0, warm('#c9d0de')], [0.06, warm('#a3abbd')], [0.45, warm('#6f788f')], [1, warm('#343b50')]]))
    if (near) {
        const lines: Vec[][] = []
        for (let i = 0; i < 90; i++) { const y = -h / 2 + 0.03 + (h - 0.06) * hash(i + 3), x0 = -w / 2 + 0.03 + hash(i + 9) * 0.5, l = 0.12 + hash(i + 5) * 0.5; lines.push([at(x0, y), at(Math.min(w / 2 - 0.03, x0 + l), y)]) }
        out.push(strokes(lines, '#ffffff', Math.max(0.6, k * 0.0016), 0.07), strokes(lines.slice(0, 45).map((l) => l.map(([x, y]) => [x, y + k * 0.004] as Vec)), '#05070d', Math.max(0.6, k * 0.0016), 0.1))
    }
    // A soft band of light from the lamp.
    box(w - 0.02, 0.34, 0, -h / 2 + 0.18, 0.05, V(0.34, [[0, '#ffffff55'], [1, '#ffffff00']]), lamp)
    out.push(rect(w * k, h * k, { radius: 0.06 * k, fill: null, stroke: '#0a0d16', width: Math.max(1, 0.012 * k) }).at(at(0, 0)).opacity(0.7))
    out.push(strokes([[at(-w / 2 + 0.05, -h / 2 + 0.012), at(w / 2 - 0.05, -h / 2 + 0.012)]], '#ffffff', Math.max(1, 0.01 * k), 0.75 * lamp))
    // Screws.
    for (const [sx, sy, turn] of [[-1, -1, 0.4], [1, -1, 1.2], [-1, 1, 2.1], [1, 1, 0.1]] as const) {
        const [x, y] = at(sx * (w / 2 - 0.062), sy * (h / 2 - 0.062)), r = 0.026 * k
        out.push(circle(r * 1.25, { fill: '#0b0e18', stroke: null }).at(x, y + r * 0.12).opacity(0.55), circle(r, { fill: radialGradient([-r * 0.4, -r * 0.5], r * 1.7, [[0, warm('#eef1f8')], [0.5, warm('#8a92a6')], [1, warm('#2f3547')]]), stroke: null }).at(x, y))
        if (near) out.push(strokes([[[x - Math.cos(turn) * r * 0.72, y - Math.sin(turn) * r * 0.72], [x + Math.cos(turn) * r * 0.72, y + Math.sin(turn) * r * 0.72]]], '#1a1e2b', r * 0.24, 0.95))
    }

    // ── The right side: display, keys, coin slot, card ──
    const px = 0.19
    box(0.52, 0.2, px, -0.52, 0.03, '#0a0c12'); box(0.49, 0.17, px, -0.52, 0.02, V(0.17, [[0, mix('#0d1a14', '#3a2406', lit)], [1, mix('#14241b', '#1f1303', lit)]]))
    if (near) {
        const words = text(lit > 0.35 ? (ring > 0.1 ? 'RING' : '1 CALL') : 'NO CALLS', { size: 0.094 * k, font: 'mono', color: mix('#3d5a4a', '#ffc25a', lit), tracking: 0.08 }).at(at(px, -0.52))
        if (lit > 0.2) words.glow(0.03 * k, C.spark)
        out.push(words)
        out.push(new Node(polyPath([at(px - 0.245, -0.605), at(px + 0.1, -0.605), at(px - 0.02, -0.435), at(px - 0.245, -0.435)], true)).fill('#ffffff', 0.05))
    } else out.push(rect(0.36 * k, 0.05 * k, { radius: 0.01 * k, fill: mix('#2c4034', '#ffc25a', lit), stroke: null }).at(at(px, -0.52)).opacity(0.35 + 0.6 * lit))
    // The bed of the keys.
    box(0.56, 0.74, px, 0.02, 0.04, '#05070d', 0.75); box(0.545, 0.725, px, 0.015, 0.035, V(0.725, [[0, warm('#23283a')], [1, warm('#3c4358')]]))
    for (let i = 0; i < 12; i++) {
        const x = px + (i % 3 - 1) * 0.172, y = -0.24 + Math.floor(i / 3) * 0.172, s = 0.136, hot = lit
        box(s + 0.012, s + 0.012, x, y + 0.012, 0.026, '#03050a', 0.8)
        box(s, s, x, y, 0.024, V(s, [[0, mix(warm('#eef1f7'), '#fff3d6', hot * 0.5)], [0.16, mix(warm('#b4bccb'), '#ffdf9f', hot * 0.5)], [0.8, warm('#7c8599')], [1, warm('#4a5267')]]))
        box(s - 0.03, s - 0.03, x, y + 0.002, 0.04, V(s, [[0, mix(warm('#8d95a8'), '#ffce7a', hot * 0.55)], [1, mix(warm('#c3cad8'), '#ffe6b6', hot * 0.55)]]))
        if (near) {
            const digit = text(DIGITS[i]!, { size: 0.082 * k, font: 'sans', weight: 600, color: mix('#171b28', '#7a3d06', hot) }).at(at(x, y - (LETTERS[i] ? 0.011 : 0)))
            out.push(digit)
            if (LETTERS[i]) out.push(text(LETTERS[i]!, { size: 0.027 * k, font: 'sans', weight: 600, color: mix('#2b3142', '#8a4a0c', hot), tracking: 0.1 }).at(at(x, y + 0.043)))
        }
        if (hot > 0.05) { const [hx, hy] = at(x, y); out.push(haze(hx, hy, 0.16 * k, '#ffb84d55', hot)) }
    }
    // The coin slot, its plate, and the lamp of the line.
    box(0.2, 0.1, -0.33, -0.67, 0.02, V(0.1, [[0, warm('#dfe4ee')], [1, warm('#6b738a')]])); box(0.13, 0.016, -0.33, -0.67, 0.008, '#05060b')
    const [lx, ly] = at(px + 0.22, -0.67)
    out.push(circle(0.022 * k, { fill: radialGradient([-0.006 * k, -0.008 * k], 0.03 * k, [[0, mix('#5a2a2a', '#fff1cf', lit)], [1, mix('#2a1014', '#ff9a2e', lit)]]), stroke: '#0b0d14', width: Math.max(0.8, 0.005 * k) }).at(lx, ly))
    if (lit > 0.05) out.push(haze(lx, ly, 0.2 * k, '#ffb04dcc', lit))
    // A card with the rules, that nobody reads.
    box(0.52, 0.2, px, 0.555, 0.012, V(0.2, [[0, warm('#d9d6c6')], [1, warm('#9b988b')]]))
    if (near) { out.push(strokes(Array.from({ length: 5 }, (_, i) => [at(px - 0.22, 0.505 + i * 0.026), at(px + (i === 4 ? -0.02 : 0.2 - 0.05 * hash(i)), 0.505 + i * 0.026)]), '#3b3d40', Math.max(0.7, 0.006 * k), 0.6)); out.push(strokes([[at(px - 0.22, 0.485), at(px + 0.04, 0.485)]], '#1f2024', Math.max(0.8, 0.012 * k), 0.8)) }

    // ── The left side: the cradle and the handset ──
    const hx = -0.315, lift = ring * Math.sin(t * 71) * 0.008
    box(0.27, 0.9, hx, -0.03, 0.05, '#04060c', 0.35); box(0.25, 0.88, hx, -0.04, 0.045, H(0.25, [[0, warm('#2d3346')], [0.5, warm('#454c61')], [1, warm('#272c3d')]]))
    box(0.3, 0.07, hx, -0.36, 0.03, V(0.07, [[0, warm('#f0f3f9')], [1, warm('#6d758b')]])); box(0.3, 0.07, hx, 0.34, 0.03, V(0.07, [[0, warm('#e4e8f1')], [1, warm('#5d657b')]]))
    const hy = -0.03 + lift
    const plastic = (wide: number) => H(wide, [[0, warm('#07080c', 0.5)], [0.2, warm('#3a3f4d', 0.7)], [0.33, warm('#767d8e', 0.7)], [0.46, warm('#262a35', 0.6)], [1, warm('#040509', 0.4)]])
    // Its shadow, the grip, and the two cups.
    for (let i = 3; i >= 1; i--) box(0.16 + i * 0.012, 0.98, hx + 0.02 + i * 0.008, hy + 0.04 + i * 0.01, 0.08, '#000000', 0.16)
    box(0.112, 0.78, hx, hy, 0.05, plastic(0.112))
    for (const side of [-1, 1] as const) {
        const cy = hy + side * 0.405
        const cup: Vec[] = []
        for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, e = 0.62, cx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), e) * (side < 0 ? 0.098 : 0.104), sy = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), e) * 0.115; cup.push(at(hx + cx, cy + sy)) }
        out.push(new Node(polyPath(cup, true)).fill(linearGradient(at(hx - 0.1, cy), at(hx + 0.1, cy), [[0, warm('#0a0b10', 0.5)], [0.2, warm('#444a59', 0.7)], [0.34, warm('#8b92a3', 0.7)], [0.5, warm('#2c303c', 0.6)], [1, warm('#05060a', 0.4)]])))
        out.push(strokes([[at(hx - 0.078, cy - side * 0.062), at(hx + 0.078, cy - side * 0.062)]], '#03040a', Math.max(0.7, 0.008 * k), 0.8))
        const gx = at(hx - 0.028, cy - 0.055)
        out.push(haze(gx[0], gx[1], 0.07 * k, '#ffffff66', lamp * 0.8, 1.5))
    }
    box(0.016, 0.62, hx - 0.022, hy, 0.008, V(0.62, [[0, '#ffffff77'], [0.5, '#ffffff33'], [1, '#ffffff11']]), lamp)
    // The armored cord: rings of steel around a wire.
    const from: Vec = [hx, hy + 0.5], to: Vec = [-0.06, h / 2 - 0.06], n = 64
    const cord = Array.from({ length: n + 1 }, (_, i) => {
        const u = i / n, v = 1 - u, sway = Math.sin(t * 0.9) * 0.012
        const b = (a: number, c1: number, c2: number, d: number) => v * v * v * a + 3 * v * v * u * c1 + 3 * v * u * u * c2 + u * u * u * d
        return [b(from[0], from[0] - 0.12 + sway, to[0] - 0.12 + sway, to[0]), b(from[1], from[1] + 0.52, to[1] + 0.62, to[1])] as Vec
    })
    const way = cord.map(([x, y]) => at(x, y))
    out.push(strokes([way.map(([x, y]) => [x + 0.03 * k, y + 0.03 * k] as Vec)], '#000000', 0.06 * k, 0.28), strokes([way], warm('#1c2130'), 0.054 * k, 1), strokes([way], warm('#7d8599'), 0.036 * k, 1), strokes([way.map(([x, y]) => [x - 0.008 * k, y - 0.004 * k] as Vec)], warm('#e6eaf3'), 0.011 * k, 0.85))
    if (k > 70) out.push(strokes(way.slice(1, -1).flatMap((q, i) => { const a = way[i]!, b = way[i + 2]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d * 0.025 * k, ny = (b[0] - a[0]) / d * 0.025 * k; return [[[q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny]] as Vec[]] }), '#10131d', Math.max(0.6, 0.0075 * k), 0.75))
    box(0.09, 0.05, hx, hy + 0.515, 0.02, V(0.05, [[0, warm('#b9c0cf')], [1, warm('#4a5165')]])); box(0.1, 0.06, -0.06, h / 2 - 0.06, 0.025, V(0.06, [[0, warm('#cfd5e1')], [1, warm('#4a5165')]]))
    void bold; void dots; void lerp
    return out
}
