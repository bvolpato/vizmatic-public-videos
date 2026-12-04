import { Node, circle, group, hash, line, tex, type SceneFunction, type Vec } from 'vizmatic/stage'
import { C, beat, clamp, gleam, lens, lerp, light, math, mist, note, pinpoints, polar, rise, samples, say, shot, smooth, tau, threads, when, type Bead } from '../kit'
import { atomPower, exponent, lengths, ratePower, years } from '../model'

// The dust lanes and the star concentrations follow the same logarithmic spiral.
function galaxyTexture() {
    const width = 1024, data = new Uint8ClampedArray(width * width * 4)
    for (let i = 0; i < width * width; i++) {
        const x = (2 * (i % width) + 1) / width - 1, y = (2 * Math.floor(i / width) + 1) / width - 1
        const r = Math.hypot(x, y)
        if (r > 1) continue
        const phase = Math.atan2(y, x) - 4.2 * Math.log(r + 0.23)
        const [u, v] = polar(r, phase)
        const f = mist(u * 9 + 4.4, v * 9, 7) + 0.56 * mist(x * 19, y * 19, 5)
        const a = phase + f * 0.48
        const arms = 0.27 + Math.exp(-3.7 * Math.sin(a) ** 2) + 0.38 * Math.cos(2 * a + 0.6) ** 4
        const shadow = 1 - 0.84 * Math.exp(-20 * Math.sin(a + 0.4) ** 2)
        const dust = (0.38 + 2 * (0.47 + f) ** 2) * arms * shadow * smooth((1 - r) / 0.59)
        const core = 1.6 * Math.exp(-6.7 * r) * (0.48 + 0.6 * shadow)
        const cluster = Math.max(0, 0.23 + mist(x * 87, y * 87, 2))
        const glints = 0.55 * cluster ** 3 * (dust + core)
        const pink = clamp(f * 1.5 - 0.35)
        data[4 * i] = 222 * core + dust * (34 + 110 * pink) + 235 * glints
        data[4 * i + 1] = 162 * core + dust * 78 + 202 * glints
        data[4 * i + 2] = 128 * core + dust * 128 + 206 * glints
        data[4 * i + 3] = 255
    }
    // A filtered half-size level also enables Vizmatic's precise texture transforms during the zoom.
    const n = width / 2
    const half = { width: n, height: n, data: new Uint8ClampedArray(n * n * 4), shared: true }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        for (let channel = 0; channel < 4; channel++) {
            const a = 8 * (y * width + x) + channel, b = a + 4 * width
            half.data[4 * (y * n + x) + channel] = (data[a] + data[a + 4] + data[b] + data[b + 4]) / 4
        }
    }
    return { width, height: width, data, half, shared: true }
}
const disk = galaxyTexture()
const stars = Array.from({ length: 510 }, (_, i) => {
    const u = 0.055 + hash(i, 3) * 0.86
    const a = 4.2 * Math.log(0.23 + u) + (i % 2) * Math.PI + 1.47 * (hash(i, 19) - 0.5)
    return { u, a, size: 0.00092 + 0.003 * hash(i, 66) ** 5 }
})

function clockface(t: number, r: number, detail: boolean) {
    const marks: Vec[][] = []
    const n = detail ? 60 : 12
    for (let j = 0; j < n; j++) {
        const a = tau * j / n
        marks.push([polar(r * (detail && j % 5 ? 0.958 : 0.882), a), polar(0.986 * r, a)])
    }
    const tip = polar(r * 0.84, t)
    return group(
        circle(r, { stroke: C.ice, width: detail ? 3 : 1.55, opacity: 0.82 }),
        threads(marks, C.ice, detail ? 3.9 : 1.35, 0.9),
        line([0, 0], polar(r * 0.54, t / 12), { stroke: C.pearl, width: detail ? 7 : 1.9 }),
        line([0, 0], tip, { stroke: C.ice, width: detail ? 4.8 : 1.6 }),
        ...(detail ? [gleam(14, C.ice).at(tip), circle(r * 1.03, { stroke: C.blue, width: 1.6 })] : []),
    )
}

function galaxy(t: number, r: number, squash: number, roll: number, clock: number) {
    const spin = -0.086 * t
    const plate = new Node().set('image', { src: '', width: 2 * r, height: 2 * r, pixels: disk })
        .at(-r, -r).set('blend', 'screen')
    const plane = group(group(plate).rotate(spin, [0, 0])).scale([1, squash], [0, 0])
    // Project each star's center with the disk. Its light stays round even when we see the disk edge on.
    const lights: Bead[] = stars.map(({ u, a, size }) => {
        const [x, y] = polar(r * u, a + spin)
        return [x, y * squash, Math.hypot(1.2, r * size)]
    })
    const sky = group(...pinpoints(lights, C.ice)).opacity(0.79 * Math.sqrt(squash))
    const dial = clock > 0.02 ? [clockface(2.37 * t, r * 0.764, true).scale([1, squash], [0, 0]).opacity(clock)] : []
    return group(group(plane, sky, ...dial).rotate(roll, [0, 0]), gleam(0.036 * r))
}

