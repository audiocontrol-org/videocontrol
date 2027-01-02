import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openFrames } from '@/browser'
import { sha256 } from '@/e2e/helpers/hash'
import {
  createAnimationFolder,
  type AnimationFolder,
} from '@/e2e/helpers/animations'

const EFFECTS = {
  warmPrint: 'crossing.effects',
  projector: '[animations.choose(animations.projector)]',
  both: '[...crossing.effects, animations.choose(animations.projector)]',
  none: '[]',
}

const PICTURE = 100
/** Enough reading for Chrome to move a canvas that it should not move. */
const OTHERS = 60

describe('the pictures of an animation', () => {
  let folder: AnimationFolder
  beforeAll(() => {
    folder = createAnimationFolder()
  })
  afterAll(() => folder.remove())

  const hashes = new Map<string, string>()

  it.each(Object.entries(EFFECTS))(
    'are the same however they are reached: %s',
    async (name, effects) => {
      const file = folder.change(name, `{ effects: ${effects} }`)
      // Not at the same moment: on macOS a browser that starts beside another
      // has once waited without end for the lock of the system's Metal cache
      const one = await openFrames(file)
      const two = await openFrames(file)
      try {
        const alone = sha256(await two.frame(PICTURE))
        hashes.set(name, alone)
        expect(sha256(await two.frame(PICTURE + 2))).not.toBe(alone)

        for (let n = PICTURE - 12; n < PICTURE; n++) await one.frame(n)
        expect(sha256(await one.frame(PICTURE)), 'in order').toBe(alone)

        await one.frame(150)
        expect(sha256(await one.frame(PICTURE)), 'after 150').toBe(alone)

        // Made of the same sheets as the one before, so they are not laid again
        const twin = sha256(await one.frame(PICTURE + 1))
        expect(sha256(await two.frame(PICTURE + 1)), 'sheets again').toBe(twin)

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
