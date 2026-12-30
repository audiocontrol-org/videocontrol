/** A small animation that uses each kind of file and part that an animation can have. */
import {
  choose,
  createLayer,
  createMeasure,
  createTrack,
  defineAnimation,
  disc,
  letterLight,
  projector,
  seededRandom,
  SPACE_WIDTH,
  warmPrint,
  type Stage,
} from '@videocontrol/animation'
// The check takes this effect from the guide for authors. It still fades in
// during the part that is rendered
import { fadeFromBlack } from '../shared/fadeFromBlack.ts'
import { strip } from '../shared/shapes.ts'

const FONT = 'Jost'
const SIZE = 60
const FRAME_RATE = 24

/** The color of an image's first pixel, as #RRGGBB. */
function colorOf(image: ImageBitmap): string {
  const { ctx } = createLayer()
  ctx.drawImage(image, 0, 0)
  const [red, green, blue] = ctx.getImageData(0, 0, 1, 1).data
  const parts = [red, green, blue].map((part) => part.toString(16))
  return `#${parts.map((part) => part.padStart(2, '0')).join('')}`
}

function create(stage: Stage) {
  const { paper, words, images, loudness, frameRate, seed } = stage
  const background = colorOf(images.red)
  const random = seededRandom(seed)
  const dots = Array.from({ length: 5 }, () =>
    disc(random() * SPACE_WIDTH, random() * 200, 6)
  )
  const measure = createMeasure(FONT, SIZE)
  const track = createTrack(words, { size: SIZE, spacing: 1, measure })

  return (time: number) => {
    const power = 0.2 + loudness(time)
    paper.begin(
      background,
      { x: 640, y: 200, reach: 400, power, tint: [0.2, 0.05, 0.05] },
      0
    )
    paper.sheet({ limbs: dots }, { color: background, lift: 0.4, glow: 0.5 })
    paper.letters(
      strip(560),
      { color: background, light: [1, 0.5, 0.4], font: FONT, size: SIZE },
      track.lettersAt(time, 640).map((letter) => ({
        ...letter,
        y: 640,
        degrees: 0,
        light: letterLight(letter, time, frameRate),
      }))
    )
  }
}

export default defineAnimation({
  width: 640,
  height: 360,
  frameRate: FRAME_RATE,
  seconds: 3,
  seed: 1,
  files: {
    sound: 'sound.wav',
    words: 'words.json',
    fonts: {
      [FONT]:
        '../node_modules/@fontsource/jost/files/jost-latin-500-normal.woff2',
    },
    images: { red: 'red.png' },
  },
  effects: [
    choose(fadeFromBlack, { seconds: 3 }),
    choose(projector, { grain: 0.2 }),
    choose(warmPrint),
  ],
  create,
})
