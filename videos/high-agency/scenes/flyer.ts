// The Flyer as a ghost in another scene: one call of the letter asks for it, with the camera of that call.
import { pose3d, rig3d, type Solid3D } from 'vizmatic/stage'
import { film3d, Node, type Lens, type Vec3 } from '../kit'
import { flyer1903 } from './wright'

export interface Craft { at: Vec3; yaw?: number; pitch?: number; roll?: number; spin?: number; a?: number; warm?: number }
let made: { scene: Solid3D; now: Craft } | null = null
/** The Flyer around its own middle, seen by the camera of the letter: the eye at (0, -17, 1.6), the target at the origin, a lens of 1300. */
export function craft(_view: Lens, _t: number, options: Craft): Node[] {
    if ((options.a ?? 1) < 0.01) return []
    if (!made) {
        const flyer = flyer1903({ spin: (time) => time * 9, fast: () => false }), scene = film3d({ eye: [0, -17, 1.6], target: [0, 0, 0], lens: 1300, sun: { from: [0.5, -0.75, 0.5], color: '#ffdcaa', strength: 1.35 }, sky: { top: '#a88f70', horizon: '#b3936c', ground: '#8a6a48', strength: 0.75 }, exposure: 0.72, soft: 0.02 })
        const own = made = { scene, now: options }
        scene.add(rig3d([rig3d([flyer.solid], pose3d({ at: [0, 0.99, -0.94] }))], (time) => { flyer.move({ time }); const c = own.now; return pose3d({ at: c.at, turn: [c.pitch ?? 0, c.roll ?? 0, c.yaw ?? 0] }) }))
    }
    made.now = options
    return [made.scene.opacity(options.a ?? 1)]
}
