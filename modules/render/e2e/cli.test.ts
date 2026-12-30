import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fingerprintOf } from '@videocontrol/command'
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
import { start, type Started } from '@/e2e/helpers/command'
import { sha256 } from '@/e2e/helpers/hash'
import { signalAll } from '@/e2e/helpers/processes'
import {
  createAnimationFolder,
  EXAMPLE,
  slowed,
  type AnimationFolder,
} from '@/e2e/helpers/animations'
import { PATIENCE } from '@/interrupt'
import { listenLocally } from '@/listen'
import { clickTimes } from '@/test/media/clicks'
import { countFrames, runMediaTool } from '@/test/media/ffmpeg'

const SMALL = 'width: 320, height: 180'
const EARLIER = 'an earlier file'
const WAIT = { timeout: 20_000 }

let folder: AnimationFolder
/** What is in the folder of the animations before a test. */
let before: string[]
let started: Started[] = []

const at = (name: string) => join(folder.path, name)
const added = () =>
  readdirSync(folder.path).filter((name) => !before.includes(name))
const run = (args: string[], env?: Record<string, string>) => {
  const command = start(folder.path, args, env)
  started.push(command)
  return command
}

const redImage = () =>
  runMediaTool('ffmpeg', [
    ...['-f', 'lavfi', '-i', 'color=red:size=2x2', '-frames:v', '1'],
    ...['-c:v', 'png', '-f', 'image2pipe', '-'],
  ])

beforeAll(() => {
  folder = createAnimationFolder('mein Stück ')
  folder.change('animation', `{ ${SMALL} }`)
  folder.change('slow', `{ ${SMALL}, ...${slowed('50')} }`)
})
beforeEach(() => {
  before = readdirSync(folder.path)
})
afterEach(async () => {
  // Only a test that has failed leaves it running
  await Promise.all(started.map((command) => command.end()))
  started = []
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
    // Git ignores the folder of these animations
    expect(err).toMatch(
      /^Not all .+ is committed.+\nDrawing 24 pictures with .+\n24 of 24 pictures\n$/
    )
    expect(out).toBe(`${at('ein é.mp4')}\n`)
    expect({ status, left }).toEqual({ status: 0, left: [] })
    expect(added()).toHaveLength(2)

    expect(countFrames(out.trim())).toBe(24)
    const clicks = clickTimes(out.trim())
    expect(clicks).toHaveLength(1)
    expect(clicks[0]).toBeCloseTo(0.5, 2)
  })

  it('replaces an earlier file when all is done', async () => {
    writeFileSync(at('a.mp4'), EARLIER)
    const args = ['render', 'animation.ts', '--to', '0.5', '--out', 'a.mp4']
    expect((await run(args).ended).status).toBe(0)
    expect(countFrames(at('a.mp4'))).toBe(12)
    expect(added()).toEqual(['a.mp4', 'a.mp4.json'])
  })
})

describe('what a video was made from', () => {
  const noted = () => JSON.parse(readFileSync(at('a.mp4.json'), 'utf8'))

  it('is written beside it, with the pictures that were really drawn', async () => {
    // Both times are between two pictures
    const args = ['render', '--from', '1.01', '--to', '1.1', '--out', 'a.mp4']
    expect((await run(args).ended).status).toBe(0)
    const { video, sources, files, pictures } = noted()
    expect(video).toBe(await fingerprintOf(at('a.mp4')))
    expect(pictures).toEqual({
      first: 24,
      count: countFrames(at('a.mp4')),
      frameRate: 24,
    })
    expect(sources).toEqual({
      commit: expect.stringMatching(/^[0-9a-f]{40}$/),
      changed: true,
    })
    const names = Object.keys(files)
    for (const name of ['sound.wav', 'jost', 'pnpm-lock.yaml']) {
      const file =
        names.find((path) => path.toLowerCase().includes(name)) ?? 'missing'
      expect(files[file]).toBe(await fingerprintOf(at(file)))
    }
  })

  it('stays with the earlier video when another render is stopped', async () => {
    await run(['render', '--to', '0.5', '--out', 'a.mp4']).ended
    const second = run(['render', 'slow.ts', '--out', 'a.mp4'])
    await vi.waitUntil(() => added().length > 2, WAIT)
    second.interrupt('SIGINT')
    expect((await second.ended).status).toBe(130)
    expect(added()).toEqual(['a.mp4', 'a.mp4.json'])
    expect(noted().video).toBe(await fingerprintOf(at('a.mp4')))
  })
})

