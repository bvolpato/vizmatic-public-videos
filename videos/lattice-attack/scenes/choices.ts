import { group, hash, type Node, type SceneFunction, type Vec } from 'vizmatic/stage'
import { current, iris } from '../iris'
import { C, beat, gleam, lerp, note, pinpoints, rise, samples, say, shot, tau, threads, when, type Bead } from '../kit'

// Split the turns at the center plane so the light passes behind the near half of each ribbon.
function braid(t: number, strength: number, hybrid: number, failure: number, swap: number, end: number) {
    const far: Node[] = [], near: Node[] = []
    for (const strand of [0, 1, 2]) {
        const enter = strand === 0 ? 1 - failure : strand === 1 ? hybrid : swap
        if (enter < 0.01) continue
        const color = [C.cyan, C.emerald, C.blue][strand]
        const scale = lerp(0.32, 1, strength)
        const turn = t * 1.21 + (strand === 1 ? Math.PI : 0)
        const pitch = lerp(2.8, 1.76, hybrid)
        const offset = (1 - enter) * (strand === 1 ? 1 : -1) * 145
        for (const front of [false, true]) {
            const curves: Vec[][] = [], heads: Bead[] = [], tails: Vec[][] = []
            for (let i = 0; i < 37; i++) {
                const p = hash(i, 53)
                const width = (0.5 - i / 36) * (0.94 + 0.55 * Math.cos(t * 0.67))
                function place(x: number) {
                    const a = turn + x / 1920 * tau * pitch + width * scale
                    const r = (168 + 35 * scale * Math.cos(i * 0.23 + x * 0.004 - t)) * (1 - 0.88 * end) * (0.36 + 0.64 * enter)
                    const depth = 1 + 0.08 * Math.sin(a)
                    const wobble = 21 * Math.sin(x * 0.008 + i * 0.25 + t) * (1 - end)
                    const xy: Vec = [x * depth, (r * Math.cos(a) + wobble) * depth + offset]
                    return { xy, front: depth > 1 }
                }
                let path: Vec[] = []
                for (let j = 0; j <= 150; j++) {
                    const point = place((j - 75) * 14.8)
                    if (point.front === front) path.push(point.xy)
                    else if (path.length) {
                        curves.push([...path, point.xy])
                        path = []
                    }
                }
                if (path.length > 1) curves.push(path)
                for (let j = 0; j < 5; j++) {
                    const x = (((p + j / 5 + 0.154 * t + 1) % 1) - 0.5) * 2200
                    const point = place(x)
                    if (point.front !== front) continue
                    heads.push([...point.xy, 1 + p * (front ? 3.6 : 1.7)])
                    tails.push(samples(4, u => place(x - 51 * u).xy))
                }
            }
            const layer = group(threads(curves, color, front ? 1.6 : 1.3, front ? 0.49 : 0.28),
                threads(tails, color, 2.35, 0.85), ...pinpoints(heads, front ? C.pearl : color))
            const list = front ? near : far
            list.push(layer.opacity(enter ** 2))
        }
    }
    return { near, far }
}

export const choices: SceneFunction = (_s, c) => {
    const start = when(c, 'use these'), strong = when(c, 'strongest')
    const hybrid = when(c, 'hybrid'), failure = when(c, 'fails'), swap = when(c, 'swap')
    const finale = beat(c, 4), lastWord = when(c, 'replaceable')
    const user = note('If you use these systems', 37, C.gold).at(0, -414)
    const advice = say('No change needed today.', 72).at(0, 295)
    const builders = note('If you build them', 37, C.ice).at(0, -414)
    const action = say('Keep moving to post-quantum cryptography.', 63).at(0, 295)
    const level = say('Use the strongest level you can support.', 62).at(0, 295)
    const combine = say('Two methods. One shared secret.', 67).at(0, 295)
    const fallback = say('One can still protect the secret.', 64).at(0, 295)
    const replace = say('Make it easy to switch.', 65).at(0, 295)
    c.show('use these', user)
    c.show('no change', advice)
    c.swap(1, [user, advice], builders)
    c.show('keep moving', action)
    c.swap('Choose the strongest', action, level)
    c.hide(2, builders, { lead: 0.5 })
    c.swap('hybrid', level, combine)
    c.swap('fails', combine, fallback)
    c.swap('swap', fallback, replace)
    c.hide(4, replace, { lead: 1.4 })
    const hybridLabel = note('Hybrid key establishment', 35, C.ice).at(0, -419)
    c.show('well-designed', hybridLabel).hide('fails', hybridLabel, { lead: 0.55 })

    shot(c, t => {
        const opening = rise(t, -0.67, start + 1.4)
        const closing = rise(t, finale - 1.61, 1.9)
        const moving = 475 * Math.cos((t - start) * 0.51 - Math.PI)
        const follow = rise(t, strong, 2.1)
        const x = lerp(moving, 0, follow), y = -49 - 99 * closing
        const weave = braid(t, follow, rise(t, hybrid, 1.55),
            rise(t, failure - 0.3, 1.12), rise(t, swap - 0.36, 1.48), closing)
        const stream = group(...weave.far,
            threads([[[-1300, 0], [1300, 0]]], C.gold, 2, 0.62),
            gleam(43).at(x, 0), ...weave.near)
        return [stream.opacity(1 - closing).scale(1.73 - 0.73 * opening, [0, 0])
            .rotate(0.44 * (1 - opening), [0, 0]).at(0, y)]
    }, -3, finale + 0.28)

    shot(c, t => {
        const a = rise(t, finale - 0.99, 1.41)
        const u = t - finale
        const rotation = -0.29 + 0.07 * u
        const glow = rise(t, lastWord, 0.65)
        return [group(current(t, -1, C.ice, 0.52), current(t, 1, C.emerald, 0.63),
            iris(t, 155 + 260 * a, 0.91 + 0.05 * Math.cos(u), rotation, 1, C.emerald, 1.23 + 0.3 * glow))
            .at(0, -148).opacity(a)]
    }, finale - 0.99)
    c.showWords(say('Protect the secret.', 72, C.gold).at(0, 236), { beat: 4 })
    c.showWords(say('Keep the math replaceable.', 72).at(0, 341), { beat: 4 })
}
