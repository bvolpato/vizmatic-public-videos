// Sixty-nine days. A headline, a number, a flight, and a piece of it on the moon.
import { mesh3d, assertEqual, commas, type SceneFunction } from 'vizmatic/stage'
import { film3d, C, Node, TAU, alpha, blow, burst, circle, clamp, dots, dynamic, ease, easeIn, easeOut, faces, hash, haze, heart, heartBold, lens, lerp, linearGradient, mix, mix3, motes, noise, part, plain, polyPath, power, quad, radialGradient, rays, rect, ripple, sheet, sky, span, spark, stars, strokes, vignette, wide, type Vec, type Vec3 } from '../kit'
import { pose3d, rig3d, part3d, type Material3D } from 'vizmatic/stage'
import { eagle, earth, fabric, moonHeight, moonMesh, regolith, type MoonState } from './moon'
import { flyer1903, watcher } from './wright'
import { PLATES, blend, clouds, flat, frameOf, horizon, path, pixels, project, puffs, shadowOf, skyPicture, toward, type Cam, type Rgb } from './shore'
import { newspaper } from './paper'

const { box } = mesh3d

/** Pixels of a solid for each pixel of the stage: 2 is sharp at 3840 by 2160. A lower number makes a quick draft. */
const DETAIL = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env['SOLID_DETAIL'] ?? 2)
const lazy = <T>(make: () => T) => { let made: T | undefined; return () => (made ??= make()) }
// The four flights of December 17, 1903: seconds and feet (National Park Service).
const FLIGHTS = [[12, 120], [12, 175], [15, 200], [59, 852]] as const
const DAYS = Math.round((Date.UTC(1903, 11, 17) - Date.UTC(1903, 9, 9)) / 86_400_000)
assertEqual(DAYS, 69, 'days from the editorial of October 9 to the flight of December 17, 1903')
assertEqual(1969 - 1903, 66, 'years from the flight to the moon landing')

