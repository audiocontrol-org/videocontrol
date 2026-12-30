import { createHash } from 'node:crypto'
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fingerprintOf, ifThere, writeWhole } from './files'

let folder: string
const at = (name: string) => join(folder, name)

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'files-'))
})
afterEach(() => rmSync(folder, { recursive: true }))

describe('writeWhole', () => {
  it('leaves an earlier file as it is when the work fails', async () => {
    writeFileSync(at('a.json'), 'earlier')
    const failing = writeWhole(at('a.json'), async (unfinished) => {
      writeFileSync(unfinished, 'half')
      throw new Error('no wind')
    })
    await expect(failing).rejects.toThrow('no wind')
    expect(readFileSync(at('a.json'), 'utf8')).toBe('earlier')
    expect(readdirSync(folder)).toEqual(['a.json'])
  })

  it('leaves it as it is when it is stopped at the end', async () => {
    writeFileSync(at('a.json'), 'earlier')
    const stopping = new AbortController()
    const stopped = writeWhole(
      at('a.json'),
      async (unfinished) => {
        writeFileSync(unfinished, 'new')
        stopping.abort()
      },
      stopping.signal
    )
    await expect(stopped).rejects.toThrow()
    expect(readFileSync(at('a.json'), 'utf8')).toBe('earlier')
  })
})

describe('fingerprintOf', () => {
  it('is the SHA-256 of all bytes, also of more than one piece', async () => {
    const bytes = Buffer.alloc(200_000, 'boat')
    writeFileSync(at('a'), bytes)
    expect(await fingerprintOf(at('a'))).toBe(
      createHash('sha256').update(bytes).digest('hex')
    )
  })
})

describe('ifThere', () => {
  it('gives nothing for a missing file, and throws other errors', async () => {
    await expect(ifThere(fingerprintOf(at('b')))).resolves.toBeUndefined()
    await expect(ifThere(fingerprintOf(folder))).rejects.toThrow('EISDIR')
  })
})
