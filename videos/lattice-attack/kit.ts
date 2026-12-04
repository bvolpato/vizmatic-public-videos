import { Node, dot, dots, dynamic, group, halo, hash, registerFont, segments, text, type SceneClock, type Vec } from 'vizmatic/stage'
import { COSMOS } from '../../factory/style'

export const C = { ...COSMOS, ice: '#a6f8fa', pearl: '#f5fcff', noise: '#ff946d', quantum: '#ceadff' }
export const tau = 2 * Math.PI
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u
export const clamp = (x: number) => Math.max(0, Math.min(1, x))
export const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
export const rise = (t: number, from: number, duration = 0.55) => smooth((t - from) / duration)
export const during = (t: number, from: number, to: number, duration = 0.4) =>
    rise(t, from, duration) * rise(to - t, 0, Math.min(0.3, duration))
export const polar = (r: number, a: number): Vec => [r * Math.cos(a), r * Math.sin(a)]
export const between = (a: Vec, b: Vec, u: number): Vec => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]
export const samples = (n: number, point: (u: number) => Vec) => Array.from({ length: n + 1 }, (_, i) => point(i / n))
export const beat = (c: SceneClock, i: number) => c.beats[i]!.start - c.start
export const when = (c: SceneClock, phrase: string, i?: number) => c.cue(phrase, i).start - c.start

const font = registerFont('fraunces', new URL('./assets/fonts/Fraunces-Display-SemiBold.ttf', import.meta.url))
export const say = (words: string, size = 74, color: string = C.ink) =>
    text(words, { font, size, color, align: 'center', tracking: -0.012, leading: 1.1 })
export const note = (words: string, size = 34, color: string = C.muted) =>
    text(words, { font: 'sans', size, color, tracking: 0.115, uppercase: true, weight: 600 })

/** One local clock also drives the camera during the silence before the first word. */
export function shot(c: SceneClock, draw: (seconds: number) => Node[], from = -3, to = Infinity) {
    c.stage.add(dynamic((absolute) => {
        const t = absolute - c.start
        if (t < from || t > to) return []
        return draw(t)
    }))
}

export const light = (radius: number, color: string, strength = 0.5) => halo({ radius, color, strength })
export function gleam(size: number, color: string = C.gold) {
    return group(
        light(size * 14, color === C.gold ? C.amber : color, 0.66), light(size * 5, color, 1),
        light(size * 14, color, 0.96).scale([1, 0.034]),
        light(size * 7, C.pearl, 0.87).scale([0.041, 1]),
        light(size * 1.8, C.pearl, 1), dot(size * 0.28, C.pearl),
    )
}

export type Bead = [number, number, number]
export function pinpoints(points: Bead[], color: string, haze = true): Node[] {
    if (!points.length) return []
    return [
        ...(haze ? [dots(points, { radius: 2.5, fill: color }).opacity(0.14)] : []),
        dots(points, { radius: 1, fill: color }),
    ]
}

export const threads = (paths: Vec[][], color: string, width = 1.7, opacity = 1) =>
    segments(paths, { stroke: color, width, opacity })

/** Tilt in depth, roll around the lens, then divide by the distance from the eye. */
export function lens(radius: number, tilt: number, roll: number, distance = 4.8) {
    const ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll)
    return (x: number, y: number, z = 0): Vec => {
        const depth = y * st + z * ct, v = y * ct - z * st
        const k = radius * distance / (distance - depth)
        return [k * (x * cr - v * sr), k * (x * sr + v * cr)]
    }
}

// A fixed, warped noise field gives the dark a little texture. Only the view moves.
const grid = Float32Array.from({ length: 65536 }, (_, i) => hash(i, 7))
export function mist(x: number, y: number, octaves: number) {
    let total = 0, weight = 1
    for (let i = 0; i < octaves; i++) {
        const ix = Math.floor(x), iy = Math.floor(y), k = ix + 293 * iy
        const u = smooth(x - ix), v = smooth(y - iy)
        const a = lerp(grid[k & 65535], grid[(k + 1) & 65535], u)
        const b = lerp(grid[(k + 293) & 65535], grid[(k + 294) & 65535], u)
        total += weight * (lerp(a, b, v) - 0.5)
        const next = 1.71 * x + 1.14 * y
        y = 1.71 * y - 1.14 * x
        x = next
        weight *= 0.57
    }
    return total
}

function clouds() {
    const width = 940, height = 600
    const data = new Uint8ClampedArray(width * height * 4)
    for (let i = 0; i < width * height; i++) {
        const x = (i % width - width / 2) / 205, y = (Math.floor(i / width) - height / 2) / 180
        const a = mist(x + 12, y, 5), b = mist(x, y + 4, 5)
        const cloud = mist(x + a, y + b, 7)
        const arm = y + 0.35 * x + 0.14 * Math.sin(4 * x) + a * 0.78
        const amount = Math.exp(-3.5 * arm * arm) * (0.4 + 1.5 * (0.58 + cloud) ** 2)
        const edge = Math.exp(-22 * Math.abs(cloud - 0.27))
        const purple = smooth(x)
        data[4 * i] = 6 + amount * (5 + 13 * purple + 6 * edge)
        data[4 * i + 1] = 11 + amount * (29 - 18 * purple + 28 * edge)
        data[4 * i + 2] = 21 + amount * (38 + 32 * edge)
        data[4 * i + 3] = 255
    }
    return { width, height, data, shared: true, opaque: true }
}
const sky = clouds()
const dust = Array.from({ length: 420 }, (_, i) => [hash(i, 1) * 2240 - 1120, hash(i, 3) * 1420 - 710, hash(i, 6)])

export function backdrop(t: number, strength = 0.65) {
    const dx = 85 * Math.sin(t * 0.067), dy = 70 * Math.cos(t * 0.093)
    const width = 2200, height = width * sky.height / sky.width
    const plate = new Node().set('image', { src: '', width, height, pixels: sky }).at(dx - width / 2, dy - height / 2)
    const stars: Bead[] = dust.map(([x, y, z]) =>
        [x + dx * z, y + dy * z, 0.67 + z ** 4 * (1.6 + 0.42 * Math.sin(x + t))])
    return group(plate.opacity(strength), dots(stars, { fill: C.muted, radius: 1 }).opacity(0.45))
}

export const math = (value: string | number, size = 74, color: string = C.ink) =>
    text(String(value), { font: 'sans', weight: 600, size, color })
