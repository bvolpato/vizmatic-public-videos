import { assertEqual, narrated, type SceneFunction } from 'vizmatic/stage'
import { C } from './kit'
import { call } from './scenes/call'
import { current } from './scenes/current'
import { lift } from './scenes/lift'
import { wall } from './scenes/wall'
import { letter } from './scenes/letter'
import { flight } from './scenes/flight'
import { bars } from './scenes/bars'
import { now } from './scenes/now'
import timing from './timing.json'

const chapters: Record<string, SceneFunction> = { call, current, lift, wall, letter, flight, bars, now }
assertEqual(timing.scenes.every((scene) => scene.id in chapters), true, 'each scene of the script has a function')

export default narrated({
    title: 'High Agency: Be the One They Call',
    description: 'A short film about high agency, after the essay by George Mack. One spark, one phone call, two brothers, and five bars.',
    width: 1920,
    height: 1080,
    fps: 60,
    background: C.bg,
    bloom: 0.26,
    bleed: true,
    intro: false,
    firstSceneTransition: 'cut',
    timing,
    sceneFade: 'picture',
    scenes: chapters,
})
