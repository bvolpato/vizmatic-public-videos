// A kite, a glider, a beach with wind. A fall. Then a box with a fan, and two hundred wings.
import { mesh3d, assertEqual, linear, pose3d, rig3d, part3d, to, type Pose3D, type SceneClock, type Material3D, type Solid3D, type Stage } from 'vizmatic/stage'
import { layer } from 'vizmatic/stage'
import { film3d, C, TAU, Node, blow, caps, clamp, dots, dynamic, ease, easeIn, easeOut, faces, hash, haze, heart, heartBold, lerp, linearGradient, mix, motes, noise, part, plain, polyPath, power, radialGradient, rays, rect, sheet, sky, spark, strokes, vignette, voice, type Vec, type Vec3 } from '../kit'
import { PLATES, clouds, dune, duneMesh, fast, fbm, frameOf, grass, horizon, path, pixels, project, puffs, sandTexture, shadowOf, skyPicture, toward, type Cam, type Frame, type SandState } from './shore'
import { SPRUCE, fist, glider, kite1899 } from './wright'

const { sheet: skin, tube } = mesh3d

const DETAIL = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env['SOLID_DETAIL'] ?? 2)
const lazy = <T>(make: () => T) => { let made: T | undefined; return () => (made ??= make()) }
const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
/** A place of a machine in the world. */
const placed = (m: Pose3D, q: Vec3): Vec3 => [m[0] * q[0] + m[1] * q[1] + m[2] * q[2] + m[3], m[4] * q[0] + m[5] * q[1] + m[6] * q[2] + m[7], m[8] * q[0] + m[9] * q[1] + m[10] * q[2] + m[11]]
const smoothstepTo = (t: number, a: number, b: number) => part(t, a, b)
const scatter = (count: number, seed: number, x0: number, x1: number, y0: number, y1: number): [number, number, number][] => Array.from({ length: count }, (_, i) => { const px = lerp(x0, x1, hash(i * 3.1 + seed)), py = lerp(y0, y1, hash(i * 5.7 + seed + 1) ** 1.3); return Array.from({ length: 9 }, (_, j) => [px + (hash(i * 9 + j) - 0.5) * 5, py + (hash(i * 9 + j + 0.5) - 0.5) * 3, 0.32 + 0.36 * hash(i * 9 + j + seed)] as [number, number, number]) }).flat()

