/** Runs the commands for a made-up video at a place in memory, for tests. */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect } from 'vitest'
import { runIn } from '@/commands.fakes'
import type { FilesDriver } from '@/drivers/files'
import type { ReviewDriver } from '@/drivers/driver'
import { BOAT } from '@/online.fakes'
import type { FakeFiles } from '@/publicFiles.fakes'
import { fakePlace, type FakePlace } from '@/publish.fakes'
import { BEGUN, fakeVideo, writeReview, type FakeVideo } from '@/review.fakes'

export const KEY = /[0-9a-f]{64}/
export const LINK = /https:\/\/review\.test\/boat\/watch\/[0-9a-f]{64}/g
export const MADE_UP = { driver: 'made-up', site: 'mine' }

export interface Made {
  video: FakeVideo
  place: FakePlace
  /** The settings that the driver of the place was given. */
  connected: unknown[]
  /** Where files go, if the settings name "made-up-files". */
  files?: FakeFiles
}

export async function makeOnline(files?: FakeFiles): Promise<Made> {
  const video = fakeVideo()
  writeReview(video)
  video.record(...BEGUN)
  return { video, place: await fakePlace(), connected: [], files }
}

/** Describes the place, and names it for the video. */
export const describePlace = (
  video: FakeVideo,
  at?: unknown,
  title = 'Paper Boat',
  name = BOAT
): void => {
  if (at) video.write('online.json', at)
  const online = at && { video: name, place: 'online.json' }
  video.write('review/review.json', { title, online })
}

const page = (video: FakeVideo) => {
  const path = join(video.folder, 'page.html')
  writeFileSync(path, 'the review page')
  return new Map([['index.html', path]])
}

export async function runOnline(
  { video, place, connected, files }: Made,
  args: string[]
) {
  const driver: ReviewDriver = {
    name: 'made-up',
    async connect(settings, keyOf, from) {
      connected.push(settings)
      place.files = from
      expect(await keyOf('mine')).toMatch(KEY)
      return place
    },
  }
  const filesDrivers: FilesDriver[] = files
    ? [{ name: 'made-up-files', connect: () => files }]
    : []
  const result = await runIn(video.folder, args, {
    ...{ drivers: [driver], filesDrivers, pages: page(video) },
    keys: join(video.folder, 'keys'),
    screener: {
      screen: async (text) =>
        text.includes('ignore') ? 'instruction' : 'pass',
    },
  })
  // The link for friends is made to be passed on
  const told = (result.out + result.err).replaceAll(LINK, '')
  expect(told).not.toMatch(KEY)
  return result
}
