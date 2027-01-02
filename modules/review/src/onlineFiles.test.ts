/** The commands for a review whose files go to another place. */
import { rmSync } from 'node:fs'
import { versionsIn } from '@videocontrol/project'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { readNow } from '@/editions'
import { BOAT, ORIGIN } from '@/online.fakes'
import {
  describePlace,
  LINK,
  MADE_UP,
  makeOnline,
  runOnline,
  type Made,
} from '@/onlineCommands.fakes'
import { fakeFiles, type FakeFiles } from '@/publicFiles.fakes'
import { sectionOf } from '@/section'

const WITH_FILES = { ...MADE_UP, files: { at: 'made-up-files' } }
let made: Made
let files: FakeFiles
let version: string
beforeEach(async () => {
  files = fakeFiles()
  made = await makeOnline(files)
  describePlace(made.video, WITH_FILES)
  // No stills, which are taken with ffmpeg
  made.video.write('review/shots.json', [])
  version = await keep(10)
})
afterEach(() => rmSync(made.video.folder, { recursive: true }))

async function keep(to: number): Promise<string> {
  await made.video.keep(0, to)
  return (await versionsIn(made.video.folder)).at(-1)?.name ?? ''
}
const run = (...args: string[]) => runOnline(made, args)
const edition = async () =>
  (await readNow(sectionOf(made.place.kept, BOAT)))?.edition
const films = () =>
  [...files.kept.values()].map(({ bytes }) => new TextDecoder().decode(bytes))

it('gives the driver of the place only its own settings', async () => {
  expect(await run('publish')).toMatchObject({ status: 0 })
  expect(made.connected).toEqual([MADE_UP])
  expect(films()).toContain('0 to 10')
  const page = await made.place.ask(new Request(`${ORIGIN}/${BOAT}/`))
  expect(page.headers.get('content-security-policy')).toContain(files.address)
})

it('names the drivers for files if there is none with this name', async () => {
  describePlace(made.video, { ...MADE_UP, files: { at: 'nowhere' } })
  const { status, err } = await run('publish')
  expect(status).toBe(1)
  expect(err).toContain('"nowhere", only made-up-files')
  expect(made.connected).toEqual([])
})

it('deletes the files when the review is withdrawn', async () => {
  await run('publish')
  expect(files.kept.size).toBeGreaterThan(0)
  expect(await run('withdraw')).toMatchObject({ status: 0 })
  expect(files.kept.size).toBe(0)
})

it('withdraws all the same if files cannot be deleted, and says so', async () => {
  await run('publish')
  files.answers = false
  const { status, err } = await run('withdraw')
  expect(status).toBe(1)
  expect(err).toContain('still be opened')
  expect(err).toContain('The bucket does not answer')
  expect(await edition()).toBeNull()
  files.answers = true
  expect(await run('withdraw')).toMatchObject({ status: 0 })
  expect(files.kept.size).toBe(0)
})

it('withdraws without "files" as well, and says what is left', async () => {
  await run('publish')
  describePlace(made.video, MADE_UP)
  const { status, err } = await run('withdraw')
  expect(status).toBe(1)
  expect(err).toContain('still be opened')
  expect(err).toContain('"files"')
  expect(await edition()).toBeNull()
})

it('ends the link for friends, and deletes only what was its own', async () => {
  await keep(20)
  await run('publish')
  const shared = await run('share', '--version', version)
  expect(shared.status).toBe(0)
  const link = shared.out.match(LINK)?.[0] ?? ''
  expect(films().sort()).toEqual(expect.arrayContaining(['0 to 10', '0 to 20']))
  const { status, out } = await run('unshare')
  expect(status).toBe(0)
  expect(out).toContain('can work for up to a day')
  expect((await made.place.ask(new Request(link))).status).toBe(404)
  expect(films()).toContain('0 to 20')
  expect(films()).not.toContain('0 to 10')
})

it('ends the link although its file cannot be deleted, and says so', async () => {
  await run('publish')
  await run('share', '--version', version)
  files.answers = false
  const { status, err } = await run('unshare')
  expect(status).toBe(1)
  expect(err).toContain('opens nothing any more')
  expect(err).toContain('still be opened')
  expect((await run('people')).out).not.toContain('friends')
})