export function beach(s: Stage, c: SceneClock): void {
    const T = { kite: c.beats[4]!.start, k: c.cue('a kite').start, g: c.cue('Then a glider').start, b: c.cue('Then a beach').start, wind: c.cue("where the wind is").start, bad: c.beats[5]!.start, lift: c.cue("The wings don't lift").start, drop: c.cue('The glider drops').start, sand: c.cue('into the sand').end, said: c.cue('In nineteen oh one').start, not: c.cue('not within a thousand').start, then: c.beats[6]!.start }
    const CUT = { kite: T.kite - 0.12, g: T.g - 0.06, b: T.b - 0.06, bad: T.bad + 0.12, end: T.said + 0.62 }
    const shot = (t: number) => (t < CUT.kite || t > CUT.end ? 0 : t < CUT.g ? 1 : t < CUT.b ? 2 : t < CUT.bad ? 3 : 4)
    const gloomOf = (t: number) => part(t, T.bad + 0.1, T.drop + 0.4)
    const HIT = T.sand - 0.04

    // ── The light ──
    const SUN: Vec3 = [-0.62, 0.66, 0.46], LOW: Vec3 = [-0.86, 0.36, 0.34], NOON: Vec3 = [0.5, 0.35, 0.8]
    const day = lazy(() => clouds({ seed: 2, cover: 0.575, soft: 0.15, size: 0.8, stretch: 1.2, sun: SUN, lit: [255, 246, 232], shade: [142, 154, 184], rim: [90, 70, 40] }))
    const summer = lazy(() => clouds({ seed: 9, cover: 0.575, soft: 0.12, size: 1.3, sun: NOON, lit: [255, 252, 246], shade: [150, 168, 200], rim: [40, 40, 30] }))
    const storm = lazy(() => clouds({ seed: 6, cover: 0.36, soft: 0.34, size: 0.55, stretch: 1.4, sun: SUN, lit: [158, 158, 164], shade: [44, 49, 62], rim: [50, 46, 40], thick: 1.4 }))

    // ── The kite, over a field in Dayton ──
    const kite = kite1899(), hands = { left: fist(false), right: fist(true) }
    // The gusts, and what the hands do: they tilt the sticks in opposite ways, and the wings twist with them.
    const tilt = path<number>([[T.kite - 1, 0], [T.kite + 0.25, -0.05], [T.k + 0.15, 0.36], [T.k + 0.62, 0.3], [T.k + 1.05, -0.34], [T.g, -0.36], [T.g + 0.5, -0.2]])
    const kiteAt = (t: number): Pose3D => {
        const u = t - T.kite, late = tilt(t - 0.16), bank = path<number>([[T.kite - 1, 0.02], [T.k + 0.1, 0.02], [T.k + 0.8, -0.26], [T.k + 1.0, -0.24], [T.g + 0.35, 0.14], [T.g + 1, 0.1]])(t - 0.05)
        void late
        return pose3d({ at: [0.3 + 0.3 * Math.sin(u * 1.3) - bank * 1.6, 9.5 + 0.18 * Math.sin(u * 2.3), 3.55 + 0.14 * Math.sin(u * 1.9 + 1) + 0.15 * part(t, T.kite, T.g)], turn: [0.11 + 0.05 * Math.sin(u * 2.6), bank, Math.PI + 0.36 + bank * 0.35] })
    }
    const kiteCam = (t: number): Cam => { const u = t - T.kite; return { eye: [0, 0, 1.9 + 0.015 * Math.sin(u * 3)], target: [0, 10, 3.5], lens: lerp(1480, 1560, part(t, T.kite, T.g)), center: [0, 0], roll: 0.006 * Math.sin(u * 2) } }
    const STICKS = [[-1.02, 2.5, 1.5], [-0.3, 2.4, 1.42]] as const
    const armPose = (i: number, t: number) => { const m = stickPose(i, t), a = tilt(t) * (i === 0 ? 1 : -1) * 0.3, out = pose3d({ turn: [a + 0.1, 0, i === 0 ? -0.16 : 0.1], scale: 3 }) as unknown as number[]; out[3] = m[3]; out[7] = m[7]; out[11] = m[11]; return out as unknown as Pose3D }
    const stickPose = (i: number, t: number): Pose3D => { const p = STICKS[i]!, a = tilt(t) * (i === 0 ? 1 : -1) * 0.95, jig = 0.012 * Math.sin(t * 7 + i * 2); return pose3d({ at: [p[0] + jig, p[1] - a * 0.14, p[2] + 0.014 * Math.sin(t * 5 + i)], turn: [a + 0.16, 0, i === 0 ? -0.16 : 0.1], scale: 3 }) }
    const kiteScene = film3d({ ...still(kiteCam), sun: { from: NOON, color: '#fff3da', strength: 2.5 }, sky: { top: '#9ebdf0', horizon: '#dfe8f4', ground: '#a3a48a', strength: 0.6 }, exposure: 0.86, detail: DETAIL })
    const kiteRig = rig3d([kite.solid], (t) => { kite.move({ warp: tilt(t - 0.05) * 0.95, breathe: 0.05 + 0.02 * Math.sin(t * 9), time: t }); return kiteAt(t) })
    kiteRig.visible = (t) => shot(t) === 1
    kiteScene.add(kiteRig)
    const handScene = film3d({ ...still(kiteCam), sun: { from: NOON, color: '#fff0d2', strength: 2.3 }, sky: { top: '#9ebdf0', horizon: '#dfe8f4', ground: '#a3a48a', strength: 0.5 }, exposure: 0.74, detail: DETAIL })
    ;[hands.left, hands.right].forEach((h, i) => {
        // The wrist bends: the hand turns with the stick, and the arm less.
        const r = rig3d([rig3d([h.hand, part3d(tube([[0, 0, -0.17], [0, 0, 0], [0, 0, 0.17]], 0.0095, { sides: 12 }), SPRUCE)], (t) => stickPose(i, t)), rig3d([h.arm], (t) => armPose(i, t))])
        r.visible = (t) => shot(t) === 1
        handScene.add(r)
    })

    // ── The gliders, over the dunes of Kitty Hawk ──
    const first = glider(1900, { shirt: true, cap: true }), second = glider(1901, { cap: true })
    const firstAt = (t: number): Pose3D => { const u = t - T.g; return pose3d({ at: [4.0 - 2.05 * u, 3.0 - 1.75 * u, dune(2.9, 2.2) + 3.3 - 0.42 * u + 0.14 * Math.sin(u * 2.6)], turn: [0.06 + 0.06 * Math.sin(u * 2.4 + 1.2), 0.1 - 0.16 * Math.sin(u * 2.1 + 0.3), 2.42 + 0.07 * Math.sin(u * 1.6)] }) }
    const firstCam = (t: number): Cam => { const u = t - T.g; return { eye: [-0.6 - 0.35 * u, -8.8, dune(-0.6, -8.6) + 1.5], target: [1.1 - 0.75 * u, 2, dune(2.9, 2.2) + 2.75 + 0.1 * u], lens: 1420, roll: 0.012 * Math.sin(u * 2) } }
    const secondAt = (t: number): Pose3D => {
        const u = t - T.b, x = 7.6 - 1.75 * u + 0.05 * u * u, y = 4.6 - 1.15 * u
        return pose3d({ at: [x, y, dune(1, -14) + 4.5 - 0.3 * u + 0.3 * Math.sin(u * 1.35 + 0.6)], turn: [0.05 + 0.075 * Math.sin(u * 1.35 + 1.6), 0.02 + 0.1 * Math.sin(u * 1.05 + 0.4), 2.3 + 0.1 * Math.sin(u * 0.8)] })
    }
    const secondCam = (t: number): Cam => { const u = t - T.b, g = ease(u / 5); return { eye: [lerp(2.2, 0.4, g), lerp(-14.6, -12.4, g), dune(1, -14) + lerp(3.6, 2.6, g)], target: [lerp(1.8, 0.8, g), 4, dune(1, -14) + lerp(3.2, 3.7, g)], lens: 1240, roll: 0.008 * Math.sin(u * 0.9) } }
    const GX = 1.5, GY = -0.6, ground = dune(GX, GY)
    const thirdAt = (t: number): Pose3D => {
        const u = t - T.bad, f = clamp((t - T.drop - 0.15) / (HIT - T.drop - 0.15)), d = easeIn(f, 2.1), stall = part(t, T.lift - 0.1, T.drop + 0.1), after = t - HIT
        const air: Vec3 = [GX + 3.0 - 2.3 * ease(u / 4.6) - 0.4 * stall, GY + 3.2 - 2.2 * ease(u / 4.6), ground + 5.35 - 0.24 * u - 1.0 * part(t, T.lift, T.drop + 0.2) + 0.18 * Math.sin(u * 2.2) * (1 - stall)]
        const down: Vec3 = [GX, GY, ground + 0.98]
        const at = mix3(air, down, d) as [number, number, number]
        let pitch = 0.06 + 0.07 * Math.sin(u * 2.2 + 1) * (1 - stall) + 0.33 * stall, bank = 0.09 * Math.sin(u * 1.7) + 0.06 * Math.sin(u * 3.1 + 1) * stall - 0.22 * d
        pitch = lerp(pitch, -0.82, smoothstepTo(f, 0.05, 0.85))
        if (after > 0) {
            // It stands on its nose, and then the tail comes down.
            const back = 1 - Math.exp(-after * 3.4) * Math.cos(after * 6.5)
            pitch = -0.82 + 0.5 * back - 0.16 * blow(t, HIT, 0.22)
            bank = -0.22 + 0.1 * back
            at[2] -= 0.5 * (1 - Math.exp(-after * 4)); at[0] -= 0.5 * (1 - Math.exp(-after * 3)); at[1] -= 0.42 * (1 - Math.exp(-after * 3))
        }
        return pose3d({ at, turn: [pitch, bank, 2.36 + 0.08 * Math.sin(u * 0.9) + 0.16 * d] })
    }
    const thirdCam = (t: number): Cam => { const u = t - T.bad, jolt = blow(t, HIT, 0.5), fall = part(t, T.drop + 0.2, HIT + 0.1); return { eye: [-1.2 + 0.1 * u + Math.sin(t * 71) * 0.07 * jolt, -9.6 + 0.12 * u, dune(-1.2, -9.6) + 1.35 + Math.cos(t * 83) * 0.06 * jolt], target: [1.3 - 0.4 * ease(u / 4) + Math.sin(t * 77) * 0.06 * jolt, 0.5, lerp(ground + 3.5, ground + 1.75, fall) + Math.cos(t * 69) * 0.05 * jolt], lens: 1330, roll: 0.01 * Math.sin(u) + 0.02 * jolt * Math.sin(t * 60) } }
    const camOf = (t: number): Cam => { const k = shot(t); return k === 2 ? firstCam(t) : k === 4 ? thirdCam(t) : k === 3 ? secondCam(t) : kiteCam(t) }
    const poseOf = (t: number): Pose3D => (shot(t) === 2 ? firstAt(t) : shot(t) === 3 ? secondAt(t) : thirdAt(t))
    function still(cam: (t: number) => Cam) { return { eye: (t: number) => cam(t).eye, target: (t: number) => cam(t).target, lens: (t: number) => cam(t).lens, roll: (t: number) => cam(t).roll ?? 0, center: (t: number) => cam(t).center ?? ([0, 0] as Vec) } }

    const lightAt = (t: number) => { const g = gloomOf(t); return { sun: { from: SUN, color: mix('#ffe2b4', '#c9ced8', g), strength: lerp(3.3, 1.5, g) }, sky: { top: mix('#9db8ea', '#6f7684', g), horizon: mix('#ffd9b0', '#8d8c8c', g), ground: mix('#c99d6c', '#6d655c', g), strength: lerp(0.62, 0.62, g) } } }
    const state: SandState = { eye: [0, 0, 2], lens: 1300, sun: LOW, shadow: null, shade: [0.42, 0.45, 0.54], time: 0 }
    const sand: Material3D = { color: '#c9a583', rough: 0.96, shadow: false, texture: sandTexture(state) }
    const sea: Material3D = {
        color: '#ffffff', rough: 1, shadow: false,
        texture: (u, v, time) => {
            if (state.time !== time) state.sync?.(time)
            const X = (u - 0.5) * 9000 * (0.06 + v), Y = 118 + 5200 * v * v, far = Math.hypot(X - state.eye[0], Y - state.eye[1]), face = Math.pow(clamp(((X - state.eye[0]) * SUN[0] + (Y - state.eye[1]) * SUN[1]) / far / 0.905), 26)
            const wave = fast(X * 0.035 + state.time * 0.3, Y * 0.12 - state.time * 0.5) * 0.6 + fast(X * 0.12, Y * 0.4 - state.time * 1.1) * 0.4, shore = Y - 121
            const roll = shore * 0.1 - state.time * 0.35 + fast(X * 0.012, 4) * 3, foam = shore < 90 ? smooth((Math.sin(roll * TAU / 2.2) * 0.5 + 0.5) * 1.25 + (fast(X * 0.09, shore * 0.22 - state.time * 0.4) - 0.5) * 0.9 - 0.78) * (1 - shore / 90) : 0
            const g = face * (0.2 + 1.4 * Math.max(0, wave - 0.42)), k = 0.8 + 0.45 * wave
            return [0.13 * k + foam * 0.6 + g * 0.9, 0.25 * k + foam * 0.6 + g * 0.72, 0.34 * k + foam * 0.58 + g * 0.46]
        },
    }
    const smooth = (v: number) => { const q = clamp(v * 2.2); return q * q * (3 - 2 * q) }
    const land = film3d({
        ...still(camOf), sun: (t) => ({ ...lightAt(t).sun, from: LOW, strength: lerp(3.3, 1.5, gloomOf(t)) }), sky: (t) => ({ ...lightAt(t).sky, strength: lerp(0.4, 0.5, gloomOf(t)) }), exposure: (t) => lerp(0.62, 0.78, gloomOf(t)), detail: Math.max(0.5, DETAIL / 2), corners: 0,
        fog: (t) => ({ color: mix('#f0c8a4', '#6f7076', gloomOf(t)), from: 110, to: 3600 }),
    })
    const mesh = [lazy(() => duneMesh(-0.6, -8.6, 1.5, dune(-0.6, -8.6) + 1.5)), lazy(() => duneMesh(1.2, -14.4, 1.52, dune(1, -14) + 3)), lazy(() => duneMesh(-1.0, -9.6, 1.35, dune(-1.2, -9.6) + 1.35))]
    const water = skin((u, v): Vec3 => [(u - 0.5) * 9000 * (0.06 + v), 118 + 5200 * v * v, -0.75], 24, 40)
    // The sand reads this moment when its pixels are made, and by then the film can be at another one.
    state.sync = (t) => {
        const cam = camOf(t), m = poseOf(t)
        state.eye = cam.eye; state.lens = cam.lens; state.time = t
        state.shadow = shadowOf(shot(t) === 2 ? PLATES.g1900 : PLATES.g1901, m, SUN)
        const g = gloomOf(t)
        state.shade = [lerp(0.4, 0.72, g), lerp(0.43, 0.73, g), lerp(0.52, 0.76, g)]
    }
    const before = (t: number): Pose3D => { state.sync!(t); return pose3d({}) }
    ;[2, 3, 4].forEach((k, i) => { let part0: ReturnType<typeof part3d> | null = null; const holder = rig3d([], (t) => { if (!part0) { part0 = part3d(mesh[i]!(), sand); holder.add(part0) } return before(t) }); holder.visible = (t) => shot(t) === k; land.add(holder) })
    const waves = part3d(water, sea)
    waves.visible = (t) => shot(t) > 1
    land.add(waves)

    const air = (model: typeof second, k: (t: number) => boolean, move: (t: number) => Parameters<typeof second.move>[0]): Solid3D => {
        const scene = film3d({ ...still(camOf), sun: (t) => lightAt(t).sun, sky: (t) => lightAt(t).sky, exposure: (t) => lerp(0.84, 0.86, gloomOf(t)), detail: DETAIL, soft: 0.02 })
        const r = rig3d([model.solid], (t) => { model.move(move(t)); return poseOf(t) })
        r.visible = k
        scene.add(r)
        return scene
    }
    const gust = (t: number) => 0.6 + 0.4 * Math.sin(t * 1.9) * Math.sin(t * 0.83 + 1)
    const firstScene = air(first, (t) => shot(t) === 2, (t) => ({ warp: 0.07 * Math.sin((t - T.g) * 2.2 + 2.2), bend: 0.12 + 0.02 * Math.sin(t * 8), pitch: 0.05 + 0.1 * Math.sin((t - T.g) * 2.1 + 2.4), time: t }))
    const secondScene = air(second, (t) => shot(t) >= 3, (t) => {
        const u = t - T.b, hit = t > HIT, after = Math.max(0, t - HIT), stall = part(t, T.lift - 0.1, T.drop)
        return { warp: shot(t) === 3 ? 0.06 * Math.sin(u * 1.05 + 2.4) : 0.07 * Math.sin(t * 2.6) * (1 - part(t, T.drop, HIT)) + 0.16 * (hit ? Math.exp(-after * 3) * Math.cos(after * 15) : 0), bend: 0.14 - 0.09 * stall + 0.015 * Math.sin(t * 9) - (hit ? 0.16 + 0.22 * Math.exp(-after * 4) * Math.cos(after * 17) : 0), pitch: shot(t) === 3 ? 0.04 + 0.1 * Math.sin(u * 1.35 + 2.6) : lerp(0.3 * stall + 0.04, -0.35, part(t, T.drop, HIT)) + (hit ? 0.95 * (1 - Math.exp(-after * 22)) : 0), slide: hit ? 0.42 * (1 - Math.exp(-after * 9)) : 0, flutter: 1 + 2.2 * stall * (hit ? 0 : 1), time: t }
    })

    // The rudder in front breaks: its ribs fly.
    const tip = placed(thirdAt(HIT - 0.001), [0, 1.5, 0.42]), FROM: Vec3 = [tip[0], tip[1], dune(tip[0], tip[1]) + 0.12]
    Array.from({ length: 11 }, (_, i) => {
        const long = 0.2 + 0.5 * hash(i + 1.2), v: Vec3 = [(-0.75 + (hash(i) - 0.5) * 2.2) * 2.6, (-0.45 + (hash(i + 0.3) - 0.5) * 1.5) * 2.0, 2.2 + 3.4 * hash(i + 0.6)]
        const rib = part3d(tube([[-long / 2, 0, 0], [0, 0.01, 0], [long / 2, 0, 0]], 0.011, { sides: 6, flat: 0.6 }), SPRUCE, (t) => { const a = Math.max(0, t - HIT), x = FROM[0] + v[0] * a, y = FROM[1] + v[1] * a; return pose3d({ at: [x, y, Math.max(dune(x, y) + 0.02, FROM[2] + v[2] * a - 4.9 * a * a)], turn: [a * (3 + 9 * hash(i + 0.1)), a * (4 + 8 * hash(i + 0.2)), i * 1.3 + a * 4] }) })
        rib.visible = (t) => t > HIT && shot(t) === 4
        secondScene.add(rib)
    })

    // ── What is painted: skies, clouds, grass, and the sand in the air ──
    const tufts = (list: [number, number, number][]) => list
    const TUFTS: Record<number, [number, number, number][]> = {
        2: tufts([[-5.4, -3.4, 0.8], [-4.6, -2.6, 0.7], [-6.6, 0.4, 0.9], [4.6, -4.0, 0.75], [5.6, -2.4, 0.85], [8.6, 3, 0.9], [-9, 6, 1], ...scatter(22, 3, -60, 60, 10, 90)]),
        3: tufts([[-6.2, -8.4, 0.95], [-5.4, -7.8, 0.8], [-7.6, -6.4, 0.9], [-4.4, -9.2, 0.7], [8.6, -7.2, 0.9], [9.6, -5.6, 1.0], [7.4, -8.8, 0.75], [-12, 2, 1], [13, 4, 1], ...scatter(26, 5, -80, 80, 8, 98)]),
        4: tufts([[-5.0, -4.6, 0.8], [-5.8, -3.2, 0.9], [6.4, -3.2, 0.85], [7.4, -1.4, 0.9], ...scatter(22, 8, -60, 60, 8, 90)]),
    }
    s.add(dynamic((t) => {
        const k = shot(t)
        if (k === 0) return []
        const cam = camOf(t), f = frameOf(cam), hy = horizon(f, 0), g = gloomOf(t), out: Node[] = []
        const at = (y: number, color: string): [number, string] => [clamp((hy + y + 620) / 1240), color]
        if (k === 1) {
            out.push(sky([[0, '#1f55ae'], at(-520, '#3c7acb'), at(-180, '#86b5e6'), at(0, '#dcebf6'), [1, '#dcebf6']]), skyPicture(f, summer(), (t - T.kite) * 0.0008 + 0.012, 1, hy + 20, 1000, [-640, -400, 620, 300]))
            // A field and the trees at its edge. They are far from the hands, so they are soft.
            const line = (base: number, tall: number, step: number, seed: number): Vec[] => [[-1080, hy + 60], ...Array.from({ length: 289 }, (_, i) => { const x = -1080 + i * 7.5, crown = Math.abs(Math.sin(x * step * 7 + fast(x * step * 2, seed) * 6)); return [x, hy + base - tall * (0.2 + 0.75 * fbm(x * step + seed, seed * 3.3, 4) + 0.16 * crown + 0.1 * fast(x * 0.16, seed))] as Vec }), [1080, hy + 60]]
            out.push(layer(new Node(polyPath(line(10, 70, 0.008, 3), true)).fill(linearGradient([0, hy - 60], [0, hy + 20], [[0, '#8aa6b0'], [1, '#b3c6c0']]), 0.95), new Node(polyPath(line(16, 84, 0.012, 8), true)).fill(linearGradient([0, hy - 64], [0, hy + 20], [[0, '#4c6b4b'], [0.6, '#64835a'], [1, '#86986a']]))).blur(3.5))
            out.push(layer(new Node(polyPath([[-1100, hy + 4], [1100, hy + 4], [1100, 720], [-1100, 720]], true)).fill(linearGradient([0, hy], [0, 560], [[0, '#bcbf86'], [0.2, '#a3ab66'], [0.55, '#7f8c46'], [1, '#3f4d22']])), ...[0, 1, 2].map((m) => strokes(Array.from({ length: 150 }, (_, i) => { const n = i + m * 400, d = hash(n + 3), y = lerp(hy + 8, 560, d * d), x = hash(n + 0.5) * 2160 - 1080, h = (10 + 74 * d) * (0.6 + 0.6 * hash(n + 0.7)), b = h * (0.3 + 0.2 * Math.sin(t * 3.4 + x * 0.008)); return Array.from({ length: 5 }, (_, j) => { const u = j / 4; return [x + b * u * u, y - h * u] as Vec }) }), ['#d3d894', '#5c6a2e', '#8f9b4c'][m]!, [2.4, 3, 3.4][m]!, 0.5))).blur(2.6))
            return out
        }
        out.push(sky([[0, mix('#1d4c9e', '#1d2330', g)], at(-430, mix('#3f78c4', '#333a48', g)), at(-190, mix('#87aede', '#565a63', g)), at(-60, mix('#f0c9a6', '#8b8375', g)), at(0, mix('#ffd9a8', '#b3a084', g)), [1, mix('#ffd9a8', '#b3a084', g)]]))
        const sp = toward(f, [SUN[0], SUN[1], 0.27])
        if (sp) out.push(haze(sp.x, sp.y, 1000, mix('#ffc98a', '#8a8a90', g) + '77', 1 - 0.5 * g), haze(sp.x, sp.y, 260, '#fff3da', 1 - g))
        out.push(skyPicture(f, day(), (t - T.b) * 0.0012, 1 - g, hy + 30, 1000, k === 4 ? null : [-420, -340, 900, 330]))
        if (g > 0.01) out.push(skyPicture(f, storm(), (t - T.drop) * 0.0018, g * 0.95, hy + 30))
        return out
    }))
    s.add(land)
    s.add(dynamic((t) => {
        const k = shot(t)
        if (k < 2) return []
        const f = frameOf(camOf(t)), g = gloomOf(t), out: Node[] = [], list = TUFTS[k]!, m = placed(poseOf(t), [0, 0, 0])
        // What grows behind the machine.
        const back = grass(f, list.filter((q) => q[1] > m[1]), t, gust(t))
        out.push(strokes(back.far, mix('#6b6636', '#3f3e36', g), 1.0, 0.72), strokes(back.near, mix('#8f8648', '#474536', g), 2.4, 0.9))
        out.push(...sandInAir(f, t, g, k, false))
        return out
    }))
    s.add(kiteScene)
    // The four lines: from the ends of the sticks to the corners of the kite. A loose line hangs.
    s.add(dynamic((t) => {
        if (shot(t) !== 1) return []
        const f = frameOf(kiteCam(t)), m = kiteAt(t), lines: Vec[][] = []
        for (const i of [0, 1]) for (const upper of [true, false]) {
            const b = project(f, placed(stickPose(i, t), [0, 0, upper ? 0.165 : -0.165])), q = project(f, placed(m, kite.corner(i === 0, upper)))
            if (!b || !q) continue
            const slack = 10 + 46 * Math.max(0, tilt(t) * (i === 0 ? 1 : -1) * (upper ? 1 : -1))
            lines.push(Array.from({ length: 25 }, (_, j) => { const u = j / 24; return [lerp(b.x, q.x, u), lerp(b.y, q.y, u) + Math.sin(Math.PI * Math.pow(u, 0.8)) * slack + Math.sin(u * 22 - t * 13 + i) * 1.3 * Math.sin(Math.PI * u)] as Vec }))
        }
        return [strokes(lines, '#3c3a38', 3.6, 0.5), strokes(lines, '#fff6e2', 1.7, 1)]
    }))
    // The eye is on the kite, so the hands are a little soft.
    s.add(layer(handScene).blur(1.7))
    s.add(firstScene)
    s.add(secondScene)
    const sandInAir = (f: Frame, t: number, g: number, k: number, front: boolean): Node[] => {
        const list: Vec[][] = [], thin: Vec[][] = [], strength = 0.55 + 0.45 * gust(t)
        for (let i = 0; i < 260; i++) {
            const n = i + (front ? 700 : 0) + k * 1300, v = 7 + 5 * hash(n + 2), x = ((hash(n) * 60 + t * v) % 60) - 30, y = front ? -9 + hash(n + 1) * 9 : 1 + hash(n + 1) * 44, z = dune(x, y) + 0.04 + hash(n + 3) ** 2 * (front ? 0.5 : 0.9), p = project(f, [x, y, z]), q = project(f, [x + 0.35 + hash(n + 4) * 0.5, y, z - 0.01])
            if (p && q && p.depth > 1.4 && Math.abs(p.x) < 1100) (p.depth < 9 ? list : thin).push([[p.x, p.y], [q.x, q.y]])
        }
        const color = mix('#ffe9c6', '#b9b2a6', g)
        return [strokes(thin, color, 1.3, 0.26 * strength), strokes(list, color, 2, (front ? 0.2 : 0.3) * strength)]
    }
    // The crash throws the sand of the dune at the viewer: a sheet of grains, clods that fly in arcs, and dust that stays.
    const dusts = lazy(() => [puffs(6, [240, 208, 160], [168, 130, 88], 0.7), puffs(6, [206, 186, 158], [122, 106, 90], 0.7)])
    const GRAINS = Array.from({ length: 1500 }, (_, i) => { const a = -0.7 + (hash(i) + hash(i + 0.33) + hash(i + 0.71) - 1.5) * 2.1, v = 2.0 + 9 * Math.pow(hash(i + 0.2), 1.9), e = 0.22 + 0.85 * hash(i + 0.4) ** 1.2; return { x: Math.sin(a) * v * Math.cos(e), y: -Math.cos(a) * v * Math.cos(e), z: Math.sin(e) * v, r: 0.4 + hash(i + 0.6) ** 3 * 2.6, o: hash(i + 0.8), px: (hash(i + 0.9) - 0.5) * 2.2, wait: hash(i + 0.15) * 0.16 } })
    s.add(dynamic((t) => {
        const k = shot(t)
        if (k === 0) return []
        const out: Node[] = []
        if (k > 1) {
            const f = frameOf(camOf(t)), g = gloomOf(t), list = TUFTS[k]!, m = placed(poseOf(t), [0, 0, 0]), front = grass(f, list.filter((q) => q[1] <= m[1]), t, gust(t))
            out.push(strokes(front.far, mix('#6b6636', '#3f3e36', g), 1.2, 0.75), strokes(front.near, mix('#6f6a36', '#35342a', g), 3.2, 0.9), strokes(front.near.map((l) => l.map(([x, y]) => [x - 1, y] as Vec)), mix('#d8c98a', '#807b6a', g), 1.3, 0.75))
            out.push(...sandInAir(f, t, g, k, true))
            // A spark in the chest of the man who lies there.
            const me = project(f, placed(poseOf(t), [0, k === 2 ? -0.18 : -0.25, 0.32]))
            if (me && t < HIT) out.push(...spark(me.x, me.y, clamp(me.scale * 0.03, 2, 6), t, 0.6))
            const age = t - HIT
            if (age > 0) {
                const nose: Vec3 = FROM, sandTone = mix('#f0d0a0', '#c9b79c', g * 0.6), darkTone = mix('#b08a5a', '#6f6353', g * 0.7)
                const fine: [number, number, number][] = [], clods: [number, number, number][] = [], tails: Vec[][] = []
                for (const q of GRAINS) {
                    const a = age - q.wait
                    if (a <= 0) continue
                    const drag = (1 - Math.exp(-1.5 * a)) / 1.5, at = (s1: number): Vec3 => { const d = s1 === a ? drag : (1 - Math.exp(-1.5 * s1)) / 1.5; return [nose[0] + q.px + q.x * d, nose[1] + q.y * d, nose[2] + q.z * d - 4.6 * s1 * s1] }
                    const p = at(a), low = dune(p[0], p[1])
                    if (p[2] < low) continue
                    const v = project(f, p), w = project(f, at(Math.max(0.001, a - 0.028)))
                    if (!v || v.depth < 0.5) continue
                    if (q.r > 1.15) clods.push([v.x, v.y, q.r * v.scale * 0.0062]); else fine.push([v.x, v.y, 0.7 + q.r * v.scale * 0.0035])
                    if (w && q.r > 0.8) tails.push([[w.x, w.y], [v.x, v.y]])
                }
                const c0 = project(f, nose)
                if (c0) {
                    // Dust: it comes fast, it rolls, and the wind takes it to the right.
                    const list = Array.from({ length: 46 }, (_, i) => {
                        const a = age - hash(i + 4) * 0.2, spread = a <= 0 ? 0 : 1 - Math.exp(-a * (2.4 + 2.2 * hash(i + 2))), way0 = (hash(i) - 0.62) * 2.4, r = (0.55 + 1.2 * hash(i + 3)) * (0.35 + 1.05 * spread + 0.16 * Math.max(0, a)) * c0.scale
                        return { i, a, r, x: c0.x + (way0 * 2.6 * spread + a * 0.5) * c0.scale, y: c0.y + (0.12 - 2.3 * Math.pow(hash(i + 1), 1.7) * spread * (1 - 0.3 * way0 * way0)) * c0.scale, d: hash(i + 1) }
                    }).filter((q) => q.a > 0).sort((p, q) => q.d - p.d)
                    const kit = dusts()[Math.min(1, Math.round(g))]!
                    for (const q of list) { const b = kit[q.i % 6]!; out.push(pixels(b.w, b.h, b.data, q.x - q.r, q.y - q.r * 0.72, q.r * 2, q.r * 1.15, 0.7 * Math.exp(-q.a * 1.5) * Math.min(1, q.a / 0.06), q.i % 2 === 1)) }
                    out.push(strokes(tails, sandTone, 1.4, 0.4 * Math.exp(-age * 1.6)), dots(fine, 0.8, sandTone, 0.6), dots(clods, 0.75, darkTone, 0.8))
                }
                out.push(sheet('#fff2da', 0.22 * blow(t, HIT, 0.16)))
            }
            out.push(sheet('#05060b', 0.1 * g))
            // Behind the title the sky is a little deeper.
            out.push(new Node(polyPath([[-1060, -640], [1060, -640], [1060, 640], [-1060, 640]], true)).fill(radialGradient([-760, -420], 900, [[0, mix('#0a2350', '#05070c', g) + 'a8'], [0.55, mix('#0a2350', '#05070c', g) + '40'], [1, mix('#0a2350', '#05070c', g) + '00']]), k === 4 ? 0 : 1))
        } else out.push(new Node(polyPath([[-1060, -640], [1060, -640], [1060, 640], [-1060, 640]], true)).fill(radialGradient([-760, -420], 900, [[0, '#0d2f6aa0'], [0.55, '#0d2f6a40'], [1, '#0d2f6a00']])))
        out.push(vignette(0.55 + 0.3 * gloomOf(t)))
        // From the desk to the field the picture goes through black. A cut is short of light for a moment.
        out.push(sheet('#04060d', 1 - part(t, CUT.kite, CUT.kite + 0.4)))
        for (const at of [CUT.g, CUT.b, CUT.bad]) out.push(sheet('#fff6e4', 0.5 * Math.max(0, 1 - Math.abs(t - at) / 0.07)))
        return out
    }))
    s.add(dynamic((t) => { const a = part(t, T.kite - 0.4, CUT.kite) * (t < CUT.kite ? 1 : 0); return a < 0.01 ? [] : [sheet('#04060d', a)] }))
    const levels = [['Level 2', 'a kite', 'a kite'], ['Level 3', 'a glider', 'Then a glider'], ['Level 4', 'a beach with wind', 'Then a beach']] as const
    levels.forEach(([tag, words, phrase], i) => {
        const pair = [caps(tag, -886, -428, 34, '#ffdb9c', 'left'), heartBold(words, -892, -326, 136, C.ink, 'left')]
        c.show(phrase, pair, { lead: 0.15 })
        const next = levels[i + 1]
        if (next) c.hide(next[2], pair, { lead: 0.4, fade: 0.2 })
        else c.hide(5, pair, { lead: 0.2 })
    })
    const place = plain('Kitty Hawk, North Carolina', -886, -222, 44, '#eef4ff', 'left')
    c.show('hundreds of miles', place)
    c.hide(5, place, { lead: 0.2 })
    const words = voice('“Not within a thousand years\nwould man ever fly.”', 0, -30, 136, '#e9eefb')
    s.add(dynamic((t) => { const a = part(t, T.said - 0.1, T.said + 0.5) * (1 - part(t, T.then - 0.3, T.then + 0.2)); return a < 0.01 ? [] : [sheet('#03040a', a), haze(0, 520, 900, '#33406a44', a), ...motes(t, 46, 0.5 * a, '#aab8dd', [3, 15], 61), ...spark(0, 300, 4.5 + Math.sin(t * 2) * 0.6, t, a * 0.7, C.ember)] }))
    const when = caps('1901', 0, -250, 44, C.dim)
    c.show('In nineteen oh one', when, { lead: -0.15 })
    c.show('not within a thousand', words, { fade: 0.5 })
    const by = plain('Wilbur Wright, 1901, as Orville remembered it', 0, 190, 38, C.dim)
    c.show('would man ever fly', by, { lead: 0.3 })
    c.hide(6, [words, by, when], { fade: 0.3, lead: 0.35 })
    // The words come nearer, slowly.
    c.on('not within a thousand', () => s.play(to(words, (n) => n.scale(1.06), { duration: T.then - T.not - 0.6, ease: linear })), 0.1)
}

