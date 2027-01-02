import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { addressOf } from '@/address'
import { otherThan } from '@/drivers/finding'
import { PIECE, readNow, withdraw } from '@/editions'
import { BOAT, fakeSite, type FakeSite } from '@/online.fakes'
import { fakeFiles, type FakeFiles } from '@/publicFiles.fakes'
import { putReview } from '@/put'
import { clearShown, endLinks, shareFilm } from '@/share'
import { changeSite } from '@/site'
import { randomKey } from '@/store'
import { EMPTY } from '@/view.fakes'

const folder = mkdtempSync(join(tmpdir(), 'friends-'))
afterAll(() => rmSync(folder, { recursive: true }))
const bytes = Uint8Array.from({ length: 3 * PIECE + 9 }, (_, at) => at % 251)
const film = join(folder, 'film')
writeFileSync(film, bytes)
const newer = join(folder, 'newer')
writeFileSync(newer, 'another video')
const still = join(folder, 'still')
writeFileSync(still, 'a picture')

let site: FakeSite
let page: string
let files: FakeFiles
const put = (path = film, at?: FakeFiles) =>
  putReview(
    site.video,
    { review: EMPTY, files: new Map([['video.mp4', path]]) },
    at
  )
const share = async (
  title = 'Paper Boat',
  picture?: string,
  at?: FakeFiles
) => {
  const from = { path: film, picture, title, version: 'abc' }
  return `/${BOAT}/watch/${await shareFilm(site.video, from, at)}`
}
beforeEach(async () => {
  site = fakeSite()
  files = fakeFiles()
  await site.show(await put(), 0)
  page = await share()
})
const video = () => `${page}/video.mp4`
const textOf = async (path: string, init?: RequestInit) => {
  const answer = await site.ask(path, init)
  return { status: answer.status, text: await answer.text() }
}

describe('the link for friends', () => {
  it('opens a page with the title, for a stranger', async () => {
    expect(page).toMatch(/^\/boat\/watch\/[0-9a-f]{64}$/)
    expect(await textOf(page)).toEqual({
      ...{ status: 200, text: '<title>Paper Boat</title>' },
    })
    expect((await site.ask(page, { method: 'HEAD' })).status).toBe(200)
  })

  it('shows a title as text, whatever is in it', async () => {
    const { text } = await textOf(await share(`<b>"Fish" & $& Chips</b>`))
    expect(text).toBe(
      '<title>&lt;b&gt;&quot;Fish&quot; &amp; $&amp; Chips&lt;/b&gt;</title>'
    )
  })

  it('fills in each word once, and forgives a slash at the end', async () => {
    const { text } = await textOf(await share('Its {{line}} & {{title}}'))
    expect(text).toBe('<title>Its {{line}} &amp; {{title}}</title>')
    expect((await textOf(`${page}/`)).status).toBe(200)
  })

  it('opens the video, whole and in parts', async () => {
    const whole = await site.ask(video())
    expect(whole.headers.get('content-type')).toBe('video/mp4')
    // Comparing millions of numbers one by one takes seconds
    expect(Buffer.from(await whole.arrayBuffer()).equals(bytes)).toBe(true)
    const headers = { range: `bytes=${PIECE + 2}-${PIECE + 4}` }
    const part = await site.ask(video(), { headers })
    expect(part.status).toBe(206)
    expect(new Uint8Array(await part.arrayBuffer())).toEqual(
      bytes.slice(PIECE + 2, PIECE + 5)
    )
    // The rest of a piece is enough for one answer
    const rest = await site.ask(video(), { headers: { range: 'bytes=9-' } })
    expect((await rest.arrayBuffer()).byteLength).toBe(PIECE - 9)
  })

  it('opens a picture to be seen before the video plays', async () => {
    const withPicture = await share('Paper Boat', still)
    expect((await textOf(withPicture)).text).toBe(
      '<title>Paper Boat</title>picture.jpg'
    )
    const picture = `${withPicture}/picture.jpg`
    expect((await site.ask(picture)).headers.get('content-type')).toBe(
      'image/jpeg'
    )
    expect((await textOf(picture)).text).toBe('a picture')
    const whole = await site.ask(`${withPicture}/video.mp4`)
    expect((await whole.arrayBuffer()).byteLength).toBe(bytes.length)
    await endLinks(site.video)
    expect((await textOf(picture)).status).toBe(404)
    expect(await site.video.list('films/')).toEqual([])
  })

  it('has no picture if the video came without one', async () => {
    expect((await textOf(`${page}/picture.jpg`)).status).toBe(404)
  })

  it('opens nothing else', async () => {
    const edition = (await readNow(site.video))?.edition ?? ''
    for (const path of ['/', '/review.json', addressOf(edition, 'video.mp4')])
      expect((await site.ask(`/${BOAT}${path}`)).status).toBe(401)
    for (const path of ['/review.json', '/still-1.jpg', '/video.mp4/0'])
      expect((await site.ask(`${page}${path}`)).status).toBe(401)
    expect((await site.ask(page, { method: 'POST' })).status).toBe(401)
  })

  it('is asked to stay out of search engines and of other sites', async () => {
    for (const path of [page, video()]) {
      const { headers, body } = await site.ask(path)
      await body?.cancel()
      expect(headers.get('x-robots-tag')).toBe('noindex')
      expect(headers.get('referrer-policy')).toBe('no-referrer')
      expect(headers.get('cache-control')).toBe('no-store')
    }
  })

  it('still shows the same after others were published', async () => {
    await site.show(await put(newer), 1)
    await site.show(await put(newer), 2)
    expect((await textOf(page)).status).toBe(200)
    const answer = await site.ask(video())
    expect((await answer.arrayBuffer()).byteLength).toBe(bytes.length)
  })
})

