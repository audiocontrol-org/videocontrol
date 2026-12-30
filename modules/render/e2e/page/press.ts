/** Draws with the press in a page, for drawing.test.ts. */
import {
  createPress,
  disc,
  type Area,
  type Pane,
  type PictureLook,
  type Press,
  type Shape,
} from '@videocontrol/animation'
import { hash, LARGE, pixelsOf, SEED, SMALL, thrownBy } from './pictures'

const NEWS = { color: '#cccccc', light: 1, touch: 3 }
const LOOK: PictureLook = {
  daylight: { x: 640, y: 360, reach: 500, base: 1, clouds: 0 },
  ink: 1,
  spill: 0,
  lift: 0,
}
const RED: Pane = {
  x: 320,
  y: 360,
  color: '#ff0000',
  tone: 0.5,
  glass: 1,
  light: 1,
}
const BLUE: Pane = { ...RED, x: 960, color: '#0000ff' }

const rectangle = (
  left: number,
  top: number,
  right: number,
  bottom: number
): Shape => ({
  poly: [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ],
})
const TWO_PANES: Area = {
  shapes: [rectangle(100, 100, 1180, 600)],
  panes: [RED, BLUE],
}

const makePress = (size = LARGE, seed = SEED) => createPress({ ...size, seed })

function drawPage(press: Press, touch: number): void {
  press.begin({ ...NEWS, touch })
  press.picture(
    [
      TWO_PANES,
      {
        shapes: [{ limbs: [disc(640, 200, 90)] }],
        panes: [{ ...RED, glass: 0 }],
      },
    ],
    { ...LOOK, spill: 0.5, lift: 1 }
  )
  press.ink((pen) => pen.fillRect(100, 640, 500, 40), 0.9)
  press.veil('#102040', 0.4, 0, 300)
}

/** Red, green and blue at places of the space that is 1280 wide. */
function colorsAt(
  press: Press,
  places: readonly (readonly [x: number, y: number])[]
): number[][] {
  const { data, width } = pixelsOf(press)
  return places.map(([x, y]) => {
    const [column, row] = [x, y].map((v) => Math.floor((v * width) / 1280))
    const at = 4 * (row * width + column)
    return [...data.slice(at, at + 3)]
  })
}

/** Colors at places after one picture() on a new page. */
function colorsOf(
  areas: readonly Area[],
  places: readonly (readonly [x: number, y: number])[],
  size = LARGE,
  look = LOOK
) {
  const press = makePress(size)
  press.begin(NEWS)
  press.picture(areas, look)
  return colorsAt(press, places)
}

export const pressTests = {
  /** The same page first, after another, and anew. */
  async pressRepeats() {
    const press = makePress()
    const drawn = (on: Press, touch: number) => {
      drawPage(on, touch)
      return hash(pixelsOf(on))
    }
    const first = await drawn(press, 3)
    const other = await drawn(press, 4)
    const again = await drawn(press, 3)
    const small = await drawn(makePress(SMALL), 3)
    const anew = await drawn(makePress(), 3)
    const seeded = await drawn(makePress(LARGE, 8), 3)
    return { first, same: [again, anew], others: [other, small, seeded] }
  },

  /** In glass and in print: the left pane, the right pane, and beside them. */
  panes() {
    const places = [
      [300, 300],
      [980, 300],
      [50, 300],
    ] as const
    const printed = TWO_PANES.panes.map((pane) => ({ ...pane, glass: 0 }))
    return {
      glass: colorsOf([TWO_PANES], places),
      print: colorsOf([{ ...TWO_PANES, panes: printed }], places),
    }
  },

  /** Every pane of the most that one picture may have, in two colors. */
  manyPanes() {
    const [columns, rows] = [64, 32]
    const cells = Array.from({ length: columns * rows }, (_, i) => {
      const at = [(i % columns) + 0.5, Math.floor(i / columns) + 0.5]
      return [at[0] * (1280 / columns), at[1] * (720 / rows)] as const
    })
    const panes = cells.map(([x, y], i) => ({
      ...(i % 2 ? BLUE : RED),
      x,
      y,
    }))
    const page = { shapes: [rectangle(0, 0, 1280, 720)], panes, fine: true }
    const size = { width: 1280, height: 720 }
    return colorsOf([page], cells, size).map(([red, , blue]) =>
      red > blue ? 'red' : 'blue'
    )
  },

  /** The green of gray glass on the way in from its edge, in a 4K picture. */
  fromTheEdge() {
    const gray = { ...RED, color: '#c0c0c0' }
    const areas = [{ ...TWO_PANES, panes: [gray] }]
    const places = Array.from({ length: 24 }, (_, i) => [106 + i, 360] as const)
    const size = { width: 3840, height: 2160 }
    // In bright light the glass would be fully lit, and hide a step
    const dim = { ...LOOK, daylight: { ...LOOK.daylight, base: 0.7, reach: 1 } }
    return colorsOf(areas, places, size, dim).map(([, green]) => green)
  },

  /** What the press says to mistakes, and a page before and after them. */
  async pressAfterErrors() {
    const press = makePress()
    const early = thrownBy(() => press.picture([TWO_PANES], LOOK))
    const engraving = press.engrave((pen) => pen.fillRect(0, 0, 50, 50))
    drawPage(press, 3)
    const before = await hash(pixelsOf(press))
    const other = makePress(SMALL)
    other.begin(NEWS)
    const messages = [
      () => void makePress({ ...LARGE, width: 100.5 }),
      () => press.begin({ ...NEWS, light: NaN }),
      () => press.begin({ ...NEWS, touch: 0.5 }),
      () => press.picture([{ ...TWO_PANES, panes: [] }], LOOK),
      () => press.picture([TWO_PANES], { ...LOOK, spill: NaN }),
      () =>
        press.picture(
          [{ shapes: [], panes: [{ ...RED, color: 'red' }] }],
          LOOK
        ),
      () => press.veil('#000000', 1, 300, 300),
      () => press.ink(() => undefined, 2),
      () => void press.engrave(() => undefined),
      () => other.print(engraving, 1),
    ].map(thrownBy)
    drawPage(press, 3)
    const after = await hash(pixelsOf(press))
    return { messages: [early, ...messages], before, after }
  },
}
