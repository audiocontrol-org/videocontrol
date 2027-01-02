/** Where things are on the pages, and how they are called there. */
import { clock } from '@/film/clock'
import { sceneId, shotId } from '@/pages/words'
import { scenesOf, shotsOf } from '@/scenes'
import { scrapOf } from '@/scraps'
import type { PagePath } from '@/paths'
import { itemOf, roundsInArchive } from '@/talk'
import type {
  About,
  Item,
  Review,
  Round,
  Scrap,
  ScrapGroup,
  Seen,
} from '@/view'

export const roundId = ({ number }: Pick<Round, 'number'>): string =>
  `round-${number}`
/** The page with a round, which is the archive once it is over. */
const pageOf = (number: number, rounds: readonly Round[]): PagePath =>
  roundsInArchive(rounds).some((one) => one.number === number)
    ? 'archive'
    : './'
export const roundHref = (number: number, rounds: readonly Round[]): string =>
  `${pageOf(number, rounds)}#${roundId({ number })}`
export const itemId = (
  round: Pick<Round, 'number'>,
  { id }: Pick<Item, 'id'>
): string => `${roundId(round)}-${id}`
export const aboutItem = ({ number }: Round, { id }: Item): About => ({
  ...{ type: 'item', round: number, item: id },
})

export const documentId = (index: number): string => `document-${index + 1}`
export const groupId = (group: ScrapGroup, { scrapbook }: Review): string =>
  // The oldest keeps its number when new ones come
  `group-${scrapbook.length - scrapbook.indexOf(group)}`
export const scrapId = ({ id }: Pick<Scrap, 'id'>): string => `scrap-${id}`
/** What stands for a scrap, if there is a picture of it. */
export function pictureOf({ is }: Scrap): string | undefined {
  if (is.type === 'film') return is.still
  return is.type === 'picture' ? is.file : undefined
}

/** The same, for whatever stands for something. */
function pictureIn(
  seen: Seen | undefined,
  review: Pick<Review, 'scrapbook'>
): string | undefined {
  if (!seen || 'picture' in seen) return seen?.picture
  const scrap = scrapOf(review, seen.scrap)
  return scrap && pictureOf(scrap)
}

export interface Place {
  name: string
  /** The address of the page, with the part of it. */
  href: string
  picture: string | undefined
}

type InRounds = Pick<Review, 'rounds' | 'scrapbook'>

export function placeOfItem(
  review: InRounds,
  about: Extract<About, { type: 'item' }>
): Place {
  const item = itemOf(review.rounds, about)
  const page = pageOf(about.round, review.rounds)
  return {
    name: `${item?.name ?? about.item}, in round ${about.round}`,
    href: `${page}#${itemId({ number: about.round }, { id: about.item })}`,
    picture: pictureIn(item?.now, review),
  }
}

/** The place of what a comment is about. */
export function placeOfAbout(review: Review, about: About): Place {
  switch (about.type) {
    case 'video':
      return { name: 'The whole video', href: './#video', picture: undefined }
    case 'scene': {
      const scenes = scenesOf(review)
      const index = scenes.findIndex(({ name }) => name === about.scene)
      return {
        name: about.scene,
        href: index === -1 ? './#storyboard' : `./#${sceneId(index)}`,
        picture: scenes.at(index)?.shots[0]?.picture,
      }
    }
    case 'shot': {
      const shot = shotsOf(review).find(({ name }) => name === about.shot)
      return shot
        ? {
            name: `Shot at ${clock(shot.from)}`,
            href: `./#${shotId(shot.picture)}`,
            picture: shot.picture,
          }
        : {
            name: `“${about.shot}”, which the video does not show now`,
            ...{ href: './#storyboard', picture: undefined },
          }
    }
    case 'scrap': {
      const scrap = scrapOf(review, about.scrap)
      if (!scrap)
        return {
          name: `“${about.scrap}”, which is not in the scrapbook now`,
          ...{ href: 'scrapbook', picture: undefined },
        }
      return {
        name: `${scrap.name}, in the scrapbook`,
        ...{ href: `scrapbook#${scrapId(scrap)}`, picture: pictureOf(scrap) },
      }
    }
    case 'item':
      return placeOfItem(review, about)
  }
}
