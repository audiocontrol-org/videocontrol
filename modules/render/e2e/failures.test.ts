import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openFrames } from '@/browser'
import {
  browsersRunning,
  killBrowsers,
  serversRunning,
} from '@/e2e/helpers/processes'
import {
  createSceneFolder,
  EXAMPLE,
  slowed,
  type SceneFolder,
} from '@/e2e/helpers/scenes'

const run = promisify(execFile)

/** Scenes that cannot be opened, and what the error has to say. */
const UNUSABLE: [name: string, changes: string, message: string][] = [
  ['sound', "{ files: { ...crossing.files, sound: 'gone.wav' } }", 'gone.wav'],
  [
    'words',
    "{ files: { ...crossing.files, words: 'gone.json' } }",
    'gone.json',
  ],
  [
    'font',
    "{ files: { ...crossing.files, fonts: { Jost: 'gone.woff2' } } }",
    'gone.woff2',
  ],
  [
    'image',
    "{ files: { ...crossing.files, images: { sky: 'gone.png' } } }",
    'gone.png',
  ],
]

const UNFIT: [name: string, changes: string, message: string][] = [
  [
    'short sound',
    '{ seconds: 9 }',
    'sound.wav" is not usable: it lasts 8.000 s, and the scene 9 s',
  ],
  [
    'no sound',
    '{ files: { ...crossing.files, sound: crossing.files.words } }',
    'words.json" is not usable',
  ],
  [
    'no font',
    '{ files: { ...crossing.files, fonts: { Jost: crossing.files.words } } }',
    'words.json" is not usable',
  ],
  [
    'quoted font',
    `{ files: { ...crossing.files, fonts: { 'My "Jost"': crossing.files.fonts.Jost } } }`,
    'needs a name without quote marks',
  ],
  [
    'nameless font',
    "{ files: { ...crossing.files, fonts: { '': crossing.files.fonts.Jost } } }",
    'needs a name without quote marks',
  ],
  [
    'error at the start',
    "{ create() { throw new Error('no wind today') } }",
    'no wind today',
  ],
  ['odd size', '{ width: 1279 }', 'The width must be even, not 1279'],
]

describe('a scene that cannot be opened', () => {
  let folder: SceneFolder
  beforeAll(() => {
    folder = createSceneFolder()
  })
  afterAll(() => folder.remove())

  it.each(UNUSABLE)('names a missing file: %s', async (name, changes, path) => {
    await expect(openFrames(folder.change(name, changes))).rejects.toThrow(
      `The file "${path}" of the scene is missing`
    )
  })

  it.each(UNFIT)('says what is wrong: %s', async (name, changes, message) => {
    await expect(
      openFrames(folder.change(name.replaceAll(' ', '-'), changes))
    ).rejects.toThrow(message)
  })

  it('names a scene that is not there, or that is no scene', async () => {
    await expect(openFrames(`${folder.path}/none.ts`)).rejects.toThrow(
      `There is no scene file ${folder.path}/none.ts`
    )
    await expect(
      openFrames(folder.write('empty', 'export const scene = 1'))
    ).rejects.toThrow('default export')
  })

  it('shows what Vite says about code that it cannot read', async () => {
    const broken = folder.write('broken', 'export default {{')
    await expect(openFrames(broken)).rejects.toThrow('Expected identifier')
    const lost = folder.write('lost', "import './nowhere'")
    await expect(openFrames(lost)).rejects.toThrow('./nowhere')
  })

  it('leaves no browser behind', async () => {
    expect(await browsersRunning()).toBe(0)
  })
})

describe('a scene that fails while it is drawn', () => {
  let folder: SceneFolder
  beforeAll(() => {
    folder = createSceneFolder()
  })
  afterAll(() => folder.remove())

  const DRAWN: [name: string, draw: string, message: string][] = [
    ['throws', "if (time > 0) throw new Error('the boat sank')", 'boat sank'],
    ['draws nothing', 'if (time > 0) return', 'it needs begin()'],
    [
      'uses another font',
      `if (time > 0) stage.paper.letters({ poly: [] },
        { color: '#000000', light: [1, 1, 1], font: 'Arial', size: 9 },
        [{ text: 'a', x: 0, y: 0, degrees: 0, light: 1 }])`,
      'The font "Arial" is not loaded',
    ],
    [
      'fails later',
      "if (time > 0) setTimeout(() => { throw new Error('too late') })",
      'too late',
    ],
  ]

  it.each(DRAWN)(
    'gives its error and stops: %s',
    async (name, code, message) => {
      const file = folder.change(
        name.replaceAll(' ', '-'),
        `{ create(stage) {
        const draw = crossing.create(stage)
        return (time) => { ${code}; draw(time) }
      } }`
      )
      const source = await openFrames(file)
      expect(await browsersRunning()).toBe(1)
      expect((await source.frame(0)).length).toBe(1920 * 1080 * 4)

      // A timer fails after its picture, and the next one reports it
      const more = async () => {
        for (let n = 1; n < 10; n++) await source.frame(n)
      }
      await expect(more()).rejects.toThrow(message)
      expect(await browsersRunning()).toBe(0)
      await expect(source.frame(0)).rejects.toThrow(message)
      await source.close()
    }
  )
})

