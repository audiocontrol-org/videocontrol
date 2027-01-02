/** Keeps the files of reviews in a bucket of Cloudflare R2. */
import { openAsBlob } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { ifThere } from '@videocontrol/command'
import { readShape } from '@videocontrol/project'
import { AwsClient } from 'aws4fetch'
import { z } from 'zod'
import type { FilesDriver } from '@/drivers/files'

const settingsShape = z.strictObject({
  at: z.literal('r2'),
  account: z
    .string()
    .regex(/^[0-9a-f]{32}$/, 'must be the id of an account at Cloudflare'),
  bucket: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/, 'must be the name of a bucket'),
  address: z
    .string()
    .regex(
      /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/,
      'must be like "https://files.example.com", with nothing after it'
    ),
})

const keyShape = z.strictObject({
  accessKeyId: z.string().min(1),
  secretAccessKey: z.string().min(1),
})

/** So long a browser, and Cloudflare on the way, may keep a file. */
const ONE_DAY = 'public, max-age=86400'

const HOW =
  'Make an API token at Cloudflare, under R2, with "Object Read & Write" for this bucket only, and write into the file: { "accessKeyId": "...", "secretAccessKey": "..." }'

/** Never says what is in the file. */
function readKey(content: string, file: string): z.output<typeof keyShape> {
  try {
    return keyShape.parse(JSON.parse(content))
  } catch {
    throw new Error(`${file} does not hold a key to R2. ${HOW}`)
  }
}

async function clientFor(file: string): Promise<AwsClient> {
  const found = await ifThere(stat(file))
  if (!found) throw new Error(`There is no ${file}. ${HOW}`)
  if ((found.mode & 0o077) !== 0) {
    throw new Error(
      `Others on this computer can read ${file}. Run: chmod 600 "${file}"`
    )
  }
  const key = readKey(await readFile(file, 'utf8'), file)
  return new AwsClient({ ...key, service: 's3', region: 'auto' })
}

const ENTITIES: Readonly<Record<string, string>> = {
  ...{ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' },
}
/** What stands between these tags, each time. */
const within = (xml: string, tag: string): readonly string[] =>
  [...xml.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'g'))].map(
    ([, text]) => text.replace(/&(amp|lt|gt|quot);/g, (one) => ENTITIES[one])
  )

export const r2Driver = ({
  ask,
}: {
  ask(request: Request): Promise<Response>
}): FilesDriver => ({
  name: 'r2',
  connect(given, keys) {
    const { account, bucket, address } = readShape(
      settingsShape,
      given,
      '"files", in the file that describes the place,'
    )
    const base = `https://${account}.r2.cloudflarestorage.com/${bucket}`
    let client: Promise<AwsClient> | undefined

    async function send(path: string, init: RequestInit): Promise<Response> {
      client ??= clientFor(join(keys, `r2-${bucket}.json`))
      const signed = await (await client).sign(`${base}${path}`, init)
      const answer = await ask(signed)
      if (answer.ok) return answer
      await answer.body?.cancel()
      throw new Error(
        `The bucket "${bucket}" answered ${init.method} with ${answer.status}`
      )
    }

    return {
      id: `bucket "${bucket}" of the account ${account}`,
      address,
      ask,
      async put(key, path, type) {
        const headers = { 'Content-Type': type, 'Cache-Control': ONE_DAY }
        const body = await openAsBlob(path)
        await send(`/${key}`, { method: 'PUT', headers, body })
      },
      async list(prefix) {
        const keys: string[] = []
        for (let next: string | undefined, isFirst = true; isFirst || next; ) {
          isFirst = false
          const query = new URLSearchParams({
            ...{ 'list-type': '2', prefix },
            ...(next !== undefined && { 'continuation-token': next }),
          })
          const answer = await send(`?${query}`, { method: 'GET' })
          const xml = await answer.text()
          keys.push(...within(xml, 'Key'))
          next = within(xml, 'NextContinuationToken').at(0)
        }
        return keys
      },
      async delete(key) {
        await send(`/${key}`, { method: 'DELETE' })
      },
    }
  },
})
