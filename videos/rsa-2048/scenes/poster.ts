import { Node, dynamic, group, halo, linear, polyPath, rays, type IntroFunction, type Vec3 } from 'vizmatic/stage'
import { COSMOS, starfield } from '../../../factory/style'
import { rand, title, txt } from '../kit'
import { cam, digits3, see, shape, type Digit3 } from '../space'
import { DIGITS, DIGIT_H, DRIFT, HOME, KEYHOLE, PARTS, crackLine, crackX, partColor } from '../wall'

// The lock of digits in space, with a crack that may be there, and the light of its keyhole.
export const poster: IntroFunction = (stage, clock) => {
    const prog = stage.value(0.6)
    const v = cam([-4.4, -12.6, 0.5], [0, 0, -0.15], 1330, 330, 10)
    const picture = dynamic(() => {
        const t = prog.value * 4
        const stone: Digit3[] = [], back: Digit3[] = [], face: Digit3[] = []
        for (let i = 0; i < DIGITS.length; i++) {
            const part = PARTS[i]!
            let [x, y, z] = HOME[i]!
            const swell = 0.5 + 0.5 * Math.sin(t - x * 0.6 - z * 0.9 + rand(i) * 1.4)
            if (part === 0) {
                const d = DRIFT[i]!, spot = see(v, [x + d[0] * 0.4, d[1] * 0.45, z + d[2] * 0.4])
                // Keep the title and the three lines clear.
                if (spot && ((spot.x < -120 && spot.y < -90) || (spot.x < -430 && spot.y > 270))) continue
                stone.push({ d: DIGITS[i]!, p: [x + d[0] * 0.4, d[1] * 0.45, z + d[2] * 0.4], h: DIGIT_H, level: 0.2 + 0.18 * swell, color: COSMOS.blue })
                continue
            }
            const dx = x - crackX(z), near = Math.exp(-((dx / 0.95) ** 2))
            x += Math.sign(dx) * 0.2 * (0.35 + near)
            y = -0.85 - near * 0.2
            const color = near > 0.4 ? COSMOS.amber : partColor(part)
            for (const [dy, share] of [[0.75, 0.22], [0.38, 0.36]] as const) back.push({ d: DIGITS[i]!, p: [x, y + dy, z], h: DIGIT_H, level: share, color })
            face.push({ d: DIGITS[i]!, p: [x, y, z], h: DIGIT_H, level: 0.84 + 0.16 * swell, color })
        }
        const right: Vec3 = [1, 0, 0], up: Vec3 = [0, 0, 1], hole = see(v, KEYHOLE)!
        const crack = shape(v, crackLine.map(([x, , z]): Vec3 => [x, -1.05, z]))!
        return group(
            halo({ radius: 720, color: COSMOS.cyan, strength: 0.26 }).at(hole.x, hole.y - 60),
            rays({ radius: 1200, count: 34, color: COSMOS.gold, strength: 0.5, seed: 3 }).at(hole.x, hole.y),
            ...digits3(v, stone, right, up, 0.085, 4), ...digits3(v, back, right, up, 0.075), ...digits3(v, face, right, up, 0.1, 10),
            new Node(polyPath(crack)).stroke(COSMOS.amber, 12).blur(10).opacity(0.6).set('blend', 'screen'),
            new Node(polyPath(crack)).stroke('#fff0d8', 4).glow(20, COSMOS.amber).set('blend', 'screen'),
        )
    })
    stage.add(
        group(...starfield(130, 61, COSMOS.cyan)),
        picture,
        title('RSA-2048', -872, -340, 168, COSMOS.ink, 'left').glow(10, COSMOS.blue),
        title('Cracked?', -866, -176, 116, COSMOS.amber, 'left').glow(8, COSMOS.amber),
        txt('What breaks.', -862, 330, 46, COSMOS.ink, 'sans', 'left'),
        txt('What survives.', -862, 396, 46, COSMOS.ink, 'sans', 'left'),
        txt('What to do now.', -862, 462, 46, COSMOS.ink, 'sans', 'left'),
    )
    stage.at(0.02, () => stage.play(prog.to(1, { duration: Math.max(0.4, clock.intro - 0.08), ease: linear })))
}
