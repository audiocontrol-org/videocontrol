import { fileURLToPath } from 'node:url'
import type { Browser, Page } from 'playwright'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { EXAMPLE } from '@/e2e/helpers/animations'
import example from '@/examples/crossing/animation'
import { modulePath } from '@/fileUrl'
import { launchBrowser } from '@/launch'
import { EXPORT_PAGE, startServer, type AnimationServer } from '@/server'

const DRAWING = fileURLToPath(new URL('page/drawing.ts', import.meta.url))

let server: AnimationServer
let browser: Browser
let page: Page

beforeAll(async () => {
  server = await startServer(EXAMPLE, EXPORT_PAGE)
  browser = await launchBrowser()
  page = await browser.newPage()
  await page.goto(server.pageUrl)
  await page.addScriptTag({
    type: 'module',
    url: server.origin + modulePath(DRAWING),
  })
  server.allowFiles(example.files)
  await page.evaluate(
    (path) => window.drawing.loadFont(path),
    example.files.fonts.Jost
  )
})

afterAll(async () => {
  await browser.close()
  await server.close()
})

describe('createMeasure', () => {
  it('measures in the given font and size', async () => {
    const { measured, half, expected } = await page.evaluate(() =>
      window.drawing.widths()
    )
    expect(measured).toBe(expected)
    expect(half).toBeCloseTo(measured / 2, 0)
  })
})

describe('letters', () => {
  const ask = (font: string, texts: string[]) =>
    page.evaluate(([name, all]) => window.drawing.lettersOf(name, all), [
      font,
      texts,
    ] as const)

  it('may be all that the font has, also with spaces and joined', async () => {
    const texts = [
      'Wave',
      'two words',
      '\u00e9',
      'e\u0301',
      'a\u200db',
      '\u00a0',
    ]
    const none = 'nothing was thrown'
    expect(await ask('Test', texts)).toEqual(
      texts.map(() => ({ measuring: none, cutting: none }))
    )
  })

  // Polish, Cyrillic, Chinese, marks on a letter and alone, and emoji: plain,
  // joined, and a flag. The font has the letters that carry the marks
  const LACKING = [
    ...['\u0105', '\u0416', '\u4e2d', 'x\u0302', 'a\u0489', '\u0302'],
    ...['\u{1f600}', '\u{1f469}\u200d\u{1f680}', '\u{1f1eb}\u{1f1f7}'],
  ]

  it.each([
    ...LACKING.map((letter) => [letter, 'has no letter'] as const),
    // An emoji in color by request
    ['\u2764\ufe0f', 'in a font of its own choice'] as const,
  ])('is an error for "%s", which the font lacks', async (letter, problem) => {
    const [alone, among] = await ask('Test', [letter, `Wa ${letter}`])
    expect(alone.measuring).toContain(problem)
    expect(alone.measuring).toContain(`"${letter}"`)
    expect(alone.measuring).toContain('font "Test"')
    expect(among.measuring).toContain(problem)
    expect(alone.cutting).toBe(alone.measuring)
    expect(among.cutting).toBe(among.measuring)
  })

  it('is an error for a font that was not loaded', async () => {
    for (const font of ['Arial', 'No Such Font']) {
      const message = expect.stringContaining(
        `The font "${font}" is not loaded`
      )
      expect(await ask(font, ['a'])).toEqual([
        { measuring: message, cutting: message },
      ])
    }
  })

  it('are looked at once, and not in every picture', async () => {
    const [first, second] = await page.evaluate(() =>
      window.drawing.looksPerPicture()
    )
    expect(first).toBeGreaterThan(0)
    expect(second).toBe(0)
  })
})

describe('paper', () => {
  it('repeats a picture, whatever was drawn before', async () => {
    const { first, same, others } = await page.evaluate(() =>
      window.drawing.paperRepeats()
    )
    expect(same).toEqual(same.map(() => first))
    expect(others).not.toContain(first)
  })

  it('refuses bad values, and then draws as before', async () => {
    const { messages, before, after } = await page.evaluate(() =>
      window.drawing.paperAfterErrors()
    )
    const about = [
      'width',
      'seed',
      '"blue"',
      'disc radius',
      'polygon point',
      'lift',
      'letter size',
      'letter light',
      'halfway',
    ]
    expect(messages).toEqual(about.map((name) => expect.stringContaining(name)))
    expect(after).toBe(before)
  })
})

describe('press', () => {
  it('repeats a page, whatever was drawn before', async () => {
    const { first, same, others } = await page.evaluate(() =>
      window.drawing.pressRepeats()
    )
    expect(same).toEqual(same.map(() => first))
    expect(others).not.toContain(first)
  })

  it('shows panes as colored glass or in gray print', async () => {
    const { glass, print } = await page.evaluate(() => window.drawing.panes())
    const [red, blue, beside] = glass
    expect(red[0]).toBeGreaterThan(red[2] + 100)
    expect(blue[2]).toBeGreaterThan(blue[0] + 100)
    for (const color of [beside, ...print]) {
      expect(Math.max(...color) - Math.min(...color)).toBeLessThan(12)
    }
    expect(Math.min(...beside)).toBeGreaterThan(150)
  })

  it('tells the most panes that it takes apart', async () => {
    const colors = await page.evaluate(() => window.drawing.manyPanes())
    expect(colors).toHaveLength(2048)
    expect(colors).toEqual(colors.map((_, i) => (i % 2 ? 'blue' : 'red')))
  })

  it('has no step in the dark edge of its glass at 4K', async () => {
    const levels = await page.evaluate(() => window.drawing.fromTheEdge())
    const steps = levels.slice(1).map((level, i) => level - levels[i])
    // The dark edge fades: no step is larger than the one before, but for noise
    steps.slice(1).forEach((step, i) => {
      expect(step).toBeLessThanOrEqual(steps[i] + 2)
    })
  })

  it('refuses mistakes, and then draws as before', async () => {
    const { messages, before, after } = await page.evaluate(() =>
      window.drawing.pressAfterErrors()
    )
    const about = [
      'call begin() before drawing',
      'width',
      'light on the page',
      'touch',
      'at least one pane',
      'spill',
      '"red"',
      'heights of a veil',
      'amount of ink',
      'before the first picture',
      'another press',
    ]
    expect(messages).toEqual(about.map((name) => expect.stringContaining(name)))
    expect(after).toBe(before)
  })
})

describe('warmPrint', () => {
  it('repeats a picture, also after one of another size', async () => {
    const { first, same, others, small, smallAnew } = await page.evaluate(() =>
      window.drawing.printRepeats()
    )
    expect(same).toEqual(same.map(() => first))
    expect(others).not.toContain(first)
    expect(small).toBe(smallAnew)
  })

  it('stays inside its area and fills it to the edges', async () => {
    const { outside, edgeRed, edgeGreen } = await page.evaluate(() =>
      window.drawing.printOfArea()
    )
    expect(outside).toEqual([0, 0, 0])
    // Red up to the edge. Green lies beside it, and black outside
    expect(edgeRed[0]).toBeGreaterThan(100)
    expect(edgeGreen[1]).toBeLessThan(100)
  })

  it('changes no pixel at a strength of 0', async () => {
    const { before, after } = await page.evaluate(() =>
      window.drawing.printOfNoStrength()
    )
    expect(after).toBe(before)
  })
})
