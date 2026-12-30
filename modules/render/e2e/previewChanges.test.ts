import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import type { Browser, Page } from 'playwright'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import {
  isPlaying,
  lookAt,
  reloadBy,
  timeShown,
  untilLater,
  untilPlaying,
  untilShown,
  watchChanges,
  type OpenPreview,
} from '@/e2e/helpers/previews'
import {
  createAnimationFolder,
  EXAMPLE,
  PARENT,
  type AnimationFolder,
} from '@/e2e/helpers/animations'
import { launchBrowser } from '@/launch'
import { CHANGES_ROUTE } from '@/previewRoutes'

/** One pixel, as a PNG file. */
const PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

const WORDS = '[{ "text": "Nelo", "start": 0.8, "end": 1.3, "line": 0 }]'

let browser: Browser
let folder: AnimationFolder
let preview: OpenPreview | undefined

const inFolder = (name: string) => join(folder.path, name)
const save = (name: string, data: string | Buffer) =>
  writeFileSync(inFolder(name), data)
const image = (more = '') =>
  Buffer.concat([Buffer.from(PIXEL, 'base64'), Buffer.from(more)])

/** An animation that has a file of each kind beside it, and imports a module. */
function writeAnimation(changes = '{}'): string {
  const file = folder.change(
    'animation',
    `{ files: { ...crossing.files, sound: 'own.wav', words: 'own.json',
      images: { dot: 'dot.png' } }, ...(${changes}) }`
  )
  return file
}

/** The file that is previewed. Without an animation of its own it has that one. */
const writeEntry = (code: string) =>
  folder.write(
    'entry',
    code.includes('export default')
      ? code
      : `${code}\nexport { default } from './animation'\n`
  )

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
async function open(
  ...[line, at, how]: [string?, number?, Parameters<typeof lookAt>[2]?]
): Promise<Page> {
  folder = createAnimationFolder()
  copyFileSync(join(dirname(EXAMPLE), 'sound.wav'), inFolder('own.wav'))
  save('own.json', WORDS)
  save('dot.png', image())
  save('helper.ts', 'export const helper = 1')
  writeAnimation()
  const entry = writeEntry(line ?? "import './helper'")
  // Else the system still reports these files as new when the page is open
  await new Promise((done) => setTimeout(done, 400))
  preview = await lookAt(browser, entry, how)
  const { page } = preview
  if (at !== undefined) {
    await untilShown(page)
    await page.locator('#slider').fill(String(at))
    await untilShown(page, at)
  }
  return page
}

declare global {
  interface Window {
    /** Set by an animation that is being started. */
    created?: boolean
    contexts: AudioContext[]
  }
}

/** Saves a file that is not in use, and waits until the page has dealt with it. */
async function saveUnused(page: Page, name: string): Promise<void> {
  const before = await page.evaluate(() => window.changes)
  save(name, 'export {}')
  await page.waitForFunction((before) => window.changes > before, before)
}

