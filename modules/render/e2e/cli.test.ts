import {
  chmodSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { openFrames } from '@/browser'
import { timeText } from '@/clock'
import { preview } from '@/commands'
import { clickTimes } from '@/e2e/helpers/clicks'
import { start, type Started } from '@/e2e/helpers/command'
import { sha256 } from '@/e2e/helpers/hash'
import {
  createSceneFolder,
  slowed,
  type SceneFolder,
} from '@/e2e/helpers/scenes'
import { countFrames, runMediaTool } from '@/test/media/ffmpeg'

const SMALL = 'width: 320, height: 180'
const EARLIER = 'an earlier file'
const WAIT = { timeout: 20_000 }

let folder: SceneFolder
/** What is in the folder of the scenes before a test. */
let before: string[]
let started: Started | undefined

const at = (name: string) => join(folder.path, name)
const added = () =>
  readdirSync(folder.path).filter((name) => !before.includes(name))
const run = (args: string[], env?: Record<string, string>) => {
  started = start(folder.path, args, env)
  return started
}

beforeAll(() => {
  folder = createSceneFolder('mein Stück ')
  folder.change('scene', `{ ${SMALL} }`)
  folder.change('slow', `{ ${SMALL}, ...${slowed('50')} }`)
  folder.change('stuck', `{ ${SMALL}, ...${slowed('time > 0 ? 1e9 : 0')} }`)
})
beforeEach(() => {
  before = readdirSync(folder.path)
})
afterEach(async () => {
  // Only a test that has failed leaves it running
  const processes = (await started?.running()) ?? []
  for (const { pid } of processes) process.kill(pid, 'SIGKILL')
  await started?.ended
  started = undefined
  for (const name of added()) rmSync(at(name), { recursive: true })
})
afterAll(() => folder.remove())

describe('videocontrol render', () => {
  it('writes the pictures and the sound of a range', async () => {
    const args = [
      'render',
      '--from',
      '2.5',
      '--to',
      '3.5',
      '--out',
      'ein é.mp4',
    ]
    const { status, out, err, left } = await run(args).ended
    expect(err).toMatch(/^Drawing 24 pictures with .+\n24 of 24 pictures\n$/)
    expect(out).toBe(`${at('ein é.mp4')}\n`)
    expect({ status, left }).toEqual({ status: 0, left: [] })
    expect(added()).toHaveLength(1)

    expect(countFrames(out.trim())).toBe(24)
    const clicks = clickTimes(out.trim())
    expect(clicks).toHaveLength(1)
    expect(clicks[0]).toBeCloseTo(0.5, 2)
  })

  it('replaces an earlier file when all is done', async () => {
    writeFileSync(at('a.mp4'), EARLIER)
    const args = ['render', 'scene.ts', '--to', '0.5', '--out', 'a.mp4']
    expect((await run(args).ended).status).toBe(0)
    expect(countFrames(at('a.mp4'))).toBe(12)
    expect(added()).toEqual(['a.mp4'])
  })
})

describe('videocontrol frame', () => {
  it('writes the raw picture that a time in the preview stands for', async () => {
    const source = await openFrames(at('scene.ts'))
    const time = timeText(100, source.scene)
    const raw = await source.frame(100).finally(source.close)

    // ffmpeg would take this name for a row of pictures
    const args = ['frame', '--at', time, '--out', 'picture %d.png']
    const { status, out, err, left } = await run(args).ended
    expect({ status, err, left }).toEqual({ status: 0, err: '', left: [] })
    expect(out).toBe(`${at('picture %d.png')}\n`)
    expect(added()).toEqual(['picture %d.png'])

    const png = readFileSync(at('picture %d.png'))
    writeFileSync(at('copy.png'), png)
    const pixels = runMediaTool('ffmpeg', [
      ...['-i', at('copy.png'), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'],
    ])
    expect(sha256(pixels)).toBe(sha256(raw))
  })
})

describe('videocontrol preview', () => {
  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
  ] as const)('serves the page until %s', async (signal, status) => {
    const { firstLine, interrupt, ended } = run(['preview', '--no-open'])
    const url = await firstLine
    expect(await (await fetch(url)).text()).toContain('id="slider"')
    interrupt(signal)
    const result = await ended
    expect(result).toMatchObject({ status, out: `${url}\n`, left: [] })
    await expect(fetch(url)).rejects.toThrow()
  })

  /** Runs the command here, where nothing can open the user's browser. */
  async function previewHere(open: boolean, openInBrowser = async () => {}) {
    const stopping = new AbortController()
    const opened: string[] = []
    let out = ''
    let err = ''
    const ended = preview(
      { sceneFile: at('scene.ts'), open },
      {
        out: { write: (text) => (out += text) },
        err: {
          write(text) {
            err += text
          },
        },
        stop: stopping.signal,
        async openInBrowser(url) {
          opened.push(url)
          await openInBrowser()
        },
      }
    )
    await vi.waitUntil(() => err.includes('Ctrl+C'), WAIT)
    // What it does after that line, it does before this
    await new Promise((done) => setImmediate(done))
    expect((await fetch(out.trim())).status).toBe(200)
    stopping.abort()
    await expect(ended).rejects.toThrow('aborted')
    await expect(fetch(out.trim())).rejects.toThrow()
    return { opened, out, err }
  }

  it('opens the address in the browser, unless it must not', async () => {
    const { opened, out } = await previewHere(true)
    expect(opened).toEqual([out.trim()])
    expect((await previewHere(false)).opened).toEqual([])
  })

  it('goes on when no browser can be opened, and says so', async () => {
    const { err } = await previewHere(true, () =>
      Promise.reject(new Error('no such program'))
    )
    expect(err).toContain('could not be opened (no such program)')
  })
})

