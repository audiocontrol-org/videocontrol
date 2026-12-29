import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fingerprintOf, renderedPath } from '@videocontrol/command'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addVersion, keepVideo, keptVideo, readVersions } from '@/versions'

const AT = '2027-01-02T10:00:00.000Z'

let folder: string
let video: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'versions-'))
  video = join(folder, 'video.mp4')
})
afterEach(() => rmSync(folder, { recursive: true }))

/** Does what "videocontrol render" does, as far as a version needs it. */
async function render(content: string): Promise<void> {
  writeFileSync(video, content)
  const rendered = {
    video: await fingerprintOf(video),
    sources: { commit: 'c'.repeat(40), changed: false },
    files: { 'song.wav': 'a'.repeat(64) },
    pictures: { first: 48, count: 24, frameRate: 24 },
  }
  writeFileSync(renderedPath(video), JSON.stringify(rendered))
}
const keep = () => keepVideo(folder, video, AT)
const list = () => readFileSync(join(folder, 'versions.json'), 'utf8')

describe('keeping a video', () => {
  it('can still play the approved video after another was rendered to its path', async () => {
    await render('The boat, first')
    const { version } = await keep()
    await render('The boat, second')
    await keep()
    const kept = await keptVideo(folder, version.name)
    expect(readFileSync(kept, 'utf8')).toBe('The boat, first')
    expect(await fingerprintOf(kept)).toBe(version.video)
  })

  it('refuses a video that was exchanged after rendering', async () => {
    await render('The boat')
    writeFileSync(video, 'Another boat')
    await expect(keep()).rejects.toThrow(/video\.mp4.*render it again/i)
  })

  it('refuses a video whose small file belongs to another render', async () => {
    await render('The boat')
    const small = readFileSync(renderedPath(video))
    await render('Another boat')
    writeFileSync(renderedPath(video), small)
    await expect(keep()).rejects.toThrow(/render it again/i)
  })

  it('refuses a video without its small file, and says to render it again', async () => {
    writeFileSync(video, 'The boat')
    await expect(keep()).rejects.toThrow(/video\.mp4\.json.*render it again/i)
  })

  it('makes no second version of the same video', async () => {
    await render('The boat')
    const first = await keep()
    const before = list()
    const second = await keepVideo(folder, video, '2028-01-01T00:00:00.000Z')
    expect(first.isNew).toBe(true)
    expect(second).toEqual({ version: first.version, isNew: false })
    expect(list()).toBe(before)
  })

  it('gives another name when one byte is different', async () => {
    await render('The boat')
    const { version: first } = await keep()
    await render('The boaT')
    const { version: second } = await keep()
    expect(second.name).not.toBe(first.name)
  })

  it('never changes an entry of versions.json', async () => {
    await render('The boat')
    await keep()
    const [first] = readVersions(list(), 'versions.json')
    await render('Another boat')
    await keep()
    expect(readVersions(list(), 'versions.json')).toHaveLength(2)
    expect(readVersions(list(), 'versions.json')[0]).toEqual(first)
  })

  it('takes the shots that are in the pictures', async () => {
    mkdirSync(join(folder, 'review'))
    const shot = (name: string, from: number, to: number) => ({
      name,
      from,
      to,
    })
    const inside = [shot('sail', 1, 2.5), shot('land', 2.5, 9)]
    writeFileSync(
      join(folder, 'review/shots.json'),
      JSON.stringify([shot('shore', 0, 2), ...inside, shot('home', 3, 9)])
    )
    // The pictures are from second 2 to second 3
    await render('The boat')
    expect((await keep()).version.shots).toEqual(inside)
  })
})

describe('a kept video', () => {
  it('is refused when it was changed or is gone, and is named', async () => {
    await render('The boat')
    const { name } = (await keep()).version
    const kept = await keptVideo(folder, name)
    writeFileSync(kept, 'Another boat')
    await expect(keptVideo(folder, name)).rejects.toThrow(kept)
    rmSync(kept)
    await expect(keptVideo(folder, name)).rejects.toThrow(kept)
  })

  it('is put back when the same video is kept again', async () => {
    await render('The boat')
    const { name } = (await keep()).version
    rmSync(await keptVideo(folder, name))
    expect((await keep()).isNew).toBe(false)
    await keptVideo(folder, name)
  })

  it('must be one that exists', async () => {
    await expect(keptVideo(folder, 'aaaaaaaaaaaa')).rejects.toThrow(
      'aaaaaaaaaaaa'
    )
  })
})

describe('addVersion', () => {
  it('refuses two videos whose names are the same', async () => {
    await render('The boat')
    const { version } = await keep()
    const video = version.name + '0'.repeat(52)
    expect(() => addVersion([version], { ...version, video })).toThrow(
      version.name
    )
  })
})