// Perspective flight through a field with a clear corridor for the exponent.
function flight(t: number, r: number, expand: number) {
    const view = lens(r, 0.19 * Math.cos(t * 0.24), 0.08 * t)
    const lines: Vec[][] = [], bright: Bead[] = [], trail: Vec[][] = []
    for (let i = 0; i < 37; i++) {
        const a = i * tau / 37
        lines.push(samples(224, u => {
            const b = u * tau
            const radius = 1 + (0.112 + 0.076 * expand) * Math.cos(5 * b + a + 0.6 * t)
            return view(...polar(radius, b), 0.26 * Math.sin(4 * b + a))
        }))
    }
    for (let i = 0; i < 890; i++) {
        const z = (hash(i) + 0.2 * t) % 1
        const a = i * 2.39996
        const rad = lerp(0.93 + 0.2 * z, 0.69 / (1.01 - 0.79 * z), expand)
        const p = view(...polar(rad, a))
        bright.push([...p, (0.98 + hash(i, 8) * 2.5) * Math.sin(Math.PI * z) ** 0.48])
        if (expand > 0.02) trail.push([p, view(...polar(rad * (1 + expand * z * 0.13), a))])
    }
    return group(light(1.5 * r, C.violet, 0.15), threads(lines, C.violet, 1.5, 0.39),
        threads(trail, C.quantum, 1.45, 0.55), ...pinpoints(bright, C.quantum, false))
}

export const clocks: SceneFunction = (_s, c) => {
    const imagine = beat(c, 1), clock = when(c, 'a clock', 1), total = beat(c, 3)
    const power = beat(c, 4), strike = when(c, 'three', 4), estimate = beat(c, 5)
    const right = 499, left = -470
    shot(c, t => {
        const appear = rise(t, imagine, clock - imagine)
        const flat = rise(t, total, 2.38), pan = rise(t, imagine - 0.56, 3.07)
        const leave = rise(t, estimate - 0.21, 1.3)
        const tilt = lerp(0.38, 0.78, rise(t, -1.6, imagine + 1.9)) - 0.49 * flat
        const r = lerp(1140 - 332 * rise(t, -1.1, imagine + 1.92), 480, pan)
        const spin = lerp(-0.35, 0.06 * Math.cos(t * 0.4), flat)
        const nodes: Node[] = [galaxy(t, r, tilt, spin, rise(t, clock - 0.35, 0.51) * (1 - flat))]
        if (appear > 0 && flat < 0.98) {
            for (let i = 0; i < 12; i++) {
                const a = i * tau / 12 + 0.07 * t
                const q = polar(r * (0.96 + 0.17 * hash(i)), a)
                nodes.push(clockface(t * 3 + a, 23 + 21 * hash(i, 15), false)
                    .at(q[0], q[1] * 0.84).opacity(rise(t, clock + 0.12 * (i % 4)) * (1 - flat) * 0.76))
            }
        }
        return [group(...nodes).at(left * pan - leave * 680, -31 + flat * 247).opacity(1 - leave)]
    }, -3, estimate + 1.1)
    const clocks = [tex(`\\sim 10^{${atomPower}}`, { size: 94 }).at(right, -194),
        note('Imaginary clocks', 34, C.ice).at(right, -84)]
    const rateNote = tex(`10^{${ratePower}}\\ \\text{ticks per second}`, { size: 52 }).at(right, 32)
    const age = math(`for ${years / 1e9} billion years`, 44, C.ice).at(right, 136)
    c.show('observable', clocks)
    c.show('trillion', rateNote)
    c.show('Big Bang', age)
    c.hide('The total', [...clocks, rateNote, age])
    const count = [note('All the ticks', 34, C.ice).at(left, -281),
        say('About ' + lengths[0], 126).at(left, -147), note('Decimal digits', 32).at(left, -17)]
    c.show('a hundred', count, { beat: 3 })
    c.hide(5, count, { lead: 0.35 })

    const two = `2^{${exponent}}`
    shot(c, t => {
        const enter = rise(t, power - 0.53, 0.78)
        const zoom = rise(t, estimate + 0.07, 1.84)
        const hit = rise(t, strike, 0.65)
        const r = (297 + 71 * hit) * (0.93 + 0.07 * enter) + 526 * zoom
        const x = (1 - zoom) * 439
        return [flight(t, r, zoom).at(x, -21).opacity(enter),
            ...(hit > 0 && hit < 1 ? [circle(r * (1 + 0.62 * hit), { stroke: C.quantum, width: 5 })
                .at(x, -21).opacity(1 - hit)] : [])]
    }, power - 0.53)
    const powerText = tex(two, { size: 105, color: C.ink }).at(439, -100)
    const digits = math(lengths[1] + ' digits', 58, C.quantum).at(439, 75)
    c.show(4, powerText)
    c.show('three', digits, { beat: 4, lead: 0 })
    c.hide(5, [powerText, digits], { lead: 0 })
    const price = [
        note('CIRG estimate for this method', 32, C.quantum).at(0, -324),
        tex(`\\gg ${two}`, { size: 181 }).at(0, -105),
        note('Quantum operations', 41, C.quantum).at(0, 100),
        math('ML-KEM-512    ·    ML-DSA-44', 49).at(0, 244),
    ]
    c.show('estimate', price[0], { lead: -0.26 })
    c.show('even', [price[1], price[2]], { beat: 5 })
    c.show('smallest', price[3])
    c.swap(6, price, note('Earlier attacks cost less', 36, C.quantum).at(0, -142))
    c.show('Even those', say('Still out of reach.', 97).at(0, -3))
}
