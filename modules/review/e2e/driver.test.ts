/** The checks for drivers, over a real connection, with a real video. */
import { readFileSync, rmSync, statSync } from 'node:fs'
import { expect, it } from 'vitest'
import { fileFrom } from '@/answers'
import { checkPlace } from '@/drivers/check'
import { PIECE } from '@/editions'
import { coloredVideo } from '@/e2e/colors'
import { openOnline } from '@/e2e/open'
import { BOAT } from '@/online.fakes'
import { describe } from '@/review'

it('finds nothing wrong with the gate as it is served', async () => {
  const video = await coloredVideo()
  const { site, edition, top, close } = await openOnline(video.folder, {
    Google: 'sam@example.com',
  })
  try {
    const { review, files } = await describe(video.folder)
    expect(files.size).toBeGreaterThan(3)
    // Or an answer that ends with a piece would not be tried
    expect(statSync(files.get('video.mp4') ?? '').size).toBeGreaterThan(
      2 * PIECE
    )
    const found = await checkPlace({
      ...{ address: top.replace(/\/$/, ''), earlier: [], store: site.store },
      ...{ closed: ['/made-up/signup'], edition, title: review.title },
      ...{ name: BOAT, others: [] },
      files: new Map(
        [...files].map(([id, path]) => [id, fileFrom(readFileSync(path))])
      ),
      isForTests: true,
      hidden: [],
      ask: fetch,
    })
    expect(found).toEqual([])
  } finally {
    await close()
    rmSync(video.folder, { recursive: true })
  }
})
