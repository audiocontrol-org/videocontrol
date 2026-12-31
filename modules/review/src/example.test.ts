import { cpSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { describe } from '@/review'
import { fakeVideo } from '@/review.fakes'
import { STATE_ORDER } from '@/pages/words'

const EXAMPLE = fileURLToPath(
  new URL('../../../examples/crossing', import.meta.url)
)

it('is an example of every state, with one scene open again', async () => {
  const { folder } = fakeVideo()
  // Without its video, which is not in the repository
  for (const part of ['agreements', 'review'])
    cpSync(join(EXAMPLE, part), join(folder, part), { recursive: true })
  const { review } = await describe(folder)
  const states = review.acts.flatMap(({ scenes }) =>
    scenes.map(({ state }) => state)
  )
  expect([...states].sort()).toEqual([...STATE_ORDER].sort())
  expect(review.openings).toMatchObject([{ what: 'Lantern', isNew: false }])
  expect(review.scrapbook[0].scraps.map(({ is }) => is.type)).toEqual([
    ...['picture', 'note'],
  ])
  rmSync(folder, { recursive: true })
})
