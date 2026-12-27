import {
  copyFileSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import type { Browser, Page } from 'playwright'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import {
  isPlaying,
  lookAt,
  timeShown,
  untilPlaying,
  untilShown,
  type OpenPreview,
} from '@/e2e/helpers/previews'
import {
  createSceneFolder,
  EXAMPLE,
  type SceneFolder,
} from '@/e2e/helpers/scenes'
import { launchBrowser } from '@/launch'

/** One pixel, as a PNG file. */
const PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

const WORDS = '[{ "text": "Nelo", "start": 0.8, "end": 1.3, "line": 0 }]'

let browser: Browser
let folder: SceneFolder
let preview: OpenPreview | undefined

const inFolder = (name: string) => join(folder.path, name)
const save = (name: string, data: string | Buffer) =>
  writeFileSync(inFolder(name), data)
const image = (more = '') =>
  Buffer.concat([Buffer.from(PIXEL, 'base64'), Buffer.from(more)])

/** A scene that has a file of each kind beside it, and imports a module. */
function writeScene(changes = '{}'): string {
  const file = folder.change(
    'scene',
    `{ files: { ...crossing.files, sound: 'own.wav', words: 'own.json',
      images: { dot: 'dot.png' } }, ...(${changes}) }`
  )
  return file
}

const importing = (file: string, line: string) =>
  folder.write(file, `${line}\nexport { default } from './scene'\n`)

beforeAll(async () => {
  browser = await launchBrowser()
})
afterEach(async () => {
  await preview?.close()
  preview = undefined
  folder.remove()
})
afterAll(() => browser.close())

/** A preview of a folder with all the files, at picture 60. */
async function open(...[line, at]: [string?, number?]): Promise<Page> {
  folder = createSceneFolder()
  copyFileSync(join(dirname(EXAMPLE), 'sound.wav'), inFolder('own.wav'))
  save('own.json', WORDS)
  save('dot.png', image())
  save('helper.ts', 'export const helper = 1')
  writeScene()
  const entry = importing('entry', line ?? "import './helper'")
  // Else the system still reports these files as new when the page is open
  await new Promise((done) => setTimeout(done, 400))
  preview = await lookAt(browser, entry)
  const { page } = preview
  if (at !== undefined) {
    await untilShown(page)
    await page.locator('#slider').fill(String(at))
    await untilShown(page, at)
  }
  return page
}

/** Marks the page, and waits until another one has taken its place. */
async function reloadBy(page: Page, change: () => void): Promise<void> {
  await page.evaluate(() => Object.assign(window, { old: true }))
  change()
  await page.waitForFunction(() => !('old' in window))
}

describe('saving a file', () => {
  it('loads the page again at the same time, for each file in use', async () => {
    const page = await open(undefined, 60)
    const changes: [string, () => void][] = [
      ['entry', () => importing('entry', "import './helper' // again")],
      ['scene', () => writeScene('{ seed: 5 }')],
      ['helper', () => save('helper.ts', 'export const helper = 2')],
      ['words', () => save('own.json', WORDS.replace('Nelo', 'Mave'))],
      ['image', () => save('dot.png', image('more'))],
      [
        'sound',
        () => {
          copyFileSync(join(dirname(EXAMPLE), 'sound.wav'), inFolder('own.wav'))
        },
      ],
      [
        'replaced, as some editors save',
        () => {
          save('new', 'export const helper = 3')
          renameSync(inFolder('new'), inFolder('helper.ts'))
        },
      ],
    ]
    for (const [name, change] of changes) {
      await reloadBy(page, change)
      await untilShown(page, 60)
      expect(await isPlaying(page), name).toBe(false)
      expect(await timeShown(page), name).toBe('2.50')
    }
  })

  it('runs the new code of a file that was gone in between', async () => {
    const page = await open(
      "import { helper } from './helper'\nObject.assign(window, { helper })",
      60
    )
    await reloadBy(page, () => rmSync(inFolder('helper.ts')))
    expect(await errorText(page)).toContain('helper.ts')
    await reloadBy(page, () => save('helper.ts', 'export const helper = 4'))
    await untilShown(page, 60)
    expect(await page.evaluate(() => Reflect.get(window, 'helper'))).toBe(4)
  })

  it('leaves the page alone for a file that is not in use', async () => {
    const page = await open(undefined, 60)
    await page.evaluate(() => Object.assign(window, { old: true }))
    save('notes.txt', 'nothing')
    save('other.ts', 'export {}')
    await page.waitForTimeout(700)
    expect(await page.evaluate(() => 'old' in window)).toBe(true)
  })

  it('plays on if it played, also at another size', async () => {
    const page = await open(undefined, 24)
    await page.locator('#toggle').click()
    await untilPlaying(page, true)
    await reloadBy(page, () => writeScene('{ seed: 6 }'))
    await untilPlaying(page, true)
    await page.waitForTimeout(500)
    const time = Number(await timeShown(page))
    expect(time).toBeGreaterThan(1.4)
    expect(time).toBeLessThan(5)

    await page.getByRole('button', { name: 'Full size' }).click()
    await page.locator('canvas[width="1920"]').waitFor()
    await untilPlaying(page, true)
    expect(Number(await timeShown(page))).toBeGreaterThan(time)
  })
})

/** The number of the line that holds a text, from 1. */
const readLine = (name: string, text: string): number =>
  1 +
  readFileSync(inFolder(name), 'utf8')
    .split('\n')
    .findIndex((line) => line.includes(text))

const errorText = async (page: Page): Promise<string> => {
  await page.getByRole('alert').waitFor()
  return page.getByRole('alert').innerText()
}

describe('a scene with an error', () => {
  const THROWS = `{ create(stage) {
    const draw = crossing.create(stage)
    return (time) => {
      if (time > 3) throw new Error('the boat sank')
      draw(time)
    }
  } }`

  it('shows the message and the place, and goes on when it is fixed', async () => {
    const page = await open(undefined, 60)
    await reloadBy(page, () => writeScene(THROWS))
    await untilShown(page, 60)
    await page.locator('#slider').fill('100')

    const text = await errorText(page)
    expect(text).toContain('the boat sank')
    // The line of the file that was written, not of what the browser runs
    const line = readLine('scene.ts', "throw new Error('the boat sank')")
    expect(text).toMatch(new RegExp(`In scene\\.ts:${line}:\\d+`))
    expect(await page.locator('canvas').count()).toBe(0)

    await reloadBy(page, () => writeScene())
    await untilShown(page, 100)
    expect(await page.getByRole('alert').isVisible()).toBe(false)
  })

  it('can be left for a time without the error', async () => {
    const page = await open(undefined, 60)
    await reloadBy(page, () => writeScene(THROWS))
    await untilShown(page, 60)
    await page.locator('#slider').fill('72')
    await untilShown(page, 72)
    await page.keyboard.press('ArrowRight')
    await errorText(page)
    await page.keyboard.press('ArrowLeft')
    await untilShown(page, 72)
  })

  it.each<[string, string, () => void, string]>([
    [
      'a missing module',
      "import './lost'",
      () => save('lost.ts', ''),
      './lost',
    ],
    [
      'a module missing in another folder',
      "import '../lost-for-a-test'",
      () => writeFileSync(join(folder.path, '../lost-for-a-test.ts'), ''),
      '../lost-for-a-test',
    ],
    [
      'code that cannot be read',
      'const = 1',
      () => importing('entry', ''),
      '\nentry.ts:1:6: ERROR: Expected identifier',
    ],
    [
      'a module that throws',
      "\n\nthrow new Error('no wind')",
      () => importing('entry', ''),
      'In entry.ts:3:7',
    ],
  ])('is shown at the first load: %s', async (_name, line, fix, message) => {
    try {
      const page = await open(line)
      expect(await errorText(page)).toContain(message)
      await reloadBy(page, fix)
      await untilShown(page, 0)
    } finally {
      rmSync(join(folder.path, '../lost-for-a-test.ts'), { force: true })
    }
  })

  it('names a file that is missing, and goes on when it is there', async () => {
    const page = await open(undefined, 60)
    await reloadBy(page, () => rmSync(inFolder('own.json')))
    expect(await errorText(page)).toContain(
      'The file "own.json" of the scene is missing'
    )
    await reloadBy(page, () => save('own.json', '[{ "text": "Nelo" }]'))
    expect(await errorText(page)).toContain(
      'The start of word 1 ("Nelo") must be a number'
    )
    await reloadBy(page, () => save('own.json', WORDS))
    await untilShown(page, 60)
  })
})

describe('closing the preview', () => {
  it('leaves no server, and the page says so', async () => {
    const page = await open(undefined, 60)
    const address = page.url()
    expect((await fetch(address)).status).toBe(200)
    await preview?.stop()
    await expect(fetch(address)).rejects.toThrow('fetch failed')
    await page.getByText('The preview is no longer running').waitFor()
  })
})
