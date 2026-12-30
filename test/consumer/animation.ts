/** An animation in the root of its project, with a module from beside the project. */
import { defineAnimation } from '@videocontrol/animation'
import { HORIZON } from '../beside/height.ts'
import { strip } from './shared/shapes.ts'

export default defineAnimation({
  width: 320,
  height: 180,
  frameRate: 24,
  seconds: 1,
  seed: 1,
  files: { sound: 'animation/sound.wav', fonts: {}, images: {} },
  effects: [],
  create:
    ({ paper }) =>
    () => {
      paper.begin(
        '#335577',
        { x: 640, y: 200, reach: 400, power: 0.5, tint: [0.1, 0.1, 0.1] },
        0
      )
      paper.sheet(strip(HORIZON), { color: '#112233', lift: 0.5, glow: 0 })
    },
})
