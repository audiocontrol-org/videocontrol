/** Draws with paper and warmPrint in a page, for drawing.test.ts. */
import {
  choose,
  createLayer,
  createMeasure,
  createPaper,
  resizeLayer,
  warmPrint,
  type Paper,
  type Rect,
} from '@videocontrol/scene'
import { errorMessage } from '@videocontrol/video-core'
import { fileUrl } from '../../src/fileUrl'
import { createReader } from '../../src/page/reader'

const LAMP = {
  x: 700,
  y: 200,
  reach: 400,
  power: 0.9,
  tint: [0.4, 0.4, 0.3],
} as const
const SHEET = { color: '#4d7482', lift: 0.8, glow: 0.6 }
const HILL = {
  poly: [
    [-20, 400],
    [500, 300],
    [1300, 420],
    [1300, 760],
    [-20, 760],
  ],
} as const
const LETTERS = {
  color: '#0b1c26',
  light: [1, 0.9, 0.6],
  font: 'Test',
  size: 60,
} as const
/** The font of the example, by another name. */
async function loadFont(path: string): Promise<void> {
  const face = new FontFace('Test', `url("${fileUrl(path)}")`)
  document.fonts.add(await face.load())
}

const LETTER = { text: 'A', x: 600, y: 500, degrees: 4, light: 1 }

const SEED = 7
const LARGE = { width: 640, height: 360 }
const SMALL = { width: 320, height: 180 }

async function hash(pixels: ImageData): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', pixels.data)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')
}

/** A picture with a canvas for effects, which take no offscreen one. */
function pictureOf(size: { width: number; height: number }) {
  const layer = createLayer()
  resizeLayer(layer, size.width, size.height)
  return { ...layer, read: createReader(size.width, size.height) }
}

function drawPaper(paper: Paper, touch: number): void {
  paper.begin('#27455a', LAMP, touch)
  paper.glowingDisc(60, '#ece4cf')
  paper.sheet(HILL, SHEET)
  paper.letters(HILL, LETTERS, [LETTER])
}

function hashPaper(paper: Paper): Promise<string> {
  const { ctx, canvas, read } = pictureOf(paper.canvas)
  ctx.drawImage(paper.canvas, 0, 0)
  return hash(read(canvas))
}

const NOTHING = 'nothing was thrown'

const thrownBy = (draw: () => void): string => {
  try {
    draw()
  } catch (error) {
    return errorMessage(error)
  }
  return NOTHING
}

/** Two halves in different colors, so that a moved picture is noticed. */
function twoHalves(size: { width: number; height: number }) {
  const picture = pictureOf(size)
  const { width, height } = size
  picture.ctx.fillStyle = '#b06040'
  picture.ctx.fillRect(0, 0, width / 2, height)
  picture.ctx.fillStyle = '#4080a0'
  picture.ctx.fillRect(width / 2, 0, width / 2, height)
  return picture
}

/** Returns a function that prints a picture and gives its pixels. */
function printer(strength: number) {
  const apply = choose(warmPrint, { strength }).create(SEED)
  return (
    { canvas }: { canvas: HTMLCanvasElement },
    frame: number,
    area: Rect = { x: 0, y: 0, width: canvas.width, height: canvas.height }
  ): ImageData => {
    const target = pictureOf(canvas)
    apply(target.ctx, canvas, area, { frame, time: frame / 24 })
    return target.read(target.canvas)
  }
}

/** The lowest and highest level of a channel over some pixels. */
function range(
  { data, width }: ImageData,
  channel: number,
  isIn: (x: number, y: number) => boolean
): [low: number, high: number] {
  let [low, high] = [255, 0]
  for (let i = 0; i < data.length / 4; i++) {
    if (!isIn(i % width, Math.floor(i / width))) continue
    const level = data[4 * i + channel]
    low = Math.min(low, level)
    high = Math.max(high, level)
  }
  return [low, high]
}

