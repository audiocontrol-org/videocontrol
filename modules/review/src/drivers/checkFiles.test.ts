import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, expect, it } from 'vitest'
import { fileFrom } from '@/answers'
import { checkFiles } from '@/drivers/checkFiles'
import { putPublic, type Addresses } from '@/publicFiles'
import { fakeFiles, type FakeFiles } from '@/publicFiles.fakes'
import { fakeStore } from '@/store.fakes'

const folder = mkdtempSync(join(tmpdir(), 'check-files-'))
afterAll(() => rmSync(folder, { recursive: true }))
const film = join(folder, 'film')
const bytes = Uint8Array.from({ length: 900 }, (_, index) => index % 251)
writeFileSync(film, bytes)
const built = new Map([['video.mp4', fileFrom(bytes)]])

let files: FakeFiles
let addresses: Addresses
beforeEach(async () => {
  files = fakeFiles()
  const paths = new Map([['video.mp4', film]])
  addresses = await putPublic(fakeStore(), files, paths)
})
const check = () => checkFiles(files, addresses, built)
/** Answers requests for a path that ends like this. */
const answering = (end: string, answer: (text: string) => Response) => {
  const { ask } = files
  files.ask = async (request) =>
    request.url.endsWith(end)
      ? answer([...files.kept.keys()].join())
      : ask(request)
}

it('finds nothing wrong with files that can be opened', async () => {
  await expect(check()).resolves.toBeUndefined()
})

it('finds a file that is not there', async () => {
  files.kept.clear()
  await expect(check()).rejects.toThrow(addresses['video.mp4'])
  await expect(check()).rejects.toThrow('404')
})

it('finds a file that only comes as a whole', async () => {
  answering('.mp4', () => new Response(bytes))
  await expect(check()).rejects.toThrow(addresses['video.mp4'])
  await expect(check()).rejects.toThrow('200')
})

it('finds another file at the address', async () => {
  answering('.mp4', () => new Response('0123456789', { status: 206 }))
  await expect(check()).rejects.toThrow(
    `${addresses['video.mp4']} is another one`
  )
})

it('finds a file that no address names', async () => {
  addresses = {}
  await expect(check()).rejects.toThrow('No address for video.mp4')
})

it.each(['/', '/?list-type=2'])(
  'finds a place that lists its files at %s',
  async (path) => {
    answering(`files.test${path}`, (keys) => new Response(keys))
    await expect(check()).rejects.toThrow(`https://files.test${path}`)
    // Whatever it says apart from that is no problem
    answering(`files.test${path}`, () => new Response('Welcome'))
    await expect(check()).resolves.toBeUndefined()
  }
)
