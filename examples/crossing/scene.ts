/**
 * The example scene: a small boat crosses the water while night turns to day.
 * A scene is loaded as it is, so it finds its own files by relative imports.
 */
import {
  between,
  choose,
  createMeasure,
  createTrack,
  defineScene,
  edgeGlow,
  glowAt,
  mixColors,
  SPACE_WIDTH,
  stepped,
  warmPrint,
  type Lamp,
  type Letter,
  type Limb,
  type Rgb,
  type Stage,
} from '@videocontrol/scene'
import {
  afloat,
  below,
  BOAT,
  cloud,
  disc,
  gull,
  LANTERN,
  placedLimbs,
  placedSails,
  type Edge,
} from './shapes'

/** Seconds at which the sound clicks and the disc in the corner is white. */
export const CLICKS: readonly number[] = [1, 3, 5, 7]

const FRAME_RATE = 24
/** The paper moves this often, and the words in every picture. */
const PAPER_RATE = 12
/** How often the paper looks as if it had been touched. */
const TOUCH_RATE = 6

const FONT = 'Jost'
const LETTER_SIZE = 60
const LETTER_LIGHT: Rgb = [1, 0.87, 0.62]
/** Where the words are when they are sung. */
const SUNG_AT = 600

/** Each color at night and by day. */
const COLORS = {
  sky: ['#27455a', '#a7827a'],
  lamp: ['#ece4cf', '#fff1d0'],
  cloud: ['#36566a', '#c99a88'],
  star: ['#c9d3cf', '#a7827a'],
  farHill: ['#33566a', '#a07a7c'],
  nearHill: ['#23414f', '#6f5a68'],
  gull: ['#23414f', '#4d3d49'],
  back: ['#4d7482', '#7f9da0'],
  sail: ['#958f7e', '#b9a27f'],
  boat: ['#0c1a22', '#2a2028'],
  lantern: ['#ffd98c', '#b98a5b'],
  middle: ['#254858', '#456f78'],
  front: ['#0b1c26', '#143440'],
} as const satisfies Record<string, readonly [night: string, day: string]>

/** The sky turns violet on its way, where a plain mix would be gray. */
const DAWN_SKY = '#6d5a72'

type Part = keyof typeof COLORS

const STARS: readonly (readonly [x: number, y: number, radius: number])[] = [
  [92, 118, 1.8],
  [214, 52, 2.4],
  [318, 156, 1.6],
  [452, 74, 2],
  [560, 186, 1.5],
  [618, 40, 1.8],
  [1010, 66, 2.2],
  [1096, 170, 1.6],
  [1172, 98, 1.9],
]

/** Water that swells to both sides, so that its shape never repeats exactly. */
function water(
  time: number,
  { base, height, length, speed, phase }: Record<string, number>
): Edge {
  const bob = 4 * Math.sin((2 * Math.PI * time) / 4.8 + phase)
  return (x) =>
    base +
    bob +
    height * 0.7 * Math.sin((x - speed * time) / length + phase) +
    height * 0.3 * Math.sin((x + speed * 0.6 * time) / (length * 0.43))
}

const ridge =
  (base: number, height: number, length: number, shift: number): Edge =>
  (x) => {
    const at = (x + shift) / length
    return base - height * (Math.sin(at) + 0.45 * Math.sin(2.3 * at + 1))
  }

function skyAt(day: number): string {
  const [night, light] = COLORS.sky
  return day < 0.5
    ? mixColors(night, DAWN_SKY, 2 * day)
    : mixColors(DAWN_SKY, light, 2 * day - 1)
}

function lampAt(day: number, loudness: number): Lamp {
  const mix = (night: number, morning: number) =>
    night + (morning - night) * day
  return {
    x: 806,
    y: mix(262, 214),
    reach: mix(400, 640),
    power: mix(0.86, 0.74) + 0.25 * loudness,
    tint: [mix(0.32, 0.36), mix(0.38, 0.22), mix(0.36, 0.08)],
  }
}