describe('a browser that ends in the middle of a picture', () => {
  it('is an error, and nothing stays open', async () => {
    const folder = createSceneFolder()
    const file = folder.change('slow', slowed('time > 0 ? 5000 : 0'))
    try {
      const before = serversRunning()
      const source = await openFrames(file)
      expect(serversRunning()).toBe(before + 2)
      await source.frame(0)
      const failed = expect(source.frame(1)).rejects.toThrow(/closed|crashed/)
      await new Promise((resolve) => setTimeout(resolve, 500))
      await killBrowsers()
      await failed
      expect(await browsersRunning()).toBe(0)
      expect(serversRunning()).toBe(before)
      await expect(source.frame(0)).rejects.toThrow(/closed|crashed/)
      await source.close()
    } finally {
      folder.remove()
    }
  })
})

describe('what never ends', () => {
  let folder: SceneFolder
  beforeAll(() => {
    folder = createSceneFolder()
  })
  afterAll(() => folder.remove())

  /** Far more than the steps before the one that hangs need. */
  const limit = 5000

  it.each([
    [
      'code',
      '(await new Promise(() => {}), {})',
      'The code of the scene was not loaded after 5 s',
    ],
    [
      'create',
      '{ create() { while (true); } }',
      'The scene had not loaded its files and finished create() after 5 s',
    ],
  ])('is named while a scene opens: %s', async (name, changes, message) => {
    const before = serversRunning()
    const file = folder.change(name, changes)
    await expect(openFrames(file, { limit })).rejects.toThrow(message)
    expect(await browsersRunning()).toBe(0)
    expect(serversRunning()).toBe(before)
  })

  it('is named with the number and the time of its picture', async () => {
    const before = serversRunning()
    const file = folder.change('picture', slowed('time > 0 ? 1e9 : 0'))
    const source = await openFrames(file, { limit })
    await source.frame(0)
    await expect(source.frame(100)).rejects.toThrow(
      'Picture 100 (4.17 s) was not finished after 5 s'
    )
    expect(await browsersRunning()).toBe(0)
    expect(serversRunning()).toBe(before)
  })
})

describe('openFrames', () => {
  it('refuses pictures outside of the scene and goes on', async () => {
    const source = await openFrames(EXAMPLE)
    try {
      await expect(source.frame(192)).rejects.toThrow('no picture 192')
      await expect(source.frame(0)).resolves.toBeInstanceOf(Buffer)
    } finally {
      await source.close()
    }
    await expect(source.frame(0)).rejects.toThrow('are closed')
  })

  /** Runs in a process of its own, which ends only when nothing is left open. */
  const openAlone = (
    sceneFile: string,
    env: Record<string, string> = {},
    kind = 'export'
  ) =>
    run(
      process.execPath,
      ['--import', 'tsx', 'e2e/helpers/openAndClose.ts', sceneFile, kind],
      {
        cwd: fileURLToPath(new URL('..', import.meta.url)),
        env: { ...process.env, ...env },
        timeout: 20_000,
        // Vite would end the process well on a gentler signal
        killSignal: 'SIGKILL',
      }
    )

  it('leaves nothing open', async () => {
    const { stdout } = await openAlone(EXAMPLE)
    expect(stdout).toContain('opened and closed')
  })

  it('leaves nothing open after a preview either', async () => {
    const { stdout } = await openAlone(EXAMPLE, {}, 'preview')
    expect(stdout).toContain('opened and closed')
  })

  it('runs a scene only in the page, also what is outside of create()', async () => {
    const folder = createSceneFolder()
    // Node has no such canvas, and the timer would keep it from ending
    const file = folder.change(
      'busy',
      '(new OffscreenCanvas(4, 4), setInterval(() => {}, 10), {})'
    )
    try {
      expect((await openAlone(file)).stdout).toContain('opened and closed')
    } finally {
      folder.remove()
    }
  })

  it('leaves nothing open without a browser, and says how to get it', async () => {
    const { stdout } = await openAlone(EXAMPLE, {
      PLAYWRIGHT_BROWSERS_PATH: '/nowhere',
    })
    expect(stdout).toMatch(
      /failed: .*Install it with "npx playwright@[\d.]+ install chromium"/
    )
  })
})