describe('two renders to one output', () => {
  it('both write a whole file, and one of them stays', async () => {
    const args = ['render', '--to', '0.5', '--out', 'a.mp4']
    const results = await Promise.all([run(args).ended, run(args).ended])
    for (const { status, left } of results) {
      expect({ status, left }).toEqual({ status: 0, left: [] })
    }
    expect(added()).toEqual(['a.mp4', 'a.mp4.json'])
    expect(countFrames(at('a.mp4'))).toBe(12)
  })
})

describe('an animation that is named through a linked folder', () => {
  const OWN = 'deep/own.png'

  beforeAll(() => {
    // From the link, "../" leads to another place than from the folder itself
    mkdirSync(at('deep/inner'), { recursive: true })
    symlinkSync(at('deep/inner'), at('link'))
    copyFileSync(join(dirname(EXAMPLE), 'sound.wav'), at('deep/song.wav'))
    writeFileSync(at(OWN), redImage())
    folder.write(
      'deep/inner/animation',
      `import good from '../../animation'
const { words, fonts } = good.files
export default {
  ...good,
  files: {
    sound: '../song.wav',
    words: '../../' + words,
    fonts: { Jost: '../../' + fonts.Jost },
    images: { own: '../own.png' },
  },
}
`
    )
  })

  it('has the same sound as in the preview', async () => {
    const args = ['render', 'link/animation.ts', '--from', '2.5', '--to', '3.5']
    const { status, err } = await run([...args, '--out', 'a.mp4']).ended
    expect(err).not.toContain('Error')
    expect(status).toBe(0)
    expect(clickTimes(at('a.mp4'))).toHaveLength(1)
  })

  it('keeps its own files', async () => {
    const args = ['frame', 'link/animation.ts', '--at', '1', '--out', OWN]
    const { status, err } = await run(args).ended
    expect(err).toMatch(/own\.png is a file of the animation/)
    expect(status).toBe(1)
    expect(readFileSync(at(OWN)).equals(redImage())).toBe(true)
  })
})

