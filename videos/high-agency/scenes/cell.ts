// The cell of the first and the last part of the film: five bars, a corridor, and a phone on the far wall.
import { C, Node, alpha, circle, dots, faces, haze, hash, lerp, linearGradient, mix, polyPath, quad, radialGradient, strokes, type Lens, type Vec, type Vec3 } from '../kit'
import { brickWall, type BrickSpot } from './bricks'
import { wallPhone } from './phone'

export const BARS = [-2.3, -1.15, 0, 1.15, 2.3] as const
const WALL = 9.2, HIGH = 4.1, WIDE = 4.6
export const PHONE: Vec3 = [0.95, WALL - 0.12, 1.75]

/** The corridor behind the bars. `light` is the lamp over the phone. */
/** The bricks of the far wall. */
const STONES: BrickSpot[] = []
for (let r = 0; r < 15; r++) for (let k = -1; k <= 11; k++) { const x = (k - 5) * 0.92 + (r % 2 ? 0.46 : 0) - 0.23; if (Math.abs(x) < WIDE + 0.9) STONES.push({ x, z: 0.0 + r * 0.316, w: 0.92, h: 0.316, seed: 900 + r * 37 + k }) }

export function corridor(view: Lens, t: number, light: number, near = -2.4, dawnLight = 0): Node[] {
    const out: Node[] = []
    const grid = (points: readonly Vec3[]) => quad(view, points)
    const flat = (points: readonly Vec3[], from: string, to: string, a: Vec3, b: Vec3) => {
        const shape = grid(points), p = view(...a), q = view(...b)
        if (shape && p && q) out.push(new Node(polyPath(shape, true)).fill(linearGradient([p.x, p.y], [q.x, q.y], [[0, from], [1, to]])))
    }
    // The far wall: brick, in the light of the lamp.
    const place = view(PHONE[0], WALL, 2)
    const glow = (x: number, z: number) => 0.15 + light * 1.02 * Math.exp(-(((x - PHONE[0]) ** 2) / 2.6 + ((z - 1.7) ** 2) / 5)) + dawnLight * 0.7
    out.push(...brickWall((x, z, o) => { const p = view(x, WALL - 0.02 - o * 0.5, z); return p ? [p.x, p.y] : null }, STONES, glow, (place?.scale ?? 0) > 125, 0.035))
    if (dawnLight > 0.01) out.push(haze(place?.x ?? 0, place?.y ?? 0, 900, '#ffb04d55', dawnLight))
    flat([[-WIDE, near, 0], [WIDE, near, 0], [WIDE, WALL, 0], [-WIDE, WALL, 0]], '#05070f', '#1b2238', [0, near, 0], [0, WALL, 0])
    flat([[-WIDE, near, HIGH], [WIDE, near, HIGH], [WIDE, WALL, HIGH], [-WIDE, WALL, HIGH]], '#04050b', '#0c1122', [0, near, HIGH], [0, WALL, HIGH])
    flat([[-WIDE, near, 0], [-WIDE, WALL, 0], [-WIDE, WALL, HIGH], [-WIDE, near, HIGH]], '#05070f', '#151b30', [-WIDE, near, 2], [-WIDE, WALL, 2])
    flat([[WIDE, near, 0], [WIDE, WALL, 0], [WIDE, WALL, HIGH], [WIDE, near, HIGH]], '#05070f', '#161c31', [WIDE, near, 2], [WIDE, WALL, 2])
    const tiles: Vec[][] = []
    for (let j = -4; j <= 4; j++) { const p = grid([[j * 1.1, Math.max(near, 0.1), 0.001], [j * 1.1, WALL, 0.001]]); if (p) tiles.push(p) }
    for (let y = 0.4; y < WALL; y += 1.1) {
        if (y < near) continue
        const p = grid([[-WIDE, y, 0.001], [WIDE, y, 0.001]]); if (p) tiles.push(p) }
    out.push(strokes(tiles, '#38446a', 1.4, 0.22))
    // The lamp: a cone of light, its pool on the wall and on the floor, and dust that drifts in it.
    const lamp = view(PHONE[0], WALL - 0.7, HIGH - 0.35), foot = view(PHONE[0], WALL - 0.7, 0)
    if (lamp && foot && light > 0.01) {
        const k = lamp.scale, tone = '#ffd9a0'
        out.push(haze(lamp.x, (lamp.y + foot.y) / 2, 2.8 * k, alpha(tone, 0.26), light))
        const wide = 1.55 * k
        for (let i = 0; i < 5; i++) {
            const w = wide * (0.35 + i * 0.16)
            out.push(new Node(polyPath([[lamp.x - 0.12 * k, lamp.y], [lamp.x + 0.12 * k, lamp.y], [lamp.x + w, foot.y], [lamp.x - w, foot.y]], true))
                .fill(linearGradient([0, lamp.y], [0, foot.y], [[0, alpha(tone, 0.2)], [0.6, alpha(tone, 0.06)], [1, alpha(tone, 0.015)]]), light).set('blend', 'screen'))
        }
        out.push(new Node(polyPath(Array.from({ length: 40 }, (_, i) => [foot.x + Math.cos(i / 40 * 6.2832) * wide, foot.y + Math.sin(i / 40 * 6.2832) * wide * 0.14] as Vec), true)).fill(radialGradient([foot.x, foot.y], wide, [[0, alpha(tone, 0.5)], [1, alpha(tone, 0)]]), light).set('blend', 'screen'))
        out.push(faces([[[lamp.x - 0.34 * k, lamp.y + 0.04 * k], [lamp.x - 0.12 * k, lamp.y - 0.16 * k], [lamp.x + 0.12 * k, lamp.y - 0.16 * k], [lamp.x + 0.34 * k, lamp.y + 0.04 * k]]], '#0a0d18', 1))
        out.push(circle(0.1 * k, { fill: C.hot, stroke: null }).at(lamp.x, lamp.y + 0.03 * k).opacity(light).glow(0.3 * k, tone))
        const dust = Array.from({ length: 70 }, (_, i) => {
            const u = ((hash(i) + t * (0.012 + hash(i + 3) * 0.02)) % 1), w = lerp(0.14, 1.15, u) * k
            return [lamp.x + (hash(i + 9) * 2 - 1 + 0.06 * Math.sin(t * 0.7 + i)) * w, lerp(lamp.y, foot.y, u), 0.6 + hash(i + 5)] as const
        })
        out.push(dots(dust, Math.max(1.1, 0.012 * k), '#fff1d4', 0.55 * light))
    }
    return out
}