describe('a command that cannot be done', () => {
  beforeAll(() => {
    const without = (files: string) =>
      `{ ${SMALL}, files: { ...crossing.files, ${files} } }`
    folder.change('no sound', without("sound: 'gone.wav'"))
    folder.change('no words', without("words: 'gone.json'"))
    folder.change('no font', without("fonts: { Jost: 'gone.woff2' }"))
    folder.change('own', without("images: { sky: 'own.png' }"))
    folder.write('broken', 'export default {{')
    folder.write(
      'sinking',
      `import { defineScene } from '@videocontrol/scene'
import good from './scene'
export default defineScene({
  ...good,
  create: () => () => {
    throw new Error('the boat sank')
  },
})
`
    )
  })

  const FRAME = ['--at', '1', '--out', 'a.png']

  it.each<[string, string[], RegExp]>([
    ['command', ['rendr'], /^There is no command "rendr".*--help"\.$/],
    ['option', ['render', '--form', '1'], /^"render" has no option --form/],
    ['value', ['frame', '--at'], /^--at needs a value, such as --at 82\.6$/],
    [
      'scene',
      ['frame', 'gone.ts', ...FRAME],
      /^There is no scene file .*gone\.ts$/,
    ],
    ['sound', ['frame', 'no sound.ts', ...FRAME], /"gone\.wav".* is missing/],
    ['words', ['frame', 'no words.ts', ...FRAME], /"gone\.json".* is missing/],
    ['font', ['frame', 'no font.ts', ...FRAME], /"gone\.woff2".* is missing/],
    [
      'time',
      ['frame', '--at', '8', '--out', 'a.png'],
      /before the end of the scene, which is 8 s long, not 8$/,
    ],
    [
      'folder',
      ['render', '--out', 'gone/a.mp4'],
      /^There is no folder .*gone to write to$/,
    ],
    ['ending', ['render', '--out', 'a.mov'], /must end in \.mp4: a\.mov$/],
    [
      'code',
      ['frame', 'sinking.ts', ...FRAME],
      /^the boat sank\nat sinking\.ts:6:11$/,
    ],
    [
      'syntax',
      ['render', 'broken.ts', '--out', 'a.mp4'],
      /^Transform failed.*\nbroken\.ts:1:16: ERROR: Expected identifier/,
    ],
  ])('names the wrong %s in one message', async (_what, args, message) => {
    const { status, out, err, left } = await run(args).ended
    expect(err).toMatch(/^Error: .*\n$/s)
    expect(err.slice('Error: '.length).trimEnd()).toMatch(message)
    // No stack of this tool, its server or the browser
    expect(err).not.toMatch(/^\s+at |node_modules|http:/m)
    expect({ status, out, left }).toEqual({ status: 1, out: '', left: [] })
    expect(added()).toEqual([])
  })

  it('says how to install ffmpeg and the browser', async () => {
    const nowhere = { PATH: folder.path }
    const render = ['render', '--out', 'a.mp4']
    const ffmpeg = await run(render, nowhere).ended
    expect(ffmpeg.err).toMatch(/\nError: ffmpeg is not installed.*install.*\n$/)
    const browser = await run(render, { PLAYWRIGHT_BROWSERS_PATH: '/nowhere' })
      .ended
    expect(browser.err).toMatch(/^Error: .*"npx playwright@.*chromium"\.\n$/)
    expect([ffmpeg.status, browser.status]).toEqual([1, 1])
    expect(ffmpeg.left).toEqual([])
    // Playwright makes two empty folders before it looks for the browser
    expect(browser.left.filter((one) => !/^playwright/.test(one))).toEqual([])
    expect(added()).toEqual([])
  })

  it('replaces no file of the scene, whatever its name', async () => {
    const image = runMediaTool('ffmpeg', [
      ...['-f', 'lavfi', '-i', 'color=red:size=2x2', '-frames:v', '1'],
      ...['-c:v', 'png', '-f', 'image2pipe', '-'],
    ])
    writeFileSync(at('own.png'), image)
    const args = ['frame', 'own.ts', '--at', '1', '--out', './own.png']
    const { status, err } = await run(args).ended
    expect(status).toBe(1)
    expect(err).toMatch(/own\.png is a file of the scene/)
    expect(readFileSync(at('own.png')).equals(image)).toBe(true)
  })

  it('names a folder that cannot be written to', async () => {
    const locked = createSceneFolder()
    chmodSync(locked.path, 0o555)
    try {
      const out = join(locked.path, 'a.mp4')
      const { status, err } = await run(['render', '--out', out]).ended
      expect(status).toBe(1)
      expect(err).toBe(
        `Error: The folder ${locked.path} cannot be written to\n`
      )
    } finally {
      chmodSync(locked.path, 0o755)
      locked.remove()
    }
  })
})

describe('a render that ends early', () => {
  /** Starts one over an earlier file, and waits until it has begun to write. */
  async function begin() {
    writeFileSync(at('a.mp4'), EARLIER)
    const command = run(['render', 'slow.ts', '--out', 'a.mp4'])
    const unfinished = /^a\.unfinished-\d+\.mp4$/
    await vi.waitUntil(
      () => added().some((name) => unfinished.test(name)),
      WAIT
    )
    const running = await command.running()
    // Or the check that nothing is left would look for the wrong thing
    expect(running.some((one) => /chrom/i.test(one.command))).toBe(true)
    const ffmpeg = running.find((one) => /^ffmpeg/.test(one.command))
    if (!ffmpeg) throw new Error('ffmpeg is not running')
    return { ...command, ffmpeg }
  }

  function expectEarlierFile(): void {
    expect(readFileSync(at('a.mp4'), 'utf8')).toBe(EARLIER)
    expect(added()).toEqual(['a.mp4'])
  }

  it.each<[string, NodeJS.Signals[], number]>([
    ['Ctrl+C', ['SIGINT'], 130],
    ['SIGTERM', ['SIGTERM'], 143],
    // Two different ones, because equal ones may arrive as one
    ['a second signal', ['SIGINT', 'SIGTERM'], 130],
  ])('leaves only the earlier file on %s', async (_name, signals, status) => {
    const { ffmpeg, interrupt, ended } = await begin()
    // So that it is not enough to wait until ffmpeg ends by itself
    process.kill(ffmpeg.pid, 'SIGSTOP')
    for (const signal of signals) interrupt(signal)
    const result = await ended
    expect(result).toMatchObject({ status, out: '', left: [] })
    expect(result.err).not.toContain('Error')
    expectEarlierFile()
  })

  it('leaves only the earlier file when ffmpeg fails', async () => {
    const { ffmpeg, ended } = await begin()
    process.kill(ffmpeg.pid, 'SIGKILL')
    const { status, err, left } = await ended
    expect({ status, left }).toEqual({ status: 1, left: [] })
    expect(err).toMatch(/\nError: ffmpeg failed \(SIGKILL\)/)
    expectEarlierFile()
  })

  it('can be stopped while a picture of the scene never ends', async () => {
    const args = ['render', 'stuck.ts', '--out', 'a.mp4']
    const { running, interrupt, ended } = run(args)
    const busy = async () =>
      (await running()).some(({ command }) => /^ffmpeg/.test(command))
    await vi.waitUntil(busy, WAIT)
    // Long enough to be in the second picture
    await new Promise((done) => setTimeout(done, 500))
    interrupt('SIGINT')
    expect(await ended).toMatchObject({ status: 130, left: [] })
    expect(added()).toEqual([])
    expect(existsSync(at('a.mp4'))).toBe(false)
  })
})

it('gives help with an example, also without a command', async () => {
  for (const args of [[], ['--help']]) {
    const { status, out, err } = await run(args).ended
    expect({ status, err }).toEqual({ status: 0, err: '' })
    expect(out).toContain('Example:\n  videocontrol render --from 62')
  }
})