describe('videocontrol frame', () => {
  it('writes the raw picture that a time in the preview stands for', async () => {
    const source = await openFrames(at('animation.ts'))
    const time = timeText(100, source.animation)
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
  it.each(['SIGINT', 'SIGTERM'] as const)('ends well on %s', async (signal) => {
    const { firstLine, interrupt, ended } = run(['preview', '--no-open'])
    const url = await firstLine
    expect(await (await fetch(url)).text()).toContain('id="slider"')
    interrupt(signal)
    const result = await ended
    expect(result).toMatchObject({ status: 0, out: `${url}\n`, left: [] })
    await expect(fetch(url)).rejects.toThrow()
  })

  /** Runs the command here, where nothing can open the user's browser. */
  function previewHere(open: boolean, openInBrowser = async () => {}) {
    const stopping = new AbortController()
    const opened: string[] = []
    const texts = { out: '', err: '' }
    const ended = preview(
      { animationFile: at('animation.ts'), open },
      {
        out: { write: (text) => (texts.out += text) },
        err: { write: (text) => (texts.err += text) },
        stop: stopping.signal,
        async openInBrowser(url) {
          opened.push(url)
          await openInBrowser()
        },
      }
    )
    return { opened, texts, ended, stop: () => stopping.abort() }
  }

  /** Runs one until all is said, and ends it. */
  async function whole(...how: Parameters<typeof previewHere>) {
    const { opened, texts, ended, stop } = previewHere(...how)
    await vi.waitUntil(() => texts.err.includes('Ctrl+C'), WAIT)
    // What it does after that line, it does before this
    await new Promise((done) => setImmediate(done))
    const url = texts.out.trim()
    expect((await fetch(url)).status).toBe(200)
    stop()
    await ended
    await expect(fetch(url)).rejects.toThrow()
    return { opened, url, err: texts.err }
  }

  it('opens the address in the browser, unless it must not', async () => {
    const { opened, url } = await whole(true)
    expect(opened).toEqual([url])
    expect((await whole(false)).opened).toEqual([])
  })

  it('goes on when no browser can be opened, and says so', async () => {
    const { err } = await whole(true, () =>
      Promise.reject(new Error('no such program'))
    )
    expect(err).toContain('could not be opened (no such program)')
  })

  it('opens nothing when it is stopped while it starts', async () => {
    const { opened, texts, ended, stop } = previewHere(true)
    stop()
    await ended
    expect({ opened, texts }).toEqual({
      opened: [],
      texts: { out: '', err: '' },
    })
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
    folder.write(
      'importing',
      "import './own.png?url'\nexport { default } from './animation'"
    )
    folder.write('broken', 'export default {{')
    folder.write(
      'sinking',
      `import { defineAnimation } from '@videocontrol/animation'
import good from './animation'
export default defineAnimation({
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
      'animation',
      ['frame', 'gone.ts', ...FRAME],
      /^There is no animation file .*gone\.ts$/,
    ],
    ['sound', ['frame', 'no sound.ts', ...FRAME], /"gone\.wav".* is missing/],
    ['words', ['frame', 'no words.ts', ...FRAME], /"gone\.json".* is missing/],
    ['font', ['frame', 'no font.ts', ...FRAME], /"gone\.woff2".* is missing/],
    [
      'time',
      ['frame', '--at', '8', '--out', 'a.png'],
      /before the end of the animation, which is 8 s long, not 8$/,
    ],
    [
      'folder',
      ['render', '--out', 'gone/a.mp4'],
      /^There is no folder .*gone to write to$/,
    ],
    ['ending', ['render', '--out', 'a.mov'], /must end in \.mp4: .*a\.mov$/],
    [
      'code',
      ['frame', 'sinking.ts', ...FRAME],
      /^Picture 24 \(1\.00 s\): the boat sank\nat sinking\.ts:6:11$/,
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
    expect(browser.err).toMatch(
      /^Error: .*"pnpm dlx playwright@.*chromium"\.\n$/
    )
    expect([ffmpeg.status, browser.status]).toEqual([1, 1])
    expect(ffmpeg.left).toEqual([])
    // Playwright makes two empty folders before it looks for the browser
    expect(browser.left.filter((one) => !/^playwright/.test(one))).toEqual([])
    expect(added()).toEqual([])
  })

  it.each(['own', 'importing'])(
    'replaces no file of the animation: %s',
    async (name) => {
      const image = redImage()
      writeFileSync(at('own.png'), image)
      const args = ['frame', `${name}.ts`, '--at', '1', '--out', './own.png']
      const { status, err } = await run(args).ended
      expect(status).toBe(1)
      expect(err).toMatch(/own\.png is a file of the animation/)
      expect(readFileSync(at('own.png')).equals(image)).toBe(true)
    }
  )

  it('names a folder that cannot be written to', async () => {
    const locked = createAnimationFolder()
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
    const browsers = running.filter((one) => /chrom/i.test(one.command))
    expect(browsers).not.toEqual([])
    const ffmpeg = running.find((one) => /^ffmpeg/.test(one.command))
    if (!ffmpeg) throw new Error('ffmpeg is not running')
    return { ...command, ffmpeg, browsers }
  }

  function expectEarlierFile(): void {
    expect(readFileSync(at('a.mp4'), 'utf8')).toBe(EARLIER)
    expect(added()).toEqual(['a.mp4'])
  }

  it.each<[string, NodeJS.Signals[], number]>([
    ['Ctrl+C', ['SIGINT'], 130],
    ['SIGTERM', ['SIGTERM'], 143],
    ['two signals', ['SIGINT', 'SIGTERM'], 130],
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

  it('ends at once on a second signal, whatever does not', async () => {
    const { browsers, interrupt, closed, ended } = await begin()
    // A browser that stands still cannot be closed, only killed
    signalAll(browsers, 'SIGSTOP')
    const start = performance.now()
    interrupt('SIGINT')
    await new Promise((done) => setTimeout(done, 200))
    interrupt('SIGTERM')
    expect(await closed).toBe(130)
    expect(performance.now() - start).toBeLessThan(PATIENCE)
    expect((await ended).left).toEqual([])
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

  it('can be stopped while a picture of the animation never ends', async () => {
    let begun = false
    const server = await listenLocally((_request, response) => {
      begun = true
      response.end()
    })
    folder.change(
      'stuck',
      `{ ${SMALL}, create(stage) {
        const draw = crossing.create(stage)
        return (time) => {
          if (time === 0) return draw(time)
          const request = new XMLHttpRequest()
          request.open('GET', '${server.origin}', false)
          // The page may not read the answer, but it has asked
          try { request.send() } catch {}
          while (true);
        }
      } }`
    )
    try {
      const command = run(['render', 'stuck.ts', '--out', 'a.mp4'])
      await vi.waitUntil(() => begun, WAIT)
      const start = performance.now()
      command.interrupt('SIGINT')
      await command.closed
      // After that time it would end in any case
      expect(performance.now() - start).toBeLessThan(PATIENCE)
      expect(await command.ended).toMatchObject({ status: 130, left: [] })
      expect(added()).toEqual(['stuck.ts'])
    } finally {
      await server.close()
    }
  })
})

it('gives help with an example, also without a command', async () => {
  for (const args of [[], ['--help']]) {
    const { status, out, err } = await run(args).ended
    expect({ status, err }).toEqual({ status: 0, err: '' })
    expect(out).toContain('Example:\n  videocontrol render --from 62')
  }
})
