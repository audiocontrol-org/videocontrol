import { cp, mkdir, mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readGuide, saveFiles, type Guide } from '@/scripts/consumer/guide'
import { checkPlaces, checkTarballs } from '@/scripts/consumer/packages'
import { REPOSITORY, run, runInVain, runLines } from '@/scripts/consumer/run'
import {
  checkClick,
  checkRed,
  checkVideo,
  CLICK_AT,
  makeMedia,
} from '@/scripts/consumer/videos'

/**
 * Asserts that the packages can be packed, installed outside this repository
 * and used there, also by the words of the guide for authors. An integration
 * test: run it locally with `pnpm check:consumer`.
 */

/** Where the guide's commands say that the reader's own project is. */
const READERS_PROJECT = '/path/to/my-video'

function assertNone(violations: string[]): void {
  if (violations.length > 0) {
    throw new Error(
      `${violations.length} consumer check failure(s):\n${violations.map((v) => `  - ${v}`).join('\n')}`
    )
  }
}

/** Waits for all, and throws the failures of all of them. */
async function all(work: Promise<unknown>[]): Promise<void> {
  const results = await Promise.allSettled(work)
  assertNone(
    results.flatMap((result) =>
      result.status === 'rejected' ? [String(result.reason)] : []
    )
  )
}

/** Does what the guide says, in a folder that is empty at first. */
async function followGuide(guide: Guide, project: string): Promise<void> {
  await saveFiles(guide, project)
  await runLines(project, guide.commands('try'))
  // Else the lockfile would be of no use on another computer
  if (
    (await readFile(join(project, 'pnpm-lock.yaml'), 'utf8')).includes(project)
  )
    throw new Error(`The guide's pnpm-lock.yaml names the folder ${project}`)

  assertNone([
    ...(await checkPlaces(project)),
    ...checkVideo(join(project, 'video.mp4'), {
      width: 1920,
      height: 1080,
      frameRate: 24,
      seconds: 4,
    }),
  ])

  const license = 'node_modules/@fontsource/jost/LICENSE'
  if (!(await readFile(join(project, license), 'utf8')).includes('SIL OPEN')) {
    throw new Error(
      `The font of the guide has no Open Font License: ${license}`
    )
  }
  const install = guide.commands('browser').trim()
  const complaint = await runInVain(
    project,
    'pnpm',
    ['exec', 'videocontrol', 'frame', '--at', '0', '--out', 'none.png'],
    { PLAYWRIGHT_BROWSERS_PATH: join(project, 'no-browsers') }
  )
  if (!complaint.includes(`Install it with "${install}"`)) {
    throw new Error(
      `The guide installs the browser with "${install}", but the command says:\n${complaint}`
    )
  }
}

/** Uses all that the packages have, in a project of its own. */
async function checkProject(guide: Guide, project: string): Promise<void> {
  const scene = join(project, 'scene')
  await saveFiles(guide, join(project, 'shared'), ['fadeFromBlack.ts'])
  makeMedia(scene)
  await run(project, 'pnpm', ['install'])
  assertNone(await checkPlaces(project))

  const tsc = (config: string, module: string, resolution: string) =>
    run(project, 'pnpm', [
      ...['exec', 'tsc', '-p', config],
      ...['--module', module, '--moduleResolution', resolution],
    ])
  await all([
    ...['tsconfig.json', 'tsconfig.node.json'].flatMap((config) => [
      tsc(config, 'ESNext', 'bundler'),
      tsc(config, 'NodeNext', 'NodeNext'),
    ]),
    run(project, 'pnpm', ['exec', 'vite', 'build']),
    run(project, 'node', ['import-all.mjs']),
  ])

  await run(project, 'pnpm', [
    ...['exec', 'videocontrol', 'render', 'scene/scene.ts'],
    ...['--from', '1', '--to', '2', '--out', 'part.mp4'],
  ])
  const part = join(project, 'part.mp4')
  const size = { width: 640, height: 360 }
  assertNone([
    ...checkVideo(part, { ...size, frameRate: 24, seconds: 1 }),
    ...checkClick(part, CLICK_AT - 1),
    ...checkRed(part),
  ])
  await run(project, 'node', ['preview.mjs'])
}

async function checkConsumer(workspace: string): Promise<void> {
  const guided = join(workspace, 'guided')
  const project = join(workspace, 'project')
  const guide = await readGuide()

  await mkdir(guided)
  await runLines(
    REPOSITORY,
    guide.commands('pack').replaceAll(READERS_PROJECT, guided)
  )
  assertNone(await checkTarballs(join(guided, 'packages')))
  await cp(join(REPOSITORY, 'test/consumer'), project, { recursive: true })
  await cp(join(guided, 'packages'), join(project, 'packages'), {
    recursive: true,
  })

  // One after the other, because both draw
  await followGuide(guide, guided)
  await checkProject(guide, project)
}

// The space is on purpose
const workspace = await realpath(
  await mkdtemp(join(tmpdir(), 'videocontrol consumer-'))
)
try {
  await checkConsumer(workspace)
  console.log('Consumer check passed.')
} finally {
  await rm(workspace, { recursive: true, force: true })
}
