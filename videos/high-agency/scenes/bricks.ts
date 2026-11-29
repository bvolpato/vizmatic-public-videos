// Bricks: each one has its own clay, edge, pits and tilt, and lies in mortar with a shadow under it. The same wall
// stands in the corridor of the phone and in the scene of the word.
import { Node, alpha, clamp, faces, hash, lerp, mix, noise, polyPath, strokes, type Vec } from '../kit'

export interface BrickSpot { x: number; z: number; w: number; h: number; seed: number }
export interface Light { (x: number, z: number): number }
/** From a place on the wall (and how far it stands out) to the screen. */
export type Wall = (x: number, z: number, out: number) => Vec | null

const CLAY = ['#8a4632', '#7a3b2b', '#95523a', '#6b3327', '#a15f44', '#80412f', '#5c2d24', '#8f4c3c', '#744033']
export const clayOf = (seed: number) => { const a = CLAY[Math.floor(hash(seed + 1) * CLAY.length)]!, b = CLAY[Math.floor(hash(seed + 2) * CLAY.length)]!; return mix(a, b, hash(seed + 3) * 0.7) }

/** The front edge of a brick, as a polygon that no mason cut straight, from -1 to 1 on both sides. */
export function edgeOf(seed: number): Vec[] {
    const out: Vec[] = [], n = 7
    const wob = (k: number, side: number) => (hash(seed * 7 + k * 3 + side * 31) - 0.5)
    const corner = 0.05
    for (let i = 0; i <= n; i++) out.push([lerp(-1 + corner, 1 - corner, i / n), 1 + wob(i, 0) * 0.07])
    for (let i = 0; i <= 3; i++) out.push([1 + wob(i, 1) * 0.018, lerp(1 - corner * 2, -1 + corner * 2, i / 3)])
    for (let i = 0; i <= n; i++) out.push([lerp(1 - corner, -1 + corner, i / n), -1 + wob(i, 2) * 0.07])
    for (let i = 0; i <= 3; i++) out.push([-1 + wob(i, 3) * 0.018, lerp(-1 + corner * 2, 1 - corner * 2, i / 3)])
    return out
}
/** Pits, chips and scratches on the front of a brick, from -1 to 1. */
export function marksOf(seed: number): { pits: Vec[][]; pale: Vec[][]; cracks: Vec[][] } {
    const blob = (cx: number, cy: number, r: number, k: number): Vec[] => Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 6.283, q = r * (0.6 + 0.7 * hash(seed + k * 11 + i)); return [cx + Math.cos(a) * q * 0.42, cy + Math.sin(a) * q] as Vec })
    const pits = Array.from({ length: 13 }, (_, k) => blob(hash(seed + k * 5 + 40) * 1.84 - 0.92, hash(seed + k * 5 + 41) * 1.7 - 0.85, 0.025 + Math.pow(hash(seed + k * 5 + 42), 3) * 0.13, k))
    const pale = Array.from({ length: 8 }, (_, k) => blob(hash(seed + k * 5 + 90) * 1.84 - 0.92, hash(seed + k * 5 + 91) * 1.7 - 0.85, 0.02 + Math.pow(hash(seed + k * 5 + 92), 3) * 0.1, k + 50))
    const cracks: Vec[][] = []
    if (hash(seed + 5) > 0.62) { let x = hash(seed + 6) * 1.5 - 0.75, y = 1; const line: Vec[] = [[x, y]]; for (let i = 0; i < 5; i++) { x += (hash(seed + 60 + i) - 0.5) * 0.24; y -= 0.16 + hash(seed + 70 + i) * 0.24; line.push([x, y]) } cracks.push(line) }
    return { pits, pale, cracks }
}
interface Made { edge: Vec[]; marks: ReturnType<typeof marksOf>; clay: string; lift: number }
const CACHE = new Map<number, Made>()
export function made(seed: number): Made {
    let found = CACHE.get(seed)
    if (!found) CACHE.set(seed, found = { edge: edgeOf(seed), marks: marksOf(seed), clay: clayOf(seed), lift: hash(seed + 8) * 0.05 })
    return found
}
/** A color of the wall under the lamp: deep blue in the dark, and warm where the light is. */
export const lit = (color: string, light: number): string => light < 1 ? mix('#060914', mix(color, '#3a4a78', 0.22 * (1 - light)), clamp(light)) : mix(color, '#ffe2b8', clamp((light - 1) * 0.5))

