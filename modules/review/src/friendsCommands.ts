/** The commands for the link that friends get. */
import { resolve } from 'node:path'
import { keptVideo, versionsIn } from '@videocontrol/project'
import { linkIn, pathOf } from '@/links'
import {
  lineTo,
  published,
  shownNow,
  type Options,
  type OnlineSurroundings,
} from '@/onlineCommands'
import { clearEnded, clearFilms, endLinks, shareFilm } from '@/share'
import { readSite } from '@/site'
import { fileToSend } from '@/smaller'
import { firstStill } from '@/stills'
import { isReady } from '@/trial'

export async function shareVersion(
  { folder: named, version }: Options<'share'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { here, out, err } = surroundings
  const folder = resolve(here, named)
  const { place, section, files, address, title, ...online } = await shownNow(
    { folder },
    surroundings
  )
  if (!(await isReady(place, await readSite(place.store)))) {
    throw new Error(
      `What is at ${address} was put there by another version of this package, or with other settings. Publish it once more first`
    )
  }
  const video = await keptVideo(folder, version)
  const link = await linkIn(section)
  if (link && link.version !== version) {
    throw new Error(
      `Friends have a link to version ${link.version} already. End that one first, with "unshare"`
    )
  }
  let key = link?.key
  if (key === undefined) {
    // Left there by an upload that broke off
    await clearFilms(section)
    const say = lineTo(err)
    const path = await fileToSend(online, { version, video }, say)
    say('Uploading the video')
    const kept = (await versionsIn(folder)).find(({ name }) => name === version)
    const picture = kept && (await firstStill(folder, kept, video))
    key = await shareFilm(section, { path, picture, title, version }, files)
  }
  if (link) {
    out.write(
      'This link was there already, with the same file as before. If you changed "smaller", friends get the other file only with a new link: "unshare", then "share"\n'
    )
  }
  out.write(
    `The link for friends to "${title}", version ${version}: ${address}${pathOf(key)}\nWhoever has it can watch the video without logging in, and can keep a copy. They see nothing of the review. It opens this version until "unshare" or "withdraw" ends it\n`
  )
}

export async function endShare(
  options: Options<'unshare'>,
  surroundings: OnlineSurroundings
): Promise<void> {
  const { section, files } = await published(options, surroundings)
  const link = await linkIn(section)
  if (!link) throw new Error('There is no link for friends')
  await endLinks(section)
  const done = `The link for friends to version ${link.version} opens nothing any more`
  if (link.at) {
    await clearEnded(section, files, { done, next: 'Run "publish"' })
  }
  surroundings.out.write(
    `${done}. Whoever has kept a copy of the video still has it${link.at ? '. The address of the video itself can work for up to a day, and longer if the review shows the same file' : ''}\n`
  )
}
