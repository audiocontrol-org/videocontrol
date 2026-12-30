/** Where things are on the pages, and how they are called there. */
import { clock } from '@/pages/times'
import { sceneId, shotId } from '@/pages/words'
import { scenesOf, shotsOf } from '@/scenes'
import { isOver } from '@/talk'
import type { About, Item, Review, Round } from '@/view'

export const roundId = ({ number }: Pick<Round, 'number'>): string =>
  `round-${number}`
export const itemId = (
  round: Pick<Round, 'number'>,
  { id }: Pick<Item, 'id'>
): string => `${roundId(round)}-${id}`
export const aboutItem = ({ number }: Round, { id }: Item): About => ({
  ...{ type: 'item', round: number, item: id },
})

export interface Place {
  name: string
  /** The address of the page, with the part of it. */
  href: string
  picture: string | undefined
}

/** The place of what a comment is about. */
export function placeOfAbout(review: Review, about: About): Place {
  switch (about.type) {
    case 'video':
      return { name: 'The whole video', href: '/#video', picture: undefined }
    case 'scene': {
      const scenes = scenesOf(review)
      const index = scenes.findIndex(({ name }) => name === about.scene)
      return {
        name: about.scene,
        href: index === -1 ? '/#storyboard' : `/#${sceneId(index)}`,
        picture: scenes.at(index)?.shots[0]?.picture,
      }
    }
    case 'shot': {
      const shot = shotsOf(review).find(({ name }) => name === about.shot)
      return shot
        ? {
            name: `Shot at ${clock(shot.from)}`,
            href: `/#${shotId(shot.picture)}`,
            picture: shot.picture,
          }
        : {
            name: `“${about.shot}”, which the video does not show now`,
            ...{ href: '/#storyboard', picture: undefined },
          }
    }
    case 'item': {
      const item = review.rounds
        .find(({ number }) => number === about.round)
        ?.items.find(({ id }) => id === about.item)
      const page = isOver(about, review.rounds) ? '/archive' : '/'
      return {
        name: `${item?.name ?? about.item}, in round ${about.round}`,
        href: `${page}#${itemId({ number: about.round }, { id: about.item })}`,
        picture: item?.now?.picture,
      }
    }
  }
}