const tests = {
  loadFont,

  /** The width of a word, and the same from a canvas with that font. */
  widths() {
    const pen = pictureOf(SMALL).ctx
    pen.font = '60px "Test"'
    return {
      measured: createMeasure('Test', 60)('Wave'),
      half: createMeasure('Test', 30)('Wave'),
      expected: pen.measureText('Wave').width,
    }
  },

  /** What is said to each text, when measured and when cut out of paper. */
  lettersOf(font: string, texts: string[]) {
    const paper = createPaper({ ...SMALL, seed: SEED })
    paper.begin('#27455a', LAMP, 0)
    return texts.map((text) => ({
      measuring: thrownBy(() => void createMeasure(font, 60)(text)),
      cutting: thrownBy(() =>
        paper.letters(HILL, { ...LETTERS, font }, [{ ...LETTER, text }])
      ),
    }))
  },

  /** How often the canvas measures for two pictures with the same letters. */
  looksPerPicture() {
    const paper = createPaper({ ...SMALL, seed: SEED })
    const pen = OffscreenCanvasRenderingContext2D.prototype
    const { measureText } = pen
    let looks = 0
    pen.measureText = function (text) {
      looks++
      return measureText.call(this, text)
    }
    try {
      return [1, 2].map((touch) => {
        looks = 0
        paper.begin('#27455a', LAMP, touch)
        paper.letters(HILL, LETTERS, [{ ...LETTER, text: 'Q' }])
        return looks
      })
    } finally {
      pen.measureText = measureText
    }
  },

  /** The same picture first, after another, after another size, and anew. */
  async paperRepeats() {
    const paper = createPaper({ ...LARGE, seed: SEED })
    const drawn = (on: Paper, touch: number) => {
      drawPaper(on, touch)
      return hashPaper(on)
    }
    const first = await drawn(paper, 3)
    const other = await drawn(paper, 4)
    const again = await drawn(paper, 3)
    const small = await drawn(createPaper({ ...SMALL, seed: SEED }), 3)
    const afterSmall = await drawn(paper, 3)
    const anew = await drawn(createPaper({ ...LARGE, seed: SEED }), 3)
    const seeded = await drawn(createPaper({ ...LARGE, seed: 8 }), 3)
    return {
      first,
      same: [again, afterSmall, anew],
      others: [other, small, seeded],
    }
  },

  /** What paper says to bad values, and the pictures before and after. */
  async paperAfterErrors() {
    const paper = createPaper({ ...LARGE, seed: SEED })
    drawPaper(paper, 3)
    const before = await hashPaper(paper)
    const messages = [
      () => void createPaper({ ...LARGE, width: 0, seed: SEED }),
      () => void createPaper({ ...LARGE, seed: 0.5 }),
      () => paper.begin('blue', LAMP, 3),
      () => paper.glowingDisc(-1, '#ffffff'),
      () => paper.sheet({ poly: [[NaN, 0]] }, SHEET),
      () => paper.sheet(HILL, { ...SHEET, lift: -1 }),
      () => paper.letters(HILL, { ...LETTERS, size: 0 }, [LETTER]),
      () => paper.letters(HILL, LETTERS, [{ ...LETTER, light: 2 }]),
    ].map(thrownBy)
    // An error in the middle of a sheet, after some of it was drawn
    const point = [0, 0] as const
    let reads = 0
    const failing = new Proxy([point, point, point], {
      get(points, key) {
        if (key === 'forEach' && ++reads > 0) throw new Error('halfway')
        return Reflect.get(points, key)
      },
    })
    messages.push(thrownBy(() => paper.sheet({ poly: failing }, SHEET)))
    drawPaper(paper, 3)
    return { messages, before, after: await hashPaper(paper) }
  },

  async printRepeats() {
    const print = printer(0.55)
    const large = twoHalves(LARGE)
    const first = await hash(print(large, 10))
    const other = await hash(print(large, 12))
    const again = await hash(print(large, 10))
    const small = await hash(print(twoHalves(SMALL), 10))
    const afterSmall = await hash(print(large, 10))
    const anew = await hash(printer(0.55)(large, 10))
    const smallAnew = await hash(printer(0.55)(twoHalves(SMALL), 10))
    return {
      first,
      same: [again, afterSmall, anew],
      others: [other, small],
      small,
      smallAnew,
    }
  },

  /** Levels inside and outside of an area, where the picture is red inside and green around it. */
  printOfArea() {
    const area = { x: 100, y: 60, width: 400, height: 240 }
    const picture = pictureOf(LARGE)
    picture.ctx.fillStyle = '#00ff00'
    picture.ctx.fillRect(0, 0, LARGE.width, LARGE.height)
    picture.ctx.fillStyle = '#ff0000'
    picture.ctx.fillRect(area.x, area.y, area.width, area.height)
    const print = printer(0.55)(picture, 10, area)
    const right = area.x + area.width
    const bottom = area.y + area.height
    const inside = (x: number, y: number) =>
      x >= area.x && x < right && y >= area.y && y < bottom
    const atEdge = (x: number, y: number) =>
      inside(x, y) &&
      (x === area.x || x === right - 1 || y === area.y || y === bottom - 1)
    const outside = (x: number, y: number) => !inside(x, y)
    return {
      outside: [0, 1, 2].map((channel) => range(print, channel, outside)[1]),
      edgeRed: range(print, 0, atEdge),
      edgeGreen: range(print, 1, atEdge),
    }
  },

  async printOfNoStrength() {
    const picture = twoHalves(LARGE)
    const before = await hash(picture.read(picture.canvas))
    return { before, after: await hash(printer(0)(picture, 10)) }
  },
}

declare global {
  interface Window {
    drawing: typeof tests
  }
}

window.drawing = tests
