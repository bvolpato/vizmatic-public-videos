import { assertEqual, group, narrated, type SceneFunction } from 'vizmatic/stage'
import { retimeBeatCaptions } from '../../factory/caption-alignment'
import { COSMOS, starfield } from '../../factory/style'
import {
    DECRYPT, ENCRYPT, GPU_YEARS_2048, REVEALED_SHARE, ROOTS, RSA_2048, RSA_896, RSA_896_P, RSA_896_Q, SIEVE, TOY,
    addPoints, bitLength, digitSum, gcd, log10Work,
} from './math'
import { act } from './scenes/act'
import { breaks } from './scenes/breaks'
import { factor } from './scenes/factor'
import { finale } from './scenes/finale'
import { hook } from './scenes/hook'
import { lock } from './scenes/lock'
import { survives } from './scenes/survives'
import script from './script.json'
import timing from './timing.json'

// The number on the screen is RSA-2048, and the published factors of RSA-896 are its factors.
assertEqual(RSA_2048.length, 617, 'RSA-2048 has 617 digits')
assertEqual(bitLength(RSA_2048), 2048, 'RSA-2048 has 2048 bits')
assertEqual(digitSum(RSA_2048), 2738, 'the digit sum in the list of RSA Laboratories')
assertEqual((BigInt(RSA_896_P) * BigInt(RSA_896_Q)).toString(), RSA_896, 'the two primes multiply to RSA-896')
assertEqual([bitLength(RSA_896), RSA_896.length].join(), '896,270', 'RSA-896 has 896 bits and 270 digits')

// The small lock: cubing is a permutation, and the private exponent turns it back.
assertEqual([...ENCRYPT].sort((a, b) => a - b).every((v, i) => v === i), true, 'm^3 mod 1219 is a permutation')
assertEqual(ENCRYPT.every((code, m) => DECRYPT[code] === m), true, 'the power 763 brings each message back')
assertEqual((TOY.e * TOY.d) % TOY.phi, 1, '3 x 763 leaves 1 after division by 22 x 52')

// The squares: 6 x 150 = 30^2, and the common divisor is a secret prime.
assertEqual([SIEVE.leftA, SIEVE.leftB, SIEVE.leftA * SIEVE.leftB].join(), '6,150,900', 'the leftovers')
assertEqual(gcd(SIEVE.a * SIEVE.b - SIEVE.root, TOY.n), TOY.p, 'gcd(35 x 37 - 30, 1219) = 23')

// The mountain, the roots, the curve, and the share of coins.
assertEqual(GPU_YEARS_2048 > 0.9e12 && GPU_YEARS_2048 < 1.2e12, true, 'RSA-2048 costs about one trillion GPU-years by the same method')
assertEqual(Math.round(Math.pow(10, log10Work(1024))), 30, 'RSA-1024 is about 30 times the work of RSA-896')
assertEqual([ROOTS.length, [...ROOTS].filter((k) => k === 'B').length].join(), '113,20', '20 of the 113 roots are RSA-2048')
const sum = addPoints([-1.5, Math.sqrt(7 - 3.375)], [2, Math.sqrt(15)])
assertEqual(Math.abs(sum[1] * sum[1] - sum[0] ** 3 - 7) < 1e-9, true, 'the sum of two points is on the curve')
assertEqual(REVEALED_SHARE > 100 / 3, true, 'over a third')

const chapters: Record<string, SceneFunction> = { hook, lock, factor, breaks, survives, act, finale }

function chapter(index: number): SceneFunction {
    const scene = timing.scenes[index]!
    return (stage, cue, clock) => {
        for (const [i, beat] of cue.beats.entries()) {
            const captions = stage.captions.filter((c) => c.t0 >= beat.start - 0.002 && c.t0 < beat.end - 0.002)
            if (captions.length > 0) {
                const measured = { ...scene.beats[i]!, start: beat.start, end: beat.end }
                if (!(typeof measured.wav === 'string' && measured.wav.includes('-el-'))) {
                    const aligned = retimeBeatCaptions(captions, measured, script.pronounce)
                    stage.captions.splice(stage.captions.indexOf(captions[0]!), captions.length, ...aligned.captions)
                }
            }
        }
        stage.add(group(...starfield(130, index + 57, COSMOS.cyan)))
        chapters[scene.id]!(stage, cue, clock)
    }
}

export default narrated({
    title: 'RSA-2048: What Breaks, What Survives, and What to Do Now',
    description:
        'The rumor that RSA-2048 has been cracked, checked against the public record: how the lock works, what a real break would hit first, what it would not touch, and what to do now.',
    width: 1920,
    height: 1080,
    fps: 60,
    background: COSMOS.bg,
    bloom: 0.24,
    bleed: true,
    intro: false,
    firstSceneTransition: 'cut',
    timing,
    scenes: Object.fromEntries(timing.scenes.map((scene, index) => [scene.id, chapter(index)])),
})