/** A wall at rest. `rich` draws the marks of each brick, for a wall that is near. */
export function brickWall(wall: Wall, spots: readonly BrickSpot[], light: Light, rich: boolean, gap = 0.05): Node[] {
    const out: Node[] = []
    const xs = spots.map((b) => b.x), zs = spots.map((b) => b.z), hw = spots[0]!.w, hh = spots[0]!.h
    const [x0, x1, z0, z1] = [Math.min(...xs) - hw, Math.max(...xs) + hw, Math.min(...zs) - hh, Math.max(...zs) + hh]
    // Mortar: a bed behind the bricks, in pieces so that the light can fall off on it, with sand in it.
    const beds = new Map<string, Vec[][]>()
    const nx = rich ? 18 : 8, nz = rich ? 11 : 6
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const a = lerp(x0, x1, i / nx), b = lerp(x0, x1, (i + 1) / nx), c = lerp(z0, z1, j / nz), d = lerp(z0, z1, (j + 1) / nz)
        const q = [wall(a, c, 0), wall(b, c, 0), wall(b, d, 0), wall(a, d, 0)]
        if (q.some((p) => !p)) continue
        const color = lit(mix('#8d8375', '#6f675c', noise(i * 1.7, j * 1.3)), light((a + b) / 2, (c + d) / 2) * 0.72)
        beds.set(color, [...(beds.get(color) ?? []), q as Vec[]])
    }
    for (const [color, list] of beds) out.push(faces(list, color), strokes(list.map((l) => [...l, l[0]!]), color, 1.5, 1))
    if (rich) {
        const sand: Vec[][] = []
        for (let i = 0; i < 900; i++) { const x = lerp(x0, x1, hash(i + 4000)), z = lerp(z0, z1, hash(i + 5000)), p = wall(x, z, 0); if (p) sand.push([p, [p[0] + 1.6, p[1] + 0.8]]) }
        out.push(strokes(sand, '#1a1714', 1.6, 0.35))
    }
    const shade: Vec[][] = [], dark: Vec[][] = [], pale: Vec[][] = [], cracks: Vec[][] = [], tops: Vec[][] = [], lows: Vec[][] = []
    const bodies: Node[] = []
    for (const b of spots) {
        const own = made(b.seed), w = b.w / 2 - gap / 2, h = b.h / 2 - gap / 2, L = light(b.x, b.z) * (0.86 + 0.28 * hash(b.seed + 9))
        const put = ([u, v]: Vec, o = 0.06 + own.lift): Vec | null => wall(b.x + u * w, b.z + v * h, o)
        const edge = own.edge.map((e) => put(e))
        if (edge.some((p) => !p)) continue
        const poly = edge as Vec[]
        if (!poly.some(([x, y]) => Math.abs(x) < 1020 && Math.abs(y) < 600)) continue
        const low = own.edge.map(([u, v]) => put([u + 0.012, v - 0.14], 0.01))
        if (!low.some((p) => !p)) shade.push(low as Vec[])
        const tone = own.clay
        const a = put([0, 1])!, z = put([0, -1])!
        // Each brick is lit from above: its top is paler, and its foot is in its own shadow.
        bodies.push(new Node(polyPath(poly, true)).fill({ type: 'linear', from: [a[0], a[1]], to: [z[0], z[1]], stops: [[0, rgba(lit(mix(tone, '#ffd9b0', 0.16), L * 1.12))], [0.2, rgba(lit(tone, L))], [0.75, rgba(lit(mix(tone, '#2a1512', 0.16), L * 0.94))], [1, rgba(lit(mix(tone, '#140a0a', 0.45), L * 0.8))]] } as never))
        if (!rich) continue
        const inside = ([u, v]: Vec) => put([clamp(u, -0.98, 0.98), clamp(v, -0.95, 0.95)])
        const add = (list: Vec[][], shapes: Vec[][]) => { for (const s of shapes) { const p = s.map(inside); if (!p.some((q) => !q)) list.push(p as Vec[]) } }
        add(dark, own.marks.pits); add(pale, own.marks.pale); add(cracks, own.marks.cracks)
        const n = 8
        tops.push(poly.slice(0, n)); lows.push(poly.slice(n + 4, n + 4 + n))
    }
    out.push(faces(shade, '#05060a', 0.5), ...bodies)
    if (rich) out.push(faces(dark, '#1c0d0a', 0.36), faces(pale, '#ffd9b8', 0.13), strokes(cracks, '#12080a', 2, 0.6), strokes(tops, '#ffe0bd', 2, 0.24), strokes(lows, '#080406', 2.6, 0.5))
    return out
}
const rgba = (hex: string): [number, number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 1]
void alpha