function create({ paper, words, loudness }: Stage): (time: number) => void {
  const measure = createMeasure(FONT, LETTER_SIZE)
  const track = createTrack(words, { size: LETTER_SIZE, spacing: 1.6, measure })

  function lettersOn(front: Edge, time: number): Letter[] {
    return track
      .lettersAt(time, SUNG_AT)
      .filter(({ x }) => x > -LETTER_SIZE && x < SPACE_WIDTH + LETTER_SIZE)
      .map(({ text, x, word }) => ({
        text,
        x,
        y: front(x) + 78,
        degrees: (afloat(front, x, 30).radians * 180) / Math.PI,
        light: glowAt(word, time, FRAME_RATE) * edgeGlow(x, SPACE_WIDTH),
      }))
  }

  return (time) => {
    const t = stepped(time, PAPER_RATE)
    const day = between(t, 4, 6)
    const color = (part: Part) => {
      const [night, light] = COLORS[part]
      return mixColors(night, light, day)
    }
    const lit = (limbs: Limb[], part: Part, lift: number, glow: number) =>
      paper.sheet({ limbs }, { color: color(part), lift, glow })
    const land = (edge: Edge, part: Part, lift: number, glow: number) =>
      paper.sheet(below(edge), { color: color(part), lift, glow })

    const lamp = lampAt(day, loudness(t))
    paper.begin(
      skyAt(day),
      lamp,
      Math.round(stepped(t, TOUCH_RATE) * TOUCH_RATE)
    )
    if (day < 1) {
      const left = 1 - day
      lit(
        STARS.map(([x, y, r]) => disc(x, y, r * left)),
        'star',
        0,
        0
      )
    }
    paper.glowingDisc(56 + 14 * day, color('lamp'))

    lit(
      [...cloud(150 + 5 * t, 172, 210), ...cloud(930 - 4 * t, 108, 230)],
      'cloud',
      0.6,
      0.7
    )
    land(ridge(398, 30, 150, 3 * t), 'farHill', 0.5, 0.7)
    if (t > 4.4) {
      const flock = [0, 1, 2].map((i) =>
        gull(
          1318 + 58 * i - 128 * (t - 4.4),
          236 - 22 * i + 10 * Math.sin(t * 1.3 + i),
          Math.sin(t * 9 + 1.9 * i)
        )
      )
      lit(flock.flat(), 'gull', 0.4, 0)
    }
    land(ridge(424, 17, 92, 40 + 6 * t), 'nearHill', 0.6, 0.5)
    const back = water(t, {
      base: 440,
      height: 8,
      length: 118,
      speed: 16,
      phase: 0,
    })
    land(back, 'back', 0.7, 0.7)

    const middle = water(t, {
      base: 494,
      height: 13,
      length: 150,
      speed: 26,
      phase: 1.7,
    })
    const boat = afloat(middle, 392 + 46 * t, 60)
    for (const sail of placedSails(boat)) {
      paper.sheet(sail, { color: color('sail'), lift: 0.8, glow: 0.9 })
    }
    paper.sheet(placedLimbs(boat, BOAT), {
      color: color('boat'),
      lift: 0.8,
      glow: 0,
    })
    paper.sheet(placedLimbs(boat, LANTERN), {
      color: color('lantern'),
      lift: 0.3,
      glow: 0,
    })
    land(middle, 'middle', 0.9, 0.6)

    const front = water(t, {
      base: 590,
      height: 10,
      length: 128,
      speed: 44,
      phase: 3.1,
    })
    paper.letters(
      below(front),
      {
        color: color('front'),
        light: LETTER_LIGHT,
        font: FONT,
        size: LETTER_SIZE,
      },
      lettersOn(front, time)
    )

    // The first picture of each click, to check sound against picture
    const clicks = CLICKS.some(
      (click) => Math.round((time - click) * FRAME_RATE) === 0
    )
    paper.sheet(
      { limbs: [disc(1240, 40, 11)] },
      { color: clicks ? '#ffffff' : '#000000', lift: 0, glow: 0 }
    )
  }
}

export default defineScene({
  width: 1920,
  height: 1080,
  frameRate: FRAME_RATE,
  seconds: 8,
  seed: 20,
  files: {
    sound: 'sound.wav',
    words: 'words.json',
    fonts: {
      [FONT]: 'node_modules/@fontsource/jost/files/jost-latin-500-normal.woff2',
    },
    images: {},
  },
  effects: [choose(warmPrint)],
  create,
})
