import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { keptFolder, openKept } from '@/kept'

const ONE = '1'.repeat(64)
const TWO = '2'.repeat(64)
const THREE = '3'.repeat(64)

let folder: string
const at = (name: string) => join(folder, name)
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'kept-'))
})
afterEach(() => rmSync(folder, { recursive: true }))

describe('keptFolder', () => {
  it('is in the nearest folder of packages, which Git never has', async () => {
    mkdirSync(at('node_modules'))
    mkdirSync(at('videos/boat'), { recursive: true })
    expect(await keptFolder(at('videos/boat/animation.ts'))).toBe(
      at('node_modules/.cache/videocontrol')
    )
  })
})

describe('openKept', () => {
  it('gives back what it was given, also to the next one', async () => {
    const kept = await openKept(at('a/b'), 100)
    expect(await kept.read(ONE)).toBeUndefined()
    await kept.write(ONE, Buffer.from('a picture'))
    const next = await openKept(at('a/b'), 100)
    expect(String(await next.read(ONE))).toBe('a picture')
  })

  it('takes only names that it can have made', async () => {
    const kept = await openKept(folder, 100)
    await expect(kept.read('../song')).rejects.toThrow('no name of a picture')
    await expect(kept.write('a', Buffer.from(''))).rejects.toThrow('no name')
  })

  it('removes what was not used for longest when it has too much', async () => {
    const kept = await openKept(folder, 100)
    for (const [i, name] of [ONE, TWO, THREE].entries()) {
      await kept.write(name, Buffer.alloc(40))
      utimesSync(at(`${name}.png`), i + 1, i + 1)
    }
    await kept.read(ONE)
    const next = await openKept(folder, 100)
    expect(await next.read(TWO)).toBeUndefined()
    expect(await next.read(ONE)).toHaveLength(40)
    expect(await next.read(THREE)).toHaveLength(40)
  })

  it('leaves alone what is not its own', async () => {
    writeFileSync(at('notes.txt'), 'x'.repeat(200))
    await openKept(folder, 100)
    expect(existsSync(at('notes.txt'))).toBe(true)
  })
})
