import { createHash } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openFrames } from '@/browser'
import { createSceneFolder, type SceneFolder } from '@/e2e/helpers/scenes'

const EFFECTS = {
  warmPrint: 'crossing.effects',
  projector: '[scenes.choose(scenes.projector)]',
  both: '[...crossing.effects, scenes.choose(scenes.projector)]',
  none: '[]',
}

const PICTURE = 100
/** Enough reading for Chrome to move a canvas that it should not move. */
const OTHERS = 60

const sha256 = (bytes: Buffer) =>
  createHash('sha256').update(bytes).digest('hex')

describe('the pictures of a scene', () => {
  let folder: SceneFolder
  beforeAll(() => {
    folder = createSceneFolder()
  })
  afterAll(() => folder.remove())

  const hashes = new Map<string, string>()

  it.each(Object.entries(EFFECTS))(
    'are the same however they are reached: %s',
    async (name, effects) => {
      const file = folder.change(name, `{ effects: ${effects} }`)
      const [one, two] = await Promise.all([openFrames(file), openFrames(file)])
      try {
        const alone = sha256(await two.frame(PICTURE))
        hashes.set(name, alone)
        expect(sha256(await two.frame(PICTURE + 2))).not.toBe(alone)

        for (let n = PICTURE - 12; n < PICTURE; n++) await one.frame(n)
        expect(sha256(await one.frame(PICTURE)), 'in order').toBe(alone)

        await one.frame(150)
        expect(sha256(await one.frame(PICTURE)), 'after 150').toBe(alone)

        for (let i = 1; i <= OTHERS; i++) await one.frame(PICTURE + i)
        expect(sha256(await one.frame(PICTURE)), 'after many').toBe(alone)
      } finally {
        await Promise.all([one.close(), two.close()])
      }
    }
  )

  it('differ with other effects', () => {
    expect(new Set(hashes.values()).size).toBe(Object.keys(EFFECTS).length)
  })
})
