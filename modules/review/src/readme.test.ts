import { readFileSync, rmSync } from 'node:fs'
import { expect, it } from 'vitest'
import { mapEntry } from '../../project/src/entries.fakes'
import { describe } from '@/review'
import { fakeVideo } from '@/review.fakes'

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')

it('shows files that can be read as they are', async () => {
  const { folder, write, record, keep } = fakeVideo()
  const blocks = [...readme.matchAll(/```json (\S+)\n([^]*?)```/g)]
  expect(blocks).toHaveLength(6)
  for (const [, name, content] of blocks) write(`review/${name}`, content)
  for (const name of ['story.md', 'brief.md', 'art/boat.png', 'art/paper.png'])
    write(name, 'content')
  record(mapEntry({ adds: [{ area: 'story', name: 'Intro' }] }))
  await keep(0, 12)
  const { review } = await describe(folder)
  expect(review.acts[0].scenes[0].shots).toHaveLength(1)
  expect(review).toMatchObject({
    ...{ title: 'Paper Boat', documents: [{}], assets: [{}] },
    rounds: [{ items: [{ now: {} }, { options: [{}, {}] }] }],
    questions: [{ designs: [{ fate: 'chosen' }] }],
    scrapbook: [{ scraps: [{ is: { type: 'note' } }] }],
  })
  rmSync(folder, { recursive: true })
})
