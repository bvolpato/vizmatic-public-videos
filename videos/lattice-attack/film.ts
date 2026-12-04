import { assertEqual, narrated, type SceneFunction } from 'vizmatic/stage'
import { retimeBeatCaptions } from '../../factory/caption-alignment'
import { COSMOS } from '../../factory/style'
import { hook } from './scenes/hook'
import { points } from './scenes/points'
import { shift } from './scenes/shift'
import { growth } from './scenes/growth'
import { clocks } from './scenes/clocks'
import { outlook } from './scenes/outlook'
import { choices } from './scenes/choices'
import { backdrop, shot } from './kit'
import { coefficients, degree, displaced, dsa, dsaShapes, error, kem, lengths, observed, original, position, ranks, rows, shiftByX, sum } from './model'
import script from './script.json'
import timing from './timing.json'

const chapters: Record<string, SceneFunction> = { hook, points, shift, growth, clocks, outlook, choices }

// Distinct rows are separated by at least the vertical step. On a row, the horizontal step is the minimum.
const separation = Math.min(position(1, 0)[0], position(0, 1)[1])
const nudge = Math.hypot(displaced[0] - original[0], displaced[1] - original[1])
assertEqual(2 * nudge < separation, true, 'only one nearest light')
assertEqual([sum, sum + error, observed], [11, 13, 1], 'the hand moves past zero')
assertEqual(rows[1], [-2, 3, 1, 4], 'the first wrap')
assertEqual(rows[2], [-4, -2, 3, 1], 'the second wrap')
assertEqual(shiftByX(rows[3]), coefficients.map(v => -v), 'four shifts negate the whole row')
assertEqual(degree, 256, 'positions on each standardized ring')
assertEqual(ranks.map(kem), ['ML-KEM-512', 'ML-KEM-768', 'ML-KEM-1024'], 'FIPS 203 parameter sets')
assertEqual(dsaShapes.map(dsa), ['ML-DSA-44', 'ML-DSA-65', 'ML-DSA-87'], 'FIPS 204 matrix dimensions')
assertEqual(lengths, [110, 302], 'decimal lengths of the clock total and the comparison')

// Split long sentences at spoken phrases so terms like "Learning with Errors" stay together.
const breaks: Record<string, string[]> = {
    'hook/2': ['in the very'],
    'points/5': ['is a problem'],
    'shift/4': ['that the new'],
    'growth/2': ['the paper gives'],
    'clocks/5': ['even that many', 'on the smallest'],
    'outlook/1': ['on mainstream'],
    'outlook/2': ['they found'],
    'outlook/3': ['could then'],
    'choices/1': ['to keep moving'],
}

function chapter(index: number): SceneFunction {
    const scene = timing.scenes[index]!
    return (stage, cue, clock) => {
        for (const [i, beat] of cue.beats.entries()) {
            const captions = stage.captions.filter((c) => c.t0 >= beat.start - 0.002 && c.t0 < beat.end - 0.002)
            const measured = { ...scene.beats[i]!, start: beat.start, end: beat.end }
            if (!captions.length || measured.wav.includes('-el-')) continue
            const phrases = breaks[`${scene.id}/${i}`]
            if (phrases) {
                let copy = measured.say.replace(/(?<=[.?!]) /g, '\n')
                for (const phrase of phrases) copy = copy.replace(' ' + phrase, '\n' + phrase)
                const lines = copy.split('\n')
                assertEqual(lines.length, captions.length, `caption breaks for ${scene.id}/${i}`)
                lines.forEach((text, j) => { captions[j].text = text })
            }
            const aligned = retimeBeatCaptions(captions, measured, script.pronounce)
            stage.captions.splice(stage.captions.indexOf(captions[0]!), captions.length, ...aligned.captions)
        }
        shot(cue, t => [backdrop(t + cue.start, 0.47)])
        chapters[scene.id]!(stage, cue, clock)
    }
}

export default narrated({
    title: 'The Shape of a Secret',
    description: 'What the November 2026 quantum lattice result means for post-quantum cryptography.',
    width: 1920, height: 1080, fps: 60, background: COSMOS.bg, bloom: 0.22, bleed: true,
    intro: false, firstSceneTransition: 'cut',
    timing,
    scenes: Object.fromEntries(timing.scenes.map((scene, index) => [scene.id, chapter(index)])),
})