/** The phone on the far wall. `ring` is how hard it rings, from 0 to 1. */
export const phone = (view: Lens, t: number, lit: number, ring = 0, lamp = 1): Node[] => wallPhone(view, PHONE, t, lit, ring, lamp)
const mixed = (a: string, b: string, u: number) => mix(a, b, u)

/** One steel bar from the floor to the ceiling, with a cold light on its left edge and a warm one on its right. */
export function bar(view: Lens, x: number, options: { y?: number; radius?: number; from?: number; to?: number; warm?: number; a?: number } = {}): Node[] {
    const y = options.y ?? 0, r = options.radius ?? 0.115, p = view(x, y, options.from ?? -0.6), q = view(x, y, options.to ?? 5)
    if (!p || !q || (options.a ?? 1) < 0.01) return []
    const w = r * p.scale, v = r * q.scale, warm = options.warm ?? 0
    const shape = (f: number, g: number): Vec[] => [[p.x + f * w, p.y], [p.x + g * w, p.y], [q.x + g * v, q.y], [q.x + f * v, q.y]]
    const body = linearGradient([p.x - w, p.y], [p.x + w, p.y], [[0, mixed('#39507f', '#8d6a3a', warm)], [0.16, '#1a2238'], [0.5, '#090c16'], [0.86, mixed('#2a2320', '#70451a', 0.4 + warm)], [1, mixed('#7a5a36', '#ffc676', 0.3 + warm)]])
    return [new Node(polyPath(shape(-1, 1), true)).fill(body, options.a ?? 1), strokes([[[p.x - w, p.y], [q.x - v, q.y]]], '#8fb0ee', Math.max(1, w * 0.05), 0.4 * (options.a ?? 1)), strokes([[[p.x + w, p.y], [q.x + v, q.y]]], '#ffcf8a', Math.max(1, w * 0.06), (0.3 + 0.5 * warm) * (options.a ?? 1))]
}
export const crossbar = (view: Lens, z: number, half = 7): Node[] => {
    const a = quad(view, [[-half, -0.05, z - 0.11], [half, -0.05, z - 0.11], [half, -0.05, z + 0.11], [-half, -0.05, z + 0.11]])
    return a ? [new Node(polyPath(a, true)).fill(linearGradient([0, a[2]![1]], [0, a[0]![1]], [[0, '#2b3a5f'], [0.3, '#141a2c'], [1, '#05070f']])), strokes([[a[3]!, a[2]!]], '#8fb0ee', 2, 0.35)] : []
}
