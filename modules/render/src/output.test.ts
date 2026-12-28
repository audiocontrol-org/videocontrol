import {
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { checkOutput, refuseOwnFiles, writeWhole } from '@/output'

let folder: string
const at = (name: string) => join(folder, name)

beforeEach(() => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), 'output-')))
  mkdirSync(at('disk'))
})
afterEach(() => rmSync(folder, { recursive: true }))

describe('an output that is a link', () => {
  it.each(['an earlier file', undefined])(
    'is written to its target and stays a link, with %s there',
    async (earlier) => {
      if (earlier) writeFileSync(at('disk/b.mp4'), earlier)
      symlinkSync('disk/b.mp4', at('a.mp4'))
      const output = await checkOutput(at('a.mp4'), '.mp4')
      expect(output).toBe(at('disk/b.mp4'))
      await writeWhole(output, new AbortController().signal, async (path) =>
        writeFileSync(path, 'new')
      )
      expect(readlinkSync(at('a.mp4'))).toBe('disk/b.mp4')
      expect(readFileSync(at('disk/b.mp4'), 'utf8')).toBe('new')
      expect(readdirSync(at('disk'))).toEqual(['b.mp4'])
    }
  )

  it('is refused if its target cannot be the output', async () => {
    symlinkSync('gone/b.mp4', at('a.mp4'))
    await expect(checkOutput(at('a.mp4'), '.mp4')).rejects.toThrow(
      `There is no folder ${at('gone')}`
    )
    symlinkSync('disk/b.mov', at('b.mp4'))
    await expect(checkOutput(at('b.mp4'), '.mp4')).rejects.toThrow(
      `must end in .mp4: ${at('disk/b.mov')}`
    )
    symlinkSync('c.mp4', at('c.mp4'))
    await expect(checkOutput(at('c.mp4'), '.mp4')).rejects.toThrow('ELOOP')
  })
})

describe('refuseOwnFiles', () => {
  it('knows a file by any of its names', async () => {
    writeFileSync(at('own.png'), 'own')
    linkSync(at('own.png'), at('disk/other.png'))
    writeFileSync(at('free.png'), 'own')
    const own = [at('gone.png'), at('own.png')]
    await expect(refuseOwnFiles(at('disk/other.png'), own)).rejects.toThrow(
      'is a file of the scene'
    )
    await refuseOwnFiles(at('free.png'), own)
    await refuseOwnFiles(at('new.png'), own)
  })
})
