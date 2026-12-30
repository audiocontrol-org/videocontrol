import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { run } from '@/commands'
import { fakeVideo, type FakeVideo } from '@/review.fakes'

let video: FakeVideo
beforeEach(() => {
  video = fakeVideo()
})
afterEach(() => rmSync(video.folder, { recursive: true }))

async function runHere(...args: string[]) {
  let [out, err] = ['', '']
  const status = await run(args, {
    here: video.folder,
    out: { write: (text: string) => (out += text) },
    err: { write: (text: string) => (err += text) },
    stop: new AbortController().signal,
    openInBrowser: () => Promise.reject(new Error('It must not open')),
  })
  return { status, out, err }
}
const saved = () =>
  readFileSync(join(video.folder, 'review/review.json'), 'utf8')

it('starts a review once, and leaves out the stills', async () => {
  video.record()
  expect(await runHere('init', '--title', 'Paper Boat')).toMatchObject({
    status: 0,
  })
  expect(JSON.parse(saved())).toEqual({ title: 'Paper Boat' })
  expect(readFileSync(join(video.folder, '.gitignore'), 'utf8')).toContain(
    '/review/stills/'
  )
  const again = await runHere('init', '--title', 'Another')
  expect(again).toMatchObject({ status: 1 })
  expect(again.err).toContain('has a review already')
  expect(JSON.parse(saved())).toEqual({ title: 'Paper Boat' })
})

it('starts no review where no video was started', async () => {
  const { status, err } = await runHere('init', '--title', 'Paper Boat')
  expect(status).toBe(1)
  expect(err).toContain('videocontrol-project init')
  expect(existsSync(join(video.folder, 'review'))).toBe(false)
})

it('says what is missing before it opens anything', async () => {
  video.record()
  const { status, err } = await runHere('open')
  expect(status).toBe(1)
  expect(err).toContain('videocontrol-review init')
})