export const flight: SceneFunction = (s, c) => {
    const T = {
        oct: c.beats[0]!.start, date: c.cue('October').start, times: c.cue('The New York Times').start, might: c.cue('might take').start, one: c.cue('one million').start, ten: c.cue('to ten million').start, tenEnd: c.cue('ten million years').end,
        took: c.beats[1]!.start, days: c.cue('sixty-nine days').start, daysEnd: c.cue('sixty-nine days').end,
        twelve: c.cue('Twelve seconds').start, feet: c.cue('One hundred and twenty').start, noon: c.cue('By noon').start, fifty: c.cue('fifty-nine seconds').start, eight: c.cue('Eight hundred').start,
        two: c.beats[3]!.start, later: c.beats[4]!.start, piece: c.cue('a piece of that').start, moon: c.cue('moon').start, end: c.end,
    }

    // ── The headline ──
    const page = newspaper()
    s.add(dynamic((t) => {
        const a = 1 - part(t, T.took - 0.1, T.took + 0.15)
        if (a < 0.01) return []
        const out: Node[] = [sky([[0, '#07080e'], [0.6, '#15141a'], [1, '#07070b']], a), haze(0, -260, 1100, '#ffd9a03a', a)]
        const came = easeOut((t - T.oct + 0.45) / 0.9), slow = (t - T.oct) / 5, near = ease((t - T.might + 0.5) / 1.5), gone = part(t, T.tenEnd - 0.2, T.took)
        // First the whole page. Then the camera goes down to the words.
        const k = lerp(lerp(0.66, 0.74, slow) * lerp(1.25, 1, came), 2.05, near), turn = lerp(lerp(0.16, -0.035, came) + slow * 0.012, -0.012, near)
        const focus: Vec = [lerp(0, page.phrase[0], near), lerp(-330, page.phrase[1] - 10, near)], to: Vec = [0, lerp(lerp(-120, -150, slow), -150, near)]
        const cs = Math.cos(turn) * k, sn = Math.sin(turn) * k
        const x = to[0] - (focus[0] * cs - focus[1] * sn), y = to[1] - (focus[0] * sn + focus[1] * cs) + (1 - came) * 180
        out.push(...page.draw({ x, y, k, turn }, { a: a * came, light: 0.94 - 0.5 * gone, mark: clamp((t - T.one + 0.15) / (T.tenEnd - T.one)), date: ease((t - T.date) / 0.7) * (1 - part(t, T.might - 0.2, T.might + 0.4)) }))
        out.push(haze(-300, -560, 1300, '#ffe6bd22', a), vignette(0.9))
        return out
    }))
    // The count of years, and a bar that leaves the frame.
    s.add(dynamic((t) => {
        const a = part(t, T.one - 0.15, T.one + 0.2) * (1 - part(t, T.took - 0.05, T.took + 0.12))
        if (a < 0.01) return []
        const n = t < T.ten ? lerp(3, 6, easeOut((t - T.one + 0.15) / (T.ten - T.one), 2.2)) : lerp(6, 7, ease((t - T.ten) / 0.8)), value = Math.round(Math.pow(10, n) / 1000) * 1000
        const w = lerp(20, 2300, easeIn((n - 3) / 4, 1.4))
        return [
            new Node(polyPath([[-1060, 20], [1060, 20], [1060, 640], [-1060, 640]], true)).fill(linearGradient([0, 30], [0, 330], [[0, '#07080e00'], [0.75, '#07080ef0'], [1, '#07080eff']]), a),
            rect(Math.max(2, w), 20, { fill: linearGradient([-w / 2, 0], [w / 2, 0], [[0, '#4a3a1e'], [1, '#ffd98a']]), stroke: null }).at(-886 + w / 2, 446).opacity(a),
            power(commas(value), -892, 330, 148, '#fff3dc', 'left').opacity(a), heart('years', 250, 342, 124, '#d9c7a0', 'left').opacity(a * part(t, T.ten + 0.2, T.ten + 0.6)),
        ]
    }))

    // ── Sixty-nine ──
    s.add(dynamic((t) => {
        const a = part(t, T.took - 0.05, T.took + 0.1) * (1 - part(t, T.daysEnd + 0.04, T.daysEnd + 0.17))
        if (a < 0.01) return []
        const u = (t - T.days) / 0.4, on = part(t, T.days - 0.03, T.days + 0.04), k = (1 + 0.9 * Math.pow(1 - clamp(u), 3)) * (1 + 0.03 * (t - T.days)), jolt = blow(t, T.days, 0.4) * 18
        const out: Node[] = [sheet('#020308', a), haze(0, 0, 1200, alpha(C.ember, 0.65), a * on * (0.5 + 0.5 * blow(t, T.days, 1.2))), ...rays(0, 0, 20, 1600, 50, t * 2, 0.55 * on * a, C.spark, 0.8)]
        out.push(...burst(0, 0, t, T.days, 240, 2800, 1.4, C.spark, 2, 100, 0, TAU, 5))
        for (const d of [0, 0.14]) out.push(...ripple(0, 0, t, T.days + d, 1500, 1.1, C.hot, 8))
        out.push(sixty.clone().at(Math.sin(t * 80) * jolt, -10 + Math.cos(t * 91) * jolt).scale(k).opacity(a * on).glow(20, C.ember), sheet('#fff2d6', 0.9 * Math.max(0, 1 - (t - T.days) / 0.16) * (t >= T.days ? 1 : 0)))
        // What is left of the bar.
        out.push(rect(16, 26, { fill: C.spark, stroke: null }).at(-892, 400).opacity(a * part(t, T.took, T.took + 0.1) * (1 - on)))
        return out
    }))
    const sixty = power('69 days', 0, 0, 250, C.ink)

    // ── The flight ──
    const up = T.daysEnd + 0.15
    const gone = (t: number) => t - up
    const LIFT = 0.55
    /** How far the brother who holds the wing tip has run. */
    const runner = (t: number) => lerp(-0.3, 1.5, easeOut((gone(t) + 0.12) / 0.85, 2))
    // The course: along the rail, off it, then low over the sand in waves, then up for good.
    const low = (u: number) => 0.74 + 1.5 * ease((u - LIFT) / 1.9) + part(u, 1.0, 2.6) * (0.42 * Math.sin(u * 2.15 - 1.1) + 0.2 * Math.sin(u * 3.7 + 0.4))
    const way = (t: number): Vec3 => {
        const u = gone(t), y = 7.4 * u - 4.6 * 1.15 * (1 - Math.exp(-Math.max(0, u) / 1.15))
        return [Math.sin(u * 0.5) * 0.5, y, low(u) + easeIn((t - T.two + 0.3) / 7.5, 2.1) * 46]
    }
    /** How the machine lies in the air: it follows its path with a lag, and the pilot corrects. */
    const lie = (t: number) => {
        const u = gone(t), e = 0.05, lag = t - 0.1, rise = (way(lag + e)[2] - way(lag - e)[2]) / (way(lag + e)[1] - way(lag - e)[1])
        const bank = part(u, LIFT, 1.4) * (0.05 * Math.sin(u * 1.3) + 0.03 * Math.sin(u * 2.9 + 1)), later = part(u, LIFT, 1.4) * (0.05 * Math.sin((u + 0.35) * 1.3) + 0.03 * Math.sin((u + 0.35) * 2.9 + 1))
        return { pitch: 0.035 + Math.atan(rise) * 0.85 + 0.05 * span(t, up + LIFT - 0.1, up + LIFT + 0.9, 0.3), bank, yaw: Math.sin(u * 0.5 + 0.4) * 0.045, warp: -later * 0.9, elevator: 0.02 + 0.22 * part(u, LIFT - 0.4, 1.2) * Math.cos((u + 0.3) * 2.15 - 1.1) + 0.1 * span(t, up + LIFT - 0.4, up + LIFT + 0.4, 0.3) + 0.12 * part(t, T.two, T.two + 1) }
    }
    const placeOf = (t: number) => { const w = way(t), l = lie(t); return pose3d({ at: w, turn: [l.pitch, l.bank, l.yaw] }) }
    // One take: the camera waits by the rail, goes between the wings as the machine comes by, and then flies behind it.
    // At first it stands still on the sand.
    const POST: Vec3 = [-4.35, 8.95, 0.5], stands = [-0.4, 0, 0.2, 0.4, 0.6, 0.8, 0.95, 1.08].map((u) => { const w = way(up + u); return [u, [POST[0] - w[0], POST[1] - w[1], POST[2] - w[2]]] as [number, Vec3] })
    const relative = path<Vec3>([...stands, [1.36, [-3.4, 1.8, 0.85]], [1.66, [-3.22, -0.8, 1.12]], [1.95, [-3.38, -3.5, 1.62]], [2.25, [-3.6, -5.6, 2.15]], [2.8, [-3.9, -7.8, 2.45]], [4.1, [-3.0, -9.6, 2.5]], [6.2, [0.9, -10.0, 1.9]], [8.6, [4.4, -8.8, 1.0]], [11.0, [3.6, -9.6, 0.5]], [13.4, [-0.6, -10.0, -1.6]], [17, [-3.6, -9.8, -3.0]]])
    const looking = path<Vec3>([[0, [-0.1, 0, 0.75]], [0.85, [-0.15, -0.2, 0.65]], [1.3, [-0.1, -0.9, 0.62]], [1.66, [0.5, -0.55, 0.74]], [1.95, [0.4, 0.8, 1.0]], [2.25, [0.2, 1.7, 1.15]], [2.8, [0.1, 2.8, 1.05]], [4.1, [-0.1, 5, 0.85]], [6.2, [-1.7, 5, 1.0]], [8.6, [-1.8, 5, 1.15]], [11, [-0.4, 5, 1.85]], [13.4, [0.4, 5, 3.4]], [17, [0.3, 5, 4.75]]])
    const cameraOf = (t: number): Cam => {
        const w = way(t), u = gone(t), r = relative(u), l = looking(u), slow = way(t - 0.16), bob = part(u, 2.2, 3.2)
        // The plane of the camera is heavier: it follows the waves later, and less.
        const z = lerp(w[2], lerp(w[2], slow[2], 0.8), bob)
        return { eye: [w[0] + r[0] + 0.12 * bob * Math.sin(u * 0.9), w[1] + r[1], Math.max(0.42, z + r[2] + 0.06 * bob * Math.sin(u * 1.7))], target: [w[0] + l[0], w[1] + l[1], z + l[2]], lens: lerp(1120, 1280, part(u, 1.7, 3.2)), roll: 0.02 * Math.sin(u * 0.7) - 0.05 * span(t, up + 1.1, up + 2.3, 0.5) }
    }
    const air = (t: number) => t > up - 0.12 && t < T.later + 0.82
    // The sun stands low in front of the machine. The painted sun and the light of the solids have one direction.
    const SUN: Vec3 = [0.2, 1, 0.1], LIGHT: Vec3 = [0.2, 1, 0.36]
    const dome = lazy(() => clouds({ seed: 4, cover: 0.5, soft: 0.22, size: 0.42, stretch: 1.5, sun: LIGHT, lit: [255, 196, 150], shade: [112, 84, 132], rim: [150, 110, 60], thick: 0.8, from: 0, to: 1, w: 3600, h: 520, top: 0.75 }))
    const banks = lazy(() => puffs(5, [255, 206, 172], [150, 104, 150]))
    const nightOf = (t: number) => part(clamp((way(t)[2] - 2) / 40), 0.35, 0.95)
    s.add(dynamic((t) => {
        if (!air(t)) return []
        const cam = cameraOf(t), w = way(t), u = gone(t), high = clamp((w[2] - 2) / 40), night = nightOf(t), f = frameOf(cam)
        const hy = horizon(f, 0), dir = [f.forward[0], f.forward[1]] as const, len = Math.hypot(...dir)
        const out: Node[] = []
        const g = (y: number, c0: string): [number, string] => [clamp((hy + y + 620) / 1240), c0]
        const face = clamp(0.5 + 0.6 * (dir[0] * SUN[0] + dir[1] * SUN[1]) / len)
        const tone = (warm: string, cool: string, dark: string) => mix(mix(cool, warm, face), dark, night)
        out.push(sky([[0, tone('#12235c', '#1a3476', '#02040c')], g(-520, tone('#2b2f78', '#36559f', '#060d26')), g(-260, tone('#94497a', '#7a7fb8', '#12235a')), g(-96, tone('#ee7b50', '#d796a0', '#2a4da0')), g(0, tone('#ffcf85', '#f2c0a0', '#7fb4ff')), [1, tone('#ffc27a', '#e0a884', '#16306e')]]), ...stars(t, 0.9 * night, 260, 22))
        out.push(skyPicture(f, dome(), u * 0.0004, lerp(0.95, 0.35, night), hy + 60))
        const sp = toward(f, SUN), near = sp && Math.abs(sp.x) < 1900 && Math.abs(sp.y) < 1500
        if (sp && near) out.push(haze(sp.x, sp.y, 1150, '#ff8f3dbb', 1 - night * 0.7), haze(sp.x, sp.y, 300, '#fff0c8', 1), circle(38, { fill: '#fffbf0', stroke: null }).at(sp.x, sp.y).glow(44, '#ffd27a'), ...rays(sp.x, sp.y, 50, 1600, 60, t * 1.4, 0.3 * (1 - night * 0.6), '#ffd79a', 0.7))
        const c3 = (warm: Rgb, cool: Rgb, dark: Rgb) => blend(blend(cool, warm, face), dark, night)
        const ground = flat(f, {
            sun: SUN, time: t, night, moved: Math.hypot(...cameraOf(t - 1 / 60).eye.map((v, k) => v - cam.eye[k]!)) * 0.5,
            sand: c3([172, 116, 84], [188, 142, 108], [26, 52, 112]), wet: c3([104, 66, 58], [128, 92, 78], [16, 36, 88]), shade: c3([58, 34, 44], [92, 70, 84], [8, 18, 48]),
            haze: c3([255, 190, 124], [222, 172, 152], [98, 150, 235]), gleam: c3([255, 206, 140], [255, 220, 180], [120, 170, 255]), sea: c3([150, 92, 84], [104, 120, 158], [22, 60, 140]), hill: c3([120, 76, 84], [128, 108, 124], [24, 44, 100]), hillLit: c3([236, 156, 108], [226, 180, 150], [60, 96, 170]),
            shadow: w[2] < 14 ? shadowOf(PLATES.flyer, placeOf(t), LIGHT) : null,
        })
        if (ground) out.push(ground)
        // The shadow of the man at the rail, away from the sun.
        if (u < 2.2) {
            const q = ([[-0.2, 0], [0.2, 0], [0.1, 1], [-0.12, 1]] as Vec[]).map(([side, v]) => project(f, [7.15 + side - SUN[0] * 4.3 * v, runner(t) - 4.3 * v, 0.01])), foot = project(f, [7.15, runner(t), 0.01])
            if (q.every((p) => p !== null)) out.push(new Node(polyPath(q.map((p) => [p!.x, p!.y] as Vec), true)).fill('#5c4250', 0.42))
            if (foot) out.push(new Node(polyPath(Array.from({ length: 20 }, (_, i) => [foot.x + Math.cos(i / 20 * TAU) * foot.scale * 0.34, foot.y + Math.sin(i / 20 * TAU) * foot.scale * 0.03] as Vec), true)).fill('#4c3644', 0.4))
        }
        if (sp && near) out.push(haze(sp.x, hy + 60, 620, '#ffc27a55', 1 - night, 0.32))
        // Sand that the wind lifts: it runs low over the ground, against the machine.
        const streak: Vec[][] = [[], []].map(() => []) as unknown as Vec[][], far: Vec[][] = []
        for (let i = 0; i < 150; i++) {
            const y = w[1] + ((hash(i) * 46 - w[1] * 1.0 - u * 5) % 46 + 46) % 46 - 16, x = w[0] + (hash(i + 5) - 0.5) * 22, z = 0.03 + hash(i + 9) ** 2 * 0.6, p = project(f, [x, y, z]), q = project(f, [x - 0.04, y + 0.5 + hash(i + 3) * 0.7, z])
            if (p && q && p.depth > 0.9 && w[2] < 12) (p.depth > 6 ? far : streak).push([[p.x, p.y], [q.x, q.y]])
        }
        const lift = 1 - clamp((w[2] - 4) / 8)
        out.push(strokes(far, '#ffe3bd', 1.2, 0.2 * lift), strokes(streak.filter((l) => l.length > 0), '#ffe9c8', 1.5, 0.12 * lift))
        // Clouds that it rises through.
        if (high > 0.02) {
            const list = Array.from({ length: 16 }, (_, i) => ({ i, p: project(f, [w[0] + (hash(i + 70) - 0.5) * 90, w[1] + 8 + hash(i + 30) * 62, 9 + hash(i + 50) * 40]) })).filter((q) => q.p !== null).sort((a, b) => b.p!.depth - a.p!.depth)
            for (const { i, p } of list) { const b = banks()[i % 5]!, wide = p!.scale * (11 + 12 * hash(i + 90)); out.push(pixels(b.w, b.h, b.data, p!.x - wide / 2, p!.y - wide * 0.27, wide, wide * 0.5, clamp((p!.depth - 3) / 9) * part(high, 0.02, 0.14) * lerp(0.5, 0.22, night))) }
        }
        return out
    }))
    const eye = (t: number) => cameraOf(t)
    const lightOf = (t: number) => { const n = nightOf(t); return { sun: { from: LIGHT, color: mix('#ffcf98', '#9fc0ff', n * 0.8), strength: lerp(3.2, 1.6, n) }, sky: { top: mix('#a29aa8', '#2c4a94', n), horizon: mix('#f2b795', '#6f9ce8', n), ground: mix('#a8714e', '#20386e', n), strength: lerp(0.82, 0.7, n) } } }
    const flyer = flyer1903({ spin: (t) => Math.max(0, gone(t) + 0.3) * 36.6, through: 0.75, rib: 0.3 })
    // The rail, and the truck that stays on it.
    const rails = film3d({ eye: (t) => eye(t).eye, target: (t) => eye(t).target, lens: (t) => eye(t).lens, roll: (t) => eye(t).roll ?? 0, sun: (t) => lightOf(t).sun, sky: (t) => lightOf(t).sky, exposure: 0.85, detail: DETAIL })
    const RAIL_END = 5.4, plank: Material3D = { color: '#98816a', rough: 0.85, texture: (u, v) => 0.8 + 0.2 * Math.sin(v * 60 + Math.sin(u * 10) * 3) + 0.15 * (hash(Math.floor(v * 4)) - 0.5) }
    const onRail = (t: number) => air(t) && gone(t) < 2.2
    const truck = rig3d([part3d(box(1.7, 0.17, 0.045, 0.008), plank, pose3d({ at: [0, 0, 0.26] })), part3d(box(0.1, 0.5, 0.06, 0.01), plank, pose3d({ at: [0, 0, 0.21] }))], (t) => { const u = gone(t), y = u < LIFT ? way(t)[1] - 0.6 : lerp(way(up + LIFT)[1] - 0.6, RAIL_END - 0.4, easeOut((u - LIFT) / 1.1, 2)); return pose3d({ at: [0, y, 0], turn: [0, 0, 0.0] }) })
    for (const part3 of [...Array.from({ length: 4 }, (_, i) => part3d(box(0.09, 4.55, 0.19, 0.012), plank, pose3d({ at: [0, RAIL_END - 2.3 - i * 4.6, 0.095] }))), part3d(box(0.03, 18.3, 0.012), { color: '#55565a', rough: 0.4, metal: 0.8 }, pose3d({ at: [0, RAIL_END - 9.2, 0.196] })), truck]) { part3.visible = onRail; rails.add(part3) }
    // Wilbur ran beside the wing and let it go. He stands where the photograph of that day has him, at the starboard tip.
    const wilbur = watcher((t) => { const w = runner(t); return pose3d({ at: [7.15, w, 0.05 * Math.abs(Math.sin(w * 2.6)) * (1 - part(gone(t), 0.3, 0.6))], turn: [-0.12 * (1 - part(gone(t), 0.2, 0.7)), 0, 0.5] }) })
    wilbur.visible = onRail
    rails.add(wilbur)
    const scene = film3d({ eye: (t) => eye(t).eye, target: (t) => eye(t).target, lens: (t) => eye(t).lens, roll: (t) => eye(t).roll ?? 0, sun: (t) => lightOf(t).sun, sky: (t) => lightOf(t).sky, exposure: 0.85, detail: DETAIL, soft: 0.02 })
    const whole = rig3d([flyer.solid], (t) => { const l = lie(t); flyer.move({ warp: l.warp, bend: 0.06 * part(gone(t), LIFT - 0.2, LIFT + 0.5) + 0.02 * Math.sin(t * 5.1), elevator: l.elevator, rudder: l.warp * 2.2, time: t }); return placeOf(t) })
    whole.visible = air
    scene.add(whole)
    s.add(rails)
    s.add(scene)
    s.add(dynamic((t) => {
        if (!air(t)) return []
        const f = frameOf(cameraOf(t)), m = placeOf(t), h = flyer.heart, out: Node[] = []
        const me = project(f, [m[0] * h[0] + m[1] * h[1] + m[2] * h[2] + m[3], m[4] * h[0] + m[5] * h[1] + m[6] * h[2] + m[7], m[8] * h[0] + m[9] * h[1] + m[10] * h[2] + m[11]])
        if (me) out.push(...spark(me.x, me.y, clamp(me.scale * 0.045, 2.5, 9), t, 0.85))
        const sp = toward(f, SUN)
        if (sp && Math.abs(sp.x) < 1900 && Math.abs(sp.y) < 1500) out.push(haze(sp.x, sp.y, 760, '#ffb05c44', (1 - nightOf(t)) * 0.9), haze(sp.x, sp.y, 130, '#fffaf0cc', 1 - nightOf(t)))
        out.push(new Node(polyPath([[-1060, -620], [1060, -620], [1060, -120], [-1060, -120]], true)).fill(linearGradient([0, -560], [0, -120], [[0, '#0a123a77'], [1, '#0a123a00']]), part(t, T.twelve - 0.4, T.twelve)), sheet('#fff0cf', 0.7 * Math.max(0, 1 - Math.abs(t - up - 0.02) / 0.16)), vignette(0.5), sheet('#010208', part(t, T.later + 0.15, T.later + 0.8)))
        return out
    }))
    const first = [wide('12 seconds', -890, -398, 92, C.ink, 'left'), wide('120 feet', -890, -292, 92, C.ink, 'left')]
    c.show('Twelve seconds', first[0]!)
    c.show('One hundred and twenty', first[1]!)
    const day = plain('December 17, 1903', -886, -486, 40, '#fff0d8', 'left')
    c.show('Twelve seconds', day)
    const last = [wide('59 seconds', -890, -398, 92, C.hot, 'left'), power('852 feet', -892, -280, 118, C.hot, 'left')]
    c.swap('By noon', first, last[0]!, { lead: 0.1 })
    c.show('Eight hundred', last[1]!)
    c.hide(3, [...last, day], { fade: 0.25, lead: 0.25 })
    // The four flights of the day, to one scale.
    const tags = FLIGHTS.map(([, feet], i) => plain(i === 3 ? `${feet} ft` : String(feet), 0, 0, 30, i === 0 || i === 3 ? C.hot : '#ffd9b0', 'left'))
    const scaleNote = plain('the four flights of that day, to one scale', -890, 338, 34, '#fff3dc', 'left')
    s.add(dynamic((t) => {
        const a = part(t, T.feet - 0.1, T.feet + 0.3) * (1 - part(t, T.two - 0.4, T.two - 0.1))
        if (a < 0.01) return []
        const x0 = -890, k = 1690 / 852, out: Node[] = [new Node(polyPath([[-1060, 260], [1060, 260], [1060, 620], [-1060, 620]], true)).fill(linearGradient([0, 260], [0, 520], [[0, '#1d0f1c00'], [1, '#1d0f1cd8']]), a), scaleNote.clone().opacity(a * part(t, T.noon, T.noon + 0.4))]
        FLIGHTS.forEach(([, feet], i) => {
            const at = i === 0 ? T.feet : i < 3 ? T.noon + (i - 1) * 0.3 : T.fifty, u = ease((t - at) / (i === 3 ? T.eight + 1.4 - T.fifty : 0.8)), y = 392 + i * 36
            if (u <= 0) return
            const w = feet * k * u, hot = i === 0 || i === 3
            out.push(strokes([[[x0, y], [x0 + w, y]]], hot ? C.hot : '#ffd9b0', hot ? 12 : 7, (hot ? 1 : 0.7) * a, hot ? 10 : 0), dots([[x0 + w, y]], hot ? 11 : 6, C.hot, a), tags[i]!.clone().at(x0 + w + 24, y).opacity(a * part(u, 0.8, 1)))
        })
        return out
    }))
    const laugh = heart('Two brothers, a bicycle shop,\nand a problem most people laughed at.', -888, -392, 100, C.ink, 'left')
    c.showWords(laugh)
    c.hide(4, laugh, { fade: 0.3, lead: 0.2 })

    // ── The moon ──
    const there = (t: number) => t > T.later + 0.8
    const moonCam = (t: number): Cam => { const u = t - T.later, g = ease((u - 0.6) / 5.5); return { eye: [lerp(-1.2, 0.5, g), lerp(-2.6, 0, g), lerp(5.6, 4.7, g)], target: [lerp(-1.2, 0.5, g), 30, lerp(5.4, 4.6, g)], lens: 1500, roll: 0 } }
    const moonState: MoonState = { eye: (t) => moonCam(t).eye, lens: 1500 }
    const MOON_SUN: Vec3 = [-0.9, -0.3, 0.235]
    s.add(dynamic((t) => {
        if (!there(t)) return []
        const u = t - T.later, center = earthAt(t), out: Node[] = [sheet('#010207', 1), ...stars(t, 0.75, 360, 33)]
        out.push(haze(center[0] - 30, center[1] - 8, 250, '#4f9dff55', 1), haze(center[0] - 16, center[1] - 4, 168, '#8cc4ff77', 1))
        void u
        return out
    }))
    const earthAt = (t: number): Vec => { const f = frameOf(moonCam(t)), p = toward(f, [0.38, 1, 0.245])!; return [p.x, p.y] }
    s.add(earth({ center: earthAt, radius: 132, visible: there, turn: (t) => 0.006 * (t - T.later) + 142 / 180 * Math.PI, detail: DETAIL, sun: [-0.84, -0.54, 0.16] }))
    // The air of the Earth: a thin light at the edge on the side of the sun.
    s.add(dynamic((t) => { if (!there(t)) return []; const [x, y] = earthAt(t); return [circle(137, { fill: radialGradient([6, 1], 143, [[0, '#8cc4ff00'], [0.86, '#8cc4ff00'], [0.915, '#a6d4ff66'], [0.935, '#cfe8ff88'], [0.965, '#7fb8ff40'], [1, '#7fb8ff00']]), stroke: null }).at(x - 1, y).set('blend', 'screen'), circle(150, { fill: linearGradient([-10, -2], [136, 12], [[0, '#01020700'], [0.38, '#0102072e'], [0.62, '#010207b8'], [0.8, '#010207ff'], [1, '#010207ff']]), stroke: null }).at(x, y)] }))
    const moonLight = { sun: { from: MOON_SUN, color: '#fff8ec', strength: 3.1 }, sky: { top: '#0a0d16', horizon: '#141824', ground: '#6a675f', strength: 0.14 }, exposure: 0.72, soft: 0.03 }
    const moonEye = { eye: (t: number) => moonCam(t).eye, target: (t: number) => moonCam(t).target, lens: 1500 }
    // The ground is soft, so half of the pixels are enough for it. The lander is in both pictures: it throws its shadow in one, and it is sharp in the other.
    const floorScene = film3d({ ...moonEye, ...moonLight, detail: DETAIL / 2, corners: 0 }), moonScene = film3d({ ...moonEye, ...moonLight, detail: DETAIL })
    const lander = eagle(), LX = 7.2, LY = 29, floor = lazy(() => part3d(moonMesh(0, -1, 4.8), regolith(moonState)))
    const moonGround = rig3d([], () => { if (moonGround.parts.length === 0) moonGround.add(floor()); return pose3d() })
    moonGround.visible = there
    const stand = () => { const r = rig3d([lander], pose3d({ at: [LX, LY, moonHeight(LX, LY) + 0.02], turn: [0, 0.02, -0.42] })); r.visible = there; return r }
    floorScene.add(moonGround, stand())
    moonScene.add(stand())
    s.add(floorScene)
    s.add(moonScene)
    // The two pieces, in weightlessness, with the light that went through the whole film.
    const pieces = fabric(), born = (t: number) => part(t, T.piece - 0.35, T.piece + 0.75)
    const pieceScene = film3d({ eye: [0, -60, 0], target: [0, 0, 0], lens: 1900, center: (t) => [lerp(-470, -400, part(t, T.piece - 0.4, T.end)), lerp(330, 74, easeOut((t - T.piece + 0.35) / 1.5)) + 7 * Math.sin(t * 0.8)], sun: { from: [-0.75, -0.5, 0.5], color: '#fff4dc', strength: 2.7 }, sky: { top: '#39425e', horizon: '#4a4a58', ground: '#b98a4a', strength: 0.5 }, exposure: 0.85, detail: DETAIL, soft: 0.1 })
    const shown = (t: number) => there(t) && born(t) > 0.001
    const weave = rig3d([pieces.solid], (t) => { const u = t - T.piece; return pose3d({ at: [-0.8, 0, 0.4], turn: [1.15 + 0.16 * Math.sin(u * 0.5), 0.25 + 0.14 * u - 0.1, 0.12 + 0.1 * Math.sin(u * 0.4)], scale: lerp(0.6, 1, easeOut(born(t))) }) })
    const chip = rig3d([pieces.wood], (t) => { const u = t - T.piece; return pose3d({ at: [6.6 + 0.2 * u, -1.5, -2.3 + 0.25 * Math.sin(u * 0.6)], turn: [0.7 + 0.3 * u, 0.5 + 0.2 * u, 0.3 + 0.24 * u], scale: lerp(0.6, 1.1, easeOut(born(t))) }) })
    weave.visible = shown
    chip.visible = shown
    pieceScene.add(weave, chip)
    s.add(dynamic((t) => {
        if (!shown(t)) return []
        const on = born(t), hit = blow(t, T.moon, 1.2), x = lerp(-470, -400, part(t, T.piece - 0.4, T.end)), y = lerp(330, 74, easeOut((t - T.piece + 0.35) / 1.5))
        return [haze(x, y, 430 + 260 * hit, '#ffbf5a88', on), ...rays(x, y, 20, 760, 36, t, (0.14 + 0.4 * hit) * on, C.spark, 0.8)]
    }))
    s.add(dynamic((t) => (shown(t) ? [pieceScene.opacity(part(born(t), 0, 0.5))] : [])))
    s.add(dynamic((t) => {
        if (!there(t)) return []
        const a = part(t, T.later + 0.8, T.later + 1.7), on = born(t), hit = blow(t, T.moon, 1.2), x = lerp(-470, -400, part(t, T.piece - 0.4, T.end)) + 96, y = lerp(330, 74, easeOut((t - T.piece + 0.35) / 1.5)) + 46 + 7 * Math.sin(t * 0.8), out: Node[] = []
        if (shown(t)) out.push(...spark(x, y, 8 + 12 * hit, t, on), ...burst(x, y, t, T.moon, 90, 800, 1.6, C.spark, 14, 60, 0, TAU, 2.2))
        out.push(...motes(t, 30, 0.22 * a, '#dfe6ff', [3, -3], 15), vignette(0.6), sheet('#010208', 1 - a))
        return out
    }))
    const year = heartBold('66 years later', -888, -398, 136, C.ink, 'left')
    c.show('Sixty-six years later', year, { lead: -0.75 })
    const what = [plain('July 1969. In the lunar module Eagle,', -884, -268, 46, C.muted, 'left'), plain('wood and fabric from the 1903 Flyer.', -884, -208, 46, C.spark, 'left')]
    c.show('a piece of that', what)
}