describe('saving a file', () => {
  it('loads the page again at the same time, for each file in use', async () => {
    const page = await open(undefined, 60)
    const changes: [string, () => void][] = [
      ['entry', () => writeEntry("import './helper' // again")],
      ['animation', () => writeAnimation('{ seed: 5 }')],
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
    const page = await open(undefined, 60, { prepare: watchChanges })
    for (const name of ['notes.txt', 'other.ts']) {
      await saveUnused(page, name)
      expect(await page.evaluate(() => window.leaving), name).toBe(false)
    }
  })

  it('plays on if it played, also at another size', async () => {
    const page = await open(undefined, 24)
    await page.locator('#toggle').click()
    await untilPlaying(page, true)
    await reloadBy(page, () => writeAnimation('{ seed: 6 }'))
    await untilPlaying(page, true)
    await untilLater(page, 1.4)
    const time = Number(await timeShown(page))
    expect(time).toBeLessThan(5)

    await page.getByRole('button', { name: 'Full size' }).click()
    await page.locator('canvas[width="1920"]').waitFor()
    await untilPlaying(page, true)
    await untilLater(page, time)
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

describe('an animation with an error', () => {
  const THROWS = `{ create(stage) {
    const draw = crossing.create(stage)
    return (time) => {
      if (time > 3) throw new Error('the boat sank')
      draw(time)
    }
  } }`

  it('shows the message and the place, and goes on when it is fixed', async () => {
    const page = await open(undefined, 60)
    await reloadBy(page, () => writeAnimation(THROWS))
    await untilShown(page, 60)
    await page.locator('#slider').fill('100')

    const text = await errorText(page)
    expect(text).toContain('the boat sank')
    // The line of the file that was written, not of what the browser runs
    const line = readLine('animation.ts', "throw new Error('the boat sank')")
    expect(text).toMatch(new RegExp(`In animation\\.ts:${line}:\\d+`))
    expect(await page.locator('canvas').count()).toBe(0)

    await reloadBy(page, () => writeAnimation())
    await untilShown(page, 100)
    expect(await page.getByRole('alert').isVisible()).toBe(false)
  })

  it('can be left for a time without the error', async () => {
    const page = await open(undefined, 60)
    await reloadBy(page, () => writeAnimation(THROWS))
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
      () => writeFileSync(join(folder.path, '../lost-for-a-test.tsx'), ''),
      '../lost-for-a-test',
    ],
    [
      'a module missing in a folder that is there',
      "import '../lost-parts'",
      () => writeFileSync(join(folder.path, '../lost-parts/index.tsx'), ''),
      '../lost-parts',
    ],
    [
      'code that cannot be read',
      'const = 1',
      () => writeEntry(''),
      ' entry.ts:1:6: ERROR: Expected identifier',
    ],
    [
      'a module that throws',
      "\n\nthrow new Error('no wind')",
      () => writeEntry(''),
      'In entry.ts:3:7',
    ],
  ])('is shown at the first load: %s', async (_name, line, fix, message) => {
    const parts = join(PARENT, 'lost-parts')
    mkdirSync(parts, { recursive: true })
    try {
      const page = await open(line)
      // Not at once, as a late report of the system loads the page again
      await page.getByRole('alert').getByText(message).waitFor()
      await reloadBy(page, fix)
      await untilShown(page, 0)
    } finally {
      rmSync(parts, { recursive: true })
      rmSync(join(PARENT, 'lost-for-a-test.tsx'), { force: true })
    }
  })

  it('names a file that is missing, and goes on when it is there', async () => {
    const page = await open(undefined, 60)
    await reloadBy(page, () => rmSync(inFolder('own.json')))
    expect(await errorText(page)).toContain(
      'The file "own.json" of the animation is missing'
    )
    await reloadBy(page, () => save('own.json', '[{ "text": "Nelo" }]'))
    expect(await errorText(page)).toContain(
      'The start of word 1 ("Nelo") must be a number'
    )
    await reloadBy(page, () => save('own.json', WORDS))
    await untilShown(page, 60)
  })
})

/** Keeps every context for sound that the page makes. */
const watchContexts = (page: Page) =>
  page.addInitScript(() => {
    window.contexts = []
    window.AudioContext = new Proxy(AudioContext, {
      construct(target, args) {
        const context: AudioContext = Reflect.construct(target, args)
        window.contexts.push(context)
        return context
      },
    })
  })

/** The animation, which does something else before each picture. */
const drawing = (code: string) => `import animation from './animation'
export default { ...animation, create(stage) {
  const draw = animation.create(stage)
  return (time) => {
    ${code}
    draw(time)
  }
} }
`

/** The animation with an error at 3 s. */
const LATE = drawing("if (time > 3) throw new Error('the real one')")

/** Opens that animation with a module that Vite cannot read, but it can do without. */
const openWithProblem = (): Promise<Page> =>
  open(`import('./broken').catch(() => undefined)\n${LATE}`, 60, {
    async prepare(page) {
      save('broken.ts', 'const = 1')
      await watchChanges(page)
    },
  })

describe('an error with something else', () => {
  it('is shown with its place in a module of another folder', async () => {
    const shared = createAnimationFolder()
    const parts = join(shared.path, 'parts (1)')
    mkdirSync(parts)
    writeFileSync(
      join(parts, 'sail.ts'),
      `export interface Sail { at: number }

export function sail({ at }: Sail): void {
  if (at > 3) throw new Error('the sail is torn')
}
`
    )
    const from = `../${basename(shared.path)}/parts (1)/sail`
    try {
      const page = await open(
        `import { sail } from '${from}'
${drawing('sail({ at: time })')}`,
        60
      )
      await page.locator('#slider').fill('100')
      await page.getByRole('alert').waitFor()
      expect(await page.locator('#place').innerText()).toBe(
        `In ${from}.ts:4:21`
      )
    } finally {
      shared.remove()
    }
  })

  it('is shown beside a problem of Vite that did not stop the animation', async () => {
    const page = await openWithProblem()
    // Another tab, or this one after a break, takes nothing away
    await page.evaluate(
      (route) =>
        new Promise((done) => (new EventSource(route).onmessage = done)),
      CHANGES_ROUTE
    )
    await page.locator('#slider').fill('100')
    const text = await errorText(page)
    expect(text).toContain('the real one')
    expect(text).toMatch(/In entry\.ts:\d+:\d+/)
    expect(text).toContain('broken.ts:1:6')
  })

  it('is shown only with the problems of its own load', async () => {
    const page = await open(`import 'a-package-for-a-test'\n${LATE}`)
    expect(await errorText(page)).toContain('a-package-for-a-test')
    // The system does not report what is installed, so the user loads again
    const place = inFolder('node_modules/a-package-for-a-test')
    mkdirSync(place, { recursive: true })
    writeFileSync(join(place, 'package.json'), '{ "main": "index.js" }')
    writeFileSync(join(place, 'index.js'), '')
    await page.reload()
    await untilShown(page)
    await page.locator('#slider').fill('100')
    const text = await errorText(page)
    expect(text).toContain('the real one')
    expect(text).not.toContain('a-package-for-a-test')
  })

  it('keeps a problem when a file that is not in use is saved', async () => {
    const page = await openWithProblem()
    await saveUnused(page, 'notes.txt')
    await page.locator('#slider').fill('100')
    expect(await errorText(page)).toContain('broken.ts:1:6')
  })

  it.each([
    ['while it loads', "void Promise.reject(new Error('astray'))", ''],
    ['when it starts', '', "void Promise.reject(new Error('astray'))"],
  ])('stops a sound that should play: %s', async (_name, early, late) => {
    const page = await open('', 24, { prepare: watchContexts })
    const change = () => {
      writeAnimation(`{ create(stage) {
        window.created = true
        ${late}
        return crossing.create(stage)
      } }`)
      writeEntry(early)
    }
    await page.locator('#toggle').click()
    await untilPlaying(page, true)
    await reloadBy(page, change)
    await page.getByRole('alert').getByText('astray').waitFor()
    // The page starts the sound in the same task as the animation, if at all
    await page.waitForFunction(() => window.created)
    await page.waitForFunction(() =>
      window.contexts.every(({ state }) => state === 'closed')
    )
    expect(await page.locator('canvas').count()).toBe(0)
    expect(await page.locator('#toggle').isDisabled()).toBe(true)
  })

  it('shows a saved view that is not usable, but only once', async () => {
    const page = await open(undefined, undefined, { saved: '{}' })
    expect(await errorText(page)).toContain('The saved view is not usable')
    await page.reload()
    await untilShown(page, 0)
  })

  it('shows such a view without the problems of an earlier load', async () => {
    const page = await open("import './lost'")
    expect(await errorText(page)).toContain('./lost')
    await page.addInitScript(() => {
      for (const name of Object.keys(sessionStorage)) {
        sessionStorage.setItem(name, '{}')
      }
    })
    await page.reload()
    const text = await errorText(page)
    expect(text).toContain('The saved view is not usable')
    expect(text).not.toContain('./lost')
  })
})

describe('loading the page again', () => {
  it('keeps the view, also before the server has said anything', async () => {
    const page = await open(undefined, undefined, {
      view: { seconds: 2.5, playing: false, scale: 1, exact: true },
    })
    await untilShown(page, 60)
    let answers = false
    const asked = new Promise<void>((resolve) => {
      void page.route(`**${CHANGES_ROUTE}`, async (route) => {
        if (answers) await route.continue()
        resolve()
      })
    })
    await page.reload()
    await asked
    answers = true
    await page.reload()
    await untilShown(page, 60)
    expect(await page.locator('canvas').getAttribute('width')).toBe('1920')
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
