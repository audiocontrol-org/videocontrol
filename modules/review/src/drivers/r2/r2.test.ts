import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, expect, it } from 'vitest'
import { r2Driver } from '@/drivers/r2/r2'

const folder = mkdtempSync(join(tmpdir(), 'r2-'))
afterAll(() => rmSync(folder, { recursive: true }))
const film = join(folder, 'film')
writeFileSync(film, 'a film')
const keyFile = join(folder, 'r2-my-videos.json')
const ACCOUNT = '0123456789abcdef0123456789abcdef'
const settings = {
  ...{ at: 'r2', account: ACCOUNT, bucket: 'my-videos' },
  address: 'https://files.example.com',
}

let asked: Request[]
let answers: Response[]
beforeEach(() => {
  asked = []
  answers = []
  writeFileSync(
    keyFile,
    JSON.stringify({ accessKeyId: 'ID-1', secretAccessKey: 'SECRET' })
  )
  chmodSync(keyFile, 0o600)
})

const connect = (changed = {}, keys = folder) =>
  r2Driver({
    async ask(request) {
      asked.push(request)
      return answers.shift() ?? new Response()
    },
  }).connect({ ...settings, ...changed }, keys)

const page = (keys: string[], next = '') =>
  new Response(
    `<ListBucketResult>${keys.map((key) => `<Contents><Key>${key}</Key></Contents>`).join('')}${next && `<NextContinuationToken>${next}</NextContinuationToken>`}</ListBucketResult>`
  )

it('sends a file to the bucket, signed, with its type', async () => {
  await connect().put('f/a.mp4', film, 'video/mp4')
  const [request] = asked
  const { method, url, headers } = request
  expect([method, url]).toEqual([
    'PUT',
    `https://${ACCOUNT}.r2.cloudflarestorage.com/my-videos/f/a.mp4`,
  ])
  expect(headers.get('authorization')).toMatch(/^AWS4-HMAC-SHA256 /)
  expect(headers.get('content-type')).toBe('video/mp4')
  expect(headers.get('cache-control')).toBe('public, max-age=86400')
  expect(await request.text()).toBe('a film')
})

it('deletes a file', async () => {
  await connect().delete('f/a.mp4')
  const [{ method, url }] = asked
  expect(method).toBe('DELETE')
  expect(url).toMatch(/\/my-videos\/f\/a\.mp4$/)
})

it('lists all, also if R2 gives them in several answers', async () => {
  answers = [page(['f/a.mp4'], 'next &amp; one'), page(['f/b.mp4'])]
  expect(await connect().list('f/')).toEqual(['f/a.mp4', 'f/b.mp4'])
  const [first, second] = asked.map(({ url }) => new URL(url).searchParams)
  expect([first.get('list-type'), first.get('prefix')]).toEqual(['2', 'f/'])
  expect(first.has('continuation-token')).toBe(false)
  expect(second.get('continuation-token')).toBe('next & one')
})

it('asks for a public address without the key', async () => {
  await connect().ask(new Request('https://files.example.com/f/a.mp4'))
  expect(asked[0].headers.has('authorization')).toBe(false)
})

it('reads the key only when it is needed', () => {
  expect(() => connect({}, '/nowhere')).not.toThrow()
})

it('says which file with the key is missing, and how to make one', async () => {
  await expect(connect({}, '/nowhere').list('')).rejects.toThrow(
    /\/nowhere\/r2-my-videos\.json.*Object Read & Write/s
  )
  expect(asked).toEqual([])
})

it('refuses a key that others can read', async () => {
  chmodSync(keyFile, 0o644)
  await expect(connect().list('')).rejects.toThrow('chmod 600')
  expect(asked).toEqual([])
})

it.each(['{ "accessKeyId": "ID-1", SECRET', '{ "secretAccessKey": "SECRET" }'])(
  'does not show what is in a file that is not a key',
  async (content) => {
    writeFileSync(keyFile, content)
    const problem = await connect().list('').catch(String)
    expect(problem).toContain(keyFile)
    expect(problem).not.toMatch(/SECRET|ID-1/)
  }
)

it('never tells the key, or what R2 answers, when it refuses', async () => {
  answers = [new Response('<Error>SECRET</Error>', { status: 403 })]
  const problem = await connect().list('').catch(String)
  expect(problem).toMatch(/my-videos.*403/)
  expect(problem).not.toMatch(/SECRET|ID-1/)
})

it.each([
  { address: 'http://files.example.com' },
  { address: 'https://files.example.com/x' },
  { address: 'https://files.example.com/' },
  { address: "https://files.example.com; script-src 'unsafe-inline'" },
  { account: 'x' },
  { bucket: '../other' },
  { more: 1 },
])('refuses settings like %j', (changed) => {
  expect(() => connect(changed)).toThrow('"files"')
})