// ── The wind tunnel: the exact flow of an ideal fluid around a Joukowski wing ──

interface Wing { x: number; y: number; r: number; alpha: number }
/** The circle in the plane that the map z + 1/z turns into a wing. The circle goes through the point 1. */
const wingOf = (thick: number, camber: number, attack: number): Wing => ({ x: -thick, y: camber, r: Math.hypot(1 + thick, camber), alpha: attack })
const jou = (x: number, y: number): Vec => { const d = x * x + y * y; return [x + x / d, y - y / d] }
export function outline(w: Wing, n = 60): Vec[] { return Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return jou(w.x + w.r * Math.cos(a), w.y + w.r * Math.sin(a)) }) }
/** The speed of the flow in the plane of the circle, with the turn that leaves the sharp edge smoothly. */
function flow(w: Wing, x: number, y: number): Vec {
    const dx = x - w.x, dy = y - w.y, d = dx * dx + dy * dy, beta = Math.asin(w.y / w.r), gamma = 2 * w.r * Math.sin(w.alpha + beta)
    const ca = Math.cos(w.alpha), sa = Math.sin(w.alpha), k = w.r * w.r / (d * d)
    // conj(velocity) = e^{-ia} - r² e^{ia} / Z² + i gamma / Z
    const re2 = dx * dx - dy * dy, im2 = -2 * dx * dy
    const u = ca - k * (ca * re2 - sa * im2) + gamma * dy / d, v = -sa - k * (ca * im2 + sa * re2) + gamma * dx / d
    return [u, -v]
}
function trace(w: Wing, start: Vec, steps: number, h: number): Vec[] {
    let [x, y] = start
    const out: Vec[] = [jou(x, y)]
    for (let i = 0; i < steps; i++) {
        const a = flow(w, x, y), la = Math.hypot(...a) || 1, mx = x + a[0] / la * h / 2, my = y + a[1] / la * h / 2, b = flow(w, mx, my), lb = Math.hypot(...b) || 1
        x += b[0] / lb * h; y += b[1] / lb * h
        const d = Math.hypot(x - w.x, y - w.y)
        if (d < w.r) { x = w.x + (x - w.x) * w.r / d; y = w.y + (y - w.y) * w.r / d }
        out.push(jou(x, y))
    }
    return out
}
{ // No flow goes through the skin of the wing, and the flow leaves the sharp edge with no speed across it.
    const w = wingOf(0.1, 0.12, 0.12)
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, v = flow(w, w.x + w.r * Math.cos(a), w.y + w.r * Math.sin(a)); assertEqual(Math.abs(v[0] * Math.cos(a) + v[1] * Math.sin(a)) < 1e-9, true, 'the flow follows the skin of the wing') }
    assertEqual(Math.hypot(...flow(w, 1, 0)) < 1e-9, true, 'the flow stops at the sharp edge, in the plane of the circle')
}

