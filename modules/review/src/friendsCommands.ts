/** The commands for the link that friends get. */
import { resolve } from 'node:path'
import { keptVideo, versionsIn } from '@videocontrol/project'
import { readSettings } from '@/files'
import { linkIn, pathOf } from '@/links'
import {
  published,
  shownNow,
  type Options,
  type OnlineSurroundings,
} from '@/onlineCommands'
import { clearFilms, endLinks, shareFilm } from '@/share'
import { firstStill } from '@/stills'
import { isReady } from '@/trial'
import { otherVideo, titleAt } from '@/whose'

export async function shareVersion(
  { folder: named, version }: Options<'share'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { here, out, err } = surroundings
  const folder = resolve(here, named)
  const { place, now } = await shownNow({ folder }, surroundings)
  const { store, address } = place
  if (!(await isReady(place, now))) {
    throw new Error(
      `What is at ${address} was put there by another version of this package, or with other settings. Publish it once more first`
    )
  }
  const { title } = await readSettings(folder)
  const other = otherVideo(place, await titleAt(store), title)
  if (other !== undefined) throw new Error(`${other}. Publish this one first`)
  const path = await keptVideo(folder, version)
  const link = await linkIn(store)
  if (link && link.version !== version) {
    throw new Error(
      `Friends have a link to version ${link.version} already. End that one first, with "unshare"`
    )
  }
  let key = link?.key
  if (key === undefined) {
    // Left there by an upload that broke off
    await clearFilms(store)
    err.write('Uploading the video\n')
    const kept = (await versionsIn(folder)).find(({ name }) => name === version)
    const picture = kept && (await firstStill(folder, kept, path))
    key = await shareFilm(store, { path, picture, title, version })
  }
  out.write(
    `The link for friends to "${title}", version ${version}: ${address}${pathOf(key)}\nWhoever has it can watch the video without logging in, and can keep a copy. They see nothing of the review. It opens this version until "unshare" or "withdraw" ends it\n`
  )
}

export async function endShare(
  options: Options<'unshare'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { store } = await published(options, surroundings)
  const link = await linkIn(store)
  if (!link) throw new Error('There is no link for friends')
  await endLinks(store)
  surroundings.out.write(
    `The link for friends to version ${link.version} opens nothing any more. Whoever has kept a copy of the video still has it\n`
  )
}
