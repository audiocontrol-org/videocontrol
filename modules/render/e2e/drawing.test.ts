import { fileURLToPath } from 'node:url'
import type { Browser, Page } from 'playwright'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { EXAMPLE } from '@/e2e/helpers/scenes'
import example from '@/examples/crossing/scene'
import { launchBrowser } from '@/launch'
import { startServer, type SceneServer } from '@/server'

const DRAWING = fileURLToPath(new URL('page/drawing.ts', import.meta.url))

let server: SceneServer
let browser: Browser
let page: Page

beforeAll(async () => {
  server = await startServer(EXAMPLE)
  browser = await launchBrowser()
  page = await browser.newPage()
  await page.goto(server.pageUrl)
  await page.addScriptTag({
    type: 'module',
    url: `${server.origin}/@fs${encodeURI(DRAWING)}`,
  })
})

afterAll(async () => {
  await browser.close()
  await server.close()
})

describe('createMeasure', () => {
  it('measures in the given font and size', async () => {
    const { whole, half, other } = await page.evaluate(
      (path) => window.drawing.widths(path),
      example.files.fonts.Jost
    )
    expect(whole).toBeGreaterThan(60)
    expect(half).toBeCloseTo(whole / 2, 0)
    expect(Math.abs(other - whole)).toBeGreaterThan(5)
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