export function tunnel(s: Stage, c: SceneClock): void {
    const T = { then: c.beats[6]!.start, box: c.cue('build a wind tunnel').start, test: c.cue('and test some').start, two: c.cue('two hundred wings').start, end: c.end }
    const COLS = 20, ROWS = 10
    const shapes = Array.from({ length: COLS * ROWS }, (_, i) => wingOf(0.02 + 0.16 * hash(i + 2), -0.02 + 0.2 * hash(i + 77), 0))
    const BEST = 113
    const CACHE = new Map<string, Vec[][]>()
    s.add(dynamic((t) => {
        const a = part(t, T.then - 0.1, T.then + 0.4)
        if (a < 0.01) return []
        const out: Node[] = [sky([[0, '#0a0f1f'], [0.55, '#141a33'], [1, '#0a0d18']], a), haze(0, 20, 1000, '#ffb04d38', a), ...motes(t, 40, 0.4 * a, '#ffe0b0', [40, 0], 11)]
        const rise = part(t, T.then - 0.1, T.then + 1.1), gone = part(t, T.box - 0.1, T.box + 0.5)
        out.push(...rays(0, 40, 10, 900, 40, t, 0.4 * rise * (1 - gone), C.spark, 0.8), ...spark(0, lerp(300, 40, rise), lerp(5, 18, rise), t, a * (1 - gone)))
        const grid = part(t, T.test - 0.1, T.test + 0.5), solo = a * (1 - grid)
        if (solo > 0.01) {
            // The box, with a fan at its left end.
            const box = part(t, T.box - 0.2, T.box + 0.6)
            out.push(rect(1360, 560, { radius: 10, fill: '#1c120a66', stroke: '#d9a866', width: 8 }).at(90, 20).opacity(solo * box), strokes([[[-590, -260], [-590, 300]], [[770, -260], [770, 300]]], '#8f6a3a', 4, solo * box))
            for (let k = 0; k < 4; k++) { const b = t * 26 + k * TAU / 4; out.push(new Node(polyPath([[-760, 20], [-760 + Math.cos(b) * 44 - 20, 20 + Math.sin(b) * 210], [-760 + Math.cos(b) * 44 + 24, 20 + Math.sin(b + 0.25) * 200]], true)).fill('#e9c58d', 0.75 * solo * box)) }
            out.push(dots([[-760, 20]], 22, '#fff0d0', solo * box))
            // The wing turns a little, and the flow follows.
            const attack = 0.1 + 0.12 * Math.sin((t - T.then) * 1.1), camber = 0.1 + 0.05 * Math.sin((t - T.then) * 0.8 + 1), w = wingOf(0.1, camber, attack), k = 190
            const P = ([x, y]: Vec): Vec => { const cs = Math.cos(attack), sn = Math.sin(attack); return [90 + (x * cs + y * sn) * k, 30 - (-x * sn + y * cs) * k] }
            const key = t.toFixed(4)
            let lines = CACHE.get(key)
            if (!lines) {
                lines = Array.from({ length: 23 }, (_, i) => { const far = -2.3 + i * 0.2 + 0.03, cs = Math.cos(attack), sn = Math.sin(attack), x = -3.5, y = far; return trace(w, [w.x + x * cs - y * sn, w.y + x * sn + y * cs], 150, 0.05) })
                CACHE.clear(); CACHE.set(key, lines)
            }
            const inside = lines.map((line) => line.map(P).filter(([x, y]) => x > -580 && x < 760 && y > -245 && y < 285))
            out.push(strokes(inside.filter((l) => l.length > 2), '#8fd4ff', 2.6, 0.5 * solo * box))
            // Smoke runs on the lines.
            const puffs: Vec[][] = []
            inside.forEach((line, i) => { for (let q = 0; q < 6; q++) { const at = Math.floor((((t * 0.62 + hash(i)) + q / 6) % 1) * (line.length - 8)); if (line.length > 12) puffs.push(line.slice(at, at + 7)) } })
            out.push(strokes(puffs, '#f2fbff', 4, 0.9 * solo * box))
            const skin = outline(w).map(P)
            out.push(new Node(polyPath(skin, true)).fill(linearGradient([-200, 0], [400, 0], [[0, '#fff1cf'], [0.5, C.spark], [1, '#a85f1c']]), solo * box).glow(16, C.spark))
        }
        if (grid > 0.01) {
            const done = clamp((t - T.test) / (T.two + 0.9 - T.test)) * COLS * ROWS, best = part(t, T.two + 0.6, T.two + 1.1)
            const cold: Vec[][] = [], lit: Vec[][] = []
            let bestShape: Vec[] = []
            shapes.forEach((w, i) => {
                const col = i % COLS, row = Math.floor(i / COLS), x = -836 + col * 88, y = -330 + row * 74
                const pts = outline(w, 26).map(([px, py]) => [x + px * 19.5, y - py * 19.5] as Vec)
                if (i === BEST) bestShape = pts
                ;(i < done ? lit : cold).push(pts)
            })
            out.push(faces(cold, '#33405f', 0.55 * grid), faces(lit, mix('#d9c39a', '#7f7a72', best * 0.6), 0.95 * grid))
            if (best > 0.01) { const col = BEST % COLS, row = Math.floor(BEST / COLS), x = -836 + col * 88, y = -330 + row * 74; out.push(haze(x, y, 260, '#ffb84dcc', best), faces([bestShape], C.hot, best).glow(18, C.spark), ...rays(x, y, 10, 420, 26, t, 0.45 * best, C.spark, 0.8)) }
        }
        out.push(vignette(0.75))
        return out
    }))
    const home = heartBold('And then?', -888, -376, 150, C.spark, 'left')
    c.showWords(home)
    c.hide('build a wind tunnel', home, { fade: 0.25, lead: 0.3 })
    s.add(dynamic((t) => {
        const a = part(t, T.test + 0.1, T.test + 0.5)
        if (a < 0.01) return []
        const n = Math.min(200, Math.round(clamp((t - T.test) / (T.two + 0.9 - T.test)) * 200))
        return [power(String(n), -886, 452, 104, C.spark, 'left').opacity(a), heart('wing shapes', -520, 456, 84, C.ink, 'left').opacity(a)]
    }))
}