describe('nothing is opened', () => {
  const ENDED = 'This link has ended: '
  const expectClosed = async (path = page) => {
    const { status, text } = await textOf(path)
    expect(status).toBe(404)
    expect(text).toContain(ENDED)
    expect(text).not.toContain('Paper Boat')
    expect((await textOf(`${path}/video.mp4`)).status).toBe(404)
  }

  it('by a link that was made up', async () => {
    for (const made of [
      `/${BOAT}/watch/${randomKey()}`,
      page.replace(BOAT, 'other'),
      otherThan(page),
      page.slice(0, -1),
      `/${BOAT}/watch/`,
    ])
      await expectClosed(made)
  })

  it('after the link was ended, and nothing of the video is left', async () => {
    await endLinks(site.video)
    await expectClosed()
    expect(await site.video.list('links/')).toEqual([])
    expect(await site.video.list('films/')).toEqual([])
  })

  it('after all was withdrawn, also when a review is shown again', async () => {
    await withdraw(site.video)
    await expectClosed()
    await site.show(await put(), 2)
    await expectClosed()
  })

  it('after a withdrawal that broke off, also when something is shown again', async () => {
    site.store.beforeWrite = (key) => {
      if (key.includes('/links/')) throw new Error('The line broke')
    }
    await expect(withdraw(site.video)).rejects.toThrow('The line broke')
    site.store.beforeWrite = () => undefined
    await expectClosed()
    await site.show(await put(), 2)
    await expectClosed()
  })

  it('as soon as nothing is shown, even if the link is still there', async () => {
    await site.show(null, 1)
    expect(await site.video.list('links/')).toHaveLength(1)
    await expectClosed()
  })

  for (const [how, close] of [
    ['ended', () => endLinks(site.video)],
    ['withdrawn', () => withdraw(site.video)],
  ] as const)
    it(`of a video that is playing while it is ${how}`, async () => {
      const reader = (await site.ask(video())).body?.getReader()
      expect((await reader?.read())?.value?.length).toBe(PIECE)
      await close()
      // One piece was on its way already
      expect((await reader?.read())?.value?.length).toBe(PIECE)
      await expect(reader?.read()).rejects.toThrow('cannot be seen')
    })

  it('by another gate than the one that holds', async () => {
    await changeSite(site.store, 1, { gate: 'gate-2', isOpen: true })
    const { status, text } = await textOf(page)
    expect(status).toBe(503)
    expect(text).toContain('cannot be shown right now')
    expect((await textOf(video())).status).toBe(503)
  })

  it('while the store does not answer, and the page says so', async () => {
    site.store.answers = false
    const { status, text } = await textOf(page)
    expect(status).toBe(503)
    expect(text).toContain('cannot be shown right now')
    expect(text).not.toContain('secret')
    const closed = await textOf(video())
    expect(closed.status).toBe(503)
    expect(closed.text).not.toMatch(/login|review|secret/i)
  })
})

describe('a video for friends that lies elsewhere', () => {
  const elsewhere = (picture?: string) => share('Paper Boat', picture, files)

  it('is named on the page, and so is its picture', async () => {
    const { text } = await textOf(await elsewhere(still))
    const named = text.match(/https:\/\/files\.test\/[0-9a-f/]+\.(mp4|jpg)/g)
    expect(named).toHaveLength(2)
    expect(new Set(named).size).toBe(2)
  })

  it('needs no picture', async () => {
    const { text } = await textOf(await elsewhere())
    expect(text.match(/https:/g)).toHaveLength(1)
  })

  it('cannot be had from the gate', async () => {
    const at = await elsewhere(still)
    for (const name of ['video.mp4', 'picture.jpg'])
      expect((await site.ask(`${at}/${name}`)).status).toBe(404)
  })

  it('stays as long as the review shows the same file', async () => {
    await site.show(await put(film, files), 1)
    await elsewhere()
    expect(files.kept.size).toBe(1)
    await endLinks(site.video)
    await clearShown(site.video, files)
    expect(files.kept.size).toBe(1)
    await withdraw(site.video)
    await clearShown(site.video, files)
    expect(files.kept.size).toBe(0)
  })

  it('stays as long as there is the link', async () => {
    await elsewhere(still)
    await site.show(await put(newer, files), 1)
    await clearShown(site.video, files)
    expect(files.kept.size).toBe(3)
    await site.show(await put(), 2)
    await clearShown(site.video, files)
    expect(files.kept.size).toBe(2)
  })
})
