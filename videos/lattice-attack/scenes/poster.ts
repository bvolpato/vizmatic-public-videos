import { dynamic, type IntroFunction } from 'vizmatic/stage'
import { current, iris } from '../iris'
import { C, backdrop, note, say } from '../kit'

export const poster: IntroFunction = s => {
    s.add(
        dynamic(() => backdrop(4, 0.89)),
        current(7, -1, C.cyan, 0.85).at(0, -198), current(5, 1, C.quantum, 0.85).at(0, -198),
        iris(3.15, 456, 0.84, -0.21, 1, C.violet, 1.42).at(0, -198),
        say('The Shape of a Secret', 143).at(0, 306),
        note('The quantum lattice result', 42, C.ice).at(0, 440),
    )
}
